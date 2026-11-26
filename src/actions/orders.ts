"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { findCart, purchasableQty } from "@/lib/cart";
import { db } from "@/lib/db";
import { formatUGX, PROVIDER_LABELS, type ActionState } from "@/lib/format";
import { generateOrderNumber, getSettings, notify, restoreStock, transitionOrder } from "@/lib/shop";
import { deleteFile, isUploadedFile, saveUpload } from "@/lib/storage";
import { money, optionalPhone, optionalText, parseForm, phone, text } from "@/lib/validation";

class CheckoutError extends Error {}

const provider = z.enum(["MTN", "AIRTEL"], "Please choose MTN Mobile Money or Airtel Money.");

// ------------------------------------------------------------- place order

export async function placeOrderAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in to complete your order." };

  const parsed = parseForm(
    z.object({
      checkoutToken: z.uuid("This checkout page has expired. Please refresh and try again."),
      customerName: text("Full name", 2, 80),
      momoPhone: phone("Mobile Money number"),
      altPhone: optionalPhone("Alternative number"),
      zoneId: z.string().min(1, "Please choose your district / delivery area."),
      otherDistrict: optionalText("District", 80),
      town: text("Town / city", 2, 80),
      addressDetails: text("Delivery location", 3, 300),
      instructions: optionalText("Delivery instructions", 300),
      provider,
      saveAddress: z.string(),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const data = parsed.data;

  // Idempotency: if this checkout form was already submitted, show that order instead of creating another.
  const already = await db.order.findUnique({ where: { checkoutToken: data.checkoutToken } });
  if (already) {
    if (already.userId !== user.id) return { error: "This checkout page has expired. Please refresh and try again." };
    redirect(`/orders/${already.orderNumber}`);
  }

  // Delivery charge comes from the admin-configured zone, never from the browser.
  const settings = await getSettings();
  let district: string;
  let deliveryFee: number;
  let zoneId: string | null = null;
  if (data.zoneId === "other") {
    if (!data.otherDistrict) return { error: "Please enter your district." };
    district = data.otherDistrict;
    deliveryFee = settings.defaultDeliveryFee;
  } else {
    const zone = await db.deliveryZone.findFirst({ where: { id: data.zoneId, isActive: true } });
    if (!zone) return { error: "Please choose your district / delivery area." };
    district = zone.name;
    deliveryFee = zone.fee;
    zoneId = zone.id;
  }

  const cart = await findCart();
  if (!cart || cart.items.length === 0) return { error: "Your cart is empty." };
  if (cart.items.some((i) => purchasableQty(i) !== i.quantity)) {
    return { error: "Some items in your cart are no longer available in the quantity you chose. Please review your cart." };
  }

  let orderNumber = "";
  for (let attempt = 0; ; attempt++) {
    orderNumber = generateOrderNumber();
    try {
      await db.$transaction(async (tx) => {
        let subtotal = 0;
        const items: Prisma.OrderItemCreateManyOrderInput[] = [];
        for (const line of cart.items) {
          // Reserve stock. The conditional update fails if someone else bought the last ones first.
          const reserved = await tx.product.updateMany({
            where: { id: line.productId, isArchived: false, isAvailable: true, stock: { gte: line.quantity } },
            data: { stock: { decrement: line.quantity } },
          });
          if (reserved.count !== 1) {
            throw new CheckoutError(`Sorry, "${line.product.name}" just sold out or has less stock than you need. Please review your cart.`);
          }
          const product = await tx.product.findUniqueOrThrow({ where: { id: line.productId } });
          subtotal += product.price * line.quantity;
          items.push({
            productId: product.id,
            name: product.name,
            imageKey: line.product.images[0]?.key ?? null,
            size: line.size,
            color: line.color,
            unitPrice: product.price,
            quantity: line.quantity,
          });
        }
        const total = subtotal + deliveryFee;
        const order = await tx.order.create({
          data: {
            orderNumber,
            checkoutToken: data.checkoutToken,
            userId: user.id,
            customerName: data.customerName,
            momoPhone: data.momoPhone,
            altPhone: data.altPhone,
            district,
            town: data.town,
            addressDetails: data.addressDetails,
            instructions: data.instructions,
            preferredProvider: data.provider,
            subtotal,
            deliveryFee,
            total,
            items: { createMany: { data: items } },
            events: { create: { status: "AWAITING_PAYMENT", actorId: user.id, note: "Order placed" } },
          },
        });
        await notify(tx, {
          userId: user.id,
          orderId: order.id,
          title: "Order placed successfully",
          body: `Order ${orderNumber} has been received. Please pay ${formatUGX(total)} with Mobile Money and submit your payment details so we can verify it.`,
        });
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

        if (data.saveAddress === "on") {
          const count = await tx.address.count({ where: { userId: user.id } });
          const duplicate = await tx.address.findFirst({
            where: { userId: user.id, town: data.town, details: data.addressDetails, zoneId },
          });
          if (!duplicate && count < 10) {
            await tx.address.create({
              data: {
                userId: user.id,
                label: count === 0 ? "Home" : `Address ${count + 1}`,
                fullName: data.customerName,
                phone: data.momoPhone,
                altPhone: data.altPhone,
                zoneId,
                town: data.town,
                details: data.addressDetails,
                instructions: data.instructions,
                isDefault: count === 0,
              },
            });
          }
        }
      });
      break;
    } catch (e) {
      if (e instanceof CheckoutError) return { error: e.message };
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        // Either the same form was submitted twice at the same moment, or (very rarely)
        // the random order number was already taken.
        const dup = await db.order.findUnique({ where: { checkoutToken: data.checkoutToken } });
        if (dup) {
          orderNumber = dup.orderNumber;
          break;
        }
        if (attempt < 4) continue;
      }
      throw e;
    }
  }

  revalidatePath("/", "layout");
  redirect(`/orders/${orderNumber}?placed=1`);
}

// ------------------------------------------------------ submit payment proof

export async function submitPaymentProofAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in again." };

  const parsed = parseForm(
    z.object({
      orderNumber: text("Order number", 5, 30),
      provider,
      payerPhone: phone("Phone number used for payment"),
      transactionId: z
        .string()
        .transform((v) => v.replace(/\s/g, "").toUpperCase())
        .pipe(z.string().max(40, "Transaction ID is too long.").regex(/^[A-Z0-9.\-]*$/, "Transaction ID may only contain letters and numbers.")),
      amountPaid: money("Amount paid", { min: 1 }),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const data = parsed.data;

  // Scoped to the logged-in customer: nobody can submit against someone else's order.
  const order = await db.order.findFirst({ where: { orderNumber: data.orderNumber, userId: user.id } });
  if (!order) return { error: "Order not found." };
  if (order.status !== "AWAITING_PAYMENT") {
    return { error: "Payment details have already been submitted for this order." };
  }

  const file = formData.get("screenshot");
  const hasFile = isUploadedFile(file);
  const hasTxn = data.transactionId.length >= 4;
  if (data.transactionId && !hasTxn) return { error: "That Transaction ID looks too short. Please check your confirmation SMS." };

  const { proofRequirement } = await getSettings();
  if (proofRequirement === "TRANSACTION_ID" && !hasTxn) return { error: "Please enter the Transaction ID from your confirmation SMS." };
  if (proofRequirement === "SCREENSHOT" && !hasFile) return { error: "Please upload a screenshot of your payment confirmation." };
  if (proofRequirement === "BOTH" && !(hasTxn && hasFile)) return { error: "Please enter the Transaction ID and upload a payment screenshot." };
  if (!hasTxn && !hasFile) return { error: "Please enter the Transaction ID or upload a payment screenshot." };

  let screenshotKey: string | null = null;
  if (hasFile) {
    const saved = await saveUpload(file, "payments");
    if (!saved.ok) return { error: saved.error };
    screenshotKey = saved.key;
  }

  const accepted = await db.$transaction(async (tx) => {
    // The order moves to "verification pending" — never to "paid". Only an administrator's
    // review (or, later, a verified provider callback) can confirm a payment.
    const moved = await transitionOrder(tx, {
      orderId: order.id,
      from: "AWAITING_PAYMENT",
      to: "PAYMENT_VERIFICATION_PENDING",
      actorId: user.id,
      note: `Customer submitted ${PROVIDER_LABELS[data.provider]} payment details`,
    });
    if (!moved) return false;
    await tx.paymentSubmission.create({
      data: {
        orderId: order.id,
        provider: data.provider,
        payerPhone: data.payerPhone,
        transactionId: hasTxn ? data.transactionId : null,
        screenshotKey,
        amountPaid: data.amountPaid,
      },
    });
    await notify(tx, {
      userId: user.id,
      orderId: order.id,
      title: "Payment proof received",
      body: `We received your payment details for order ${order.orderNumber}. Your order is awaiting payment verification.`,
    });
    return true;
  });

  if (!accepted) {
    if (screenshotKey) await deleteFile(screenshotKey);
    return { error: "Payment details have already been submitted for this order." };
  }
  revalidatePath("/", "layout");
  return {
    message:
      "Your payment details have been submitted successfully. Your order is awaiting payment verification. We will contact you once your payment has been confirmed.",
  };
}

// ------------------------------------------------------------- cancel order

export async function cancelMyOrderAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const orderNumber = String(formData.get("orderNumber") ?? "");
  const order = await db.order.findFirst({ where: { orderNumber, userId: user.id } });
  if (!order) return;
  await db.$transaction(async (tx) => {
    // Customers may only cancel before submitting payment details.
    const moved = await transitionOrder(tx, {
      orderId: order.id,
      from: "AWAITING_PAYMENT",
      to: "CANCELLED",
      actorId: user.id,
      note: "Cancelled by customer",
      data: { cancelReason: "Cancelled by customer" },
    });
    if (moved) await restoreStock(tx, order.id, false);
  });
  revalidatePath("/", "layout");
}

// ------------------------------------------------------------ notifications

export async function markNotificationsReadAction() {
  const user = await getCurrentUser();
  if (!user) return;
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/", "layout");
}

"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  formatUGX,
  ORDER_STATUSES,
  PAID_STATUSES,
  slugify,
  STATUS_LABELS,
  type ActionState,
  type OrderStatusValue,
} from "@/lib/format";
import { ADMIN_TRANSITIONS, notify, restoreStock, transitionOrder } from "@/lib/shop";
import { deleteFile, isUploadedFile, saveUpload } from "@/lib/storage";
import { money, optionalPhone, optionalText, parseForm, text, wholeNumber } from "@/lib/validation";

// Every action in this file starts with assertAdmin(): the dashboard layout hiding
// the pages is not enough, because server actions can be called directly.

const MAX_IMAGES = 8;

function list(value: string): string[] {
  const seen = new Set<string>();
  for (const part of value.split(",")) {
    const item = part.trim().slice(0, 30);
    if (item) seen.add(item);
  }
  return [...seen].slice(0, 20);
}

// ---------------------------------------------------------------- products

export async function saveProductAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = parseForm(
    z.object({
      id: z.string(),
      name: text("Product name", 2, 120),
      description: text("Description", 10, 5000),
      price: money("Price", { min: 100 }),
      compareAtPrice: z.string(),
      categoryId: z.string().min(1, "Please choose a category."),
      sizes: z.string().max(400),
      colors: z.string().max(400),
      stock: wholeNumber("Stock quantity", 0, 1_000_000),
      isAvailable: z.string(),
      isFeatured: z.string(),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const d = parsed.data;

  let compareAtPrice: number | null = null;
  if (d.compareAtPrice.trim()) {
    const c = money("Original price").safeParse(d.compareAtPrice);
    if (!c.success) return { error: "Original price must be a whole amount in UGX." };
    if (c.data <= d.price) return { error: "The original price must be higher than the selling price to show a discount." };
    compareAtPrice = c.data;
  }
  const category = await db.category.findUnique({ where: { id: d.categoryId } });
  if (!category) return { error: "Please choose a category." };

  const existing = d.id
    ? await db.product.findUnique({ where: { id: d.id }, include: { images: true } })
    : null;
  if (d.id && !existing) return { error: "Product not found." };

  const files = formData.getAll("images").filter(isUploadedFile);
  if ((existing?.images.length ?? 0) + files.length > MAX_IMAGES) {
    return { error: `A product can have at most ${MAX_IMAGES} images.` };
  }
  const keys: string[] = [];
  for (const file of files) {
    const saved = await saveUpload(file, "products");
    if (!saved.ok) {
      await Promise.all(keys.map(deleteFile));
      return { error: saved.error };
    }
    keys.push(saved.key);
  }

  const fields = {
    name: d.name,
    description: d.description,
    price: d.price,
    compareAtPrice,
    categoryId: category.id,
    sizes: list(d.sizes),
    colors: list(d.colors),
    stock: d.stock,
    isAvailable: d.isAvailable === "on",
    isFeatured: d.isFeatured === "on",
  };
  const startOrder = existing ? Math.max(-1, ...existing.images.map((i) => i.sortOrder)) + 1 : 0;
  const images = { create: keys.map((key, i) => ({ key, sortOrder: startOrder + i })) };

  if (existing) {
    await db.product.update({ where: { id: existing.id }, data: { ...fields, images } });
    revalidatePath("/", "layout");
    return { message: "Product saved." };
  }

  const base = slugify(d.name) || "product";
  let created: { id: string } | null = null;
  for (let n = 0; n < 20 && !created; n++) {
    try {
      created = await db.product.create({
        data: { ...fields, slug: n === 0 ? base : `${base}-${n + 1}`, images },
        select: { id: true },
      });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  if (!created) return { error: "Could not create the product. Please try a slightly different name." };
  revalidatePath("/", "layout");
  redirect(`/admin/products/${created.id}?created=1`);
}

export async function deleteProductImageAction(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("imageId") ?? "");
  const image = await db.productImage.findUnique({ where: { id } });
  if (!image) return;
  await db.productImage.delete({ where: { id } });
  // Past orders may still show this picture, so only remove the file when nothing references it.
  const stillUsed = await db.orderItem.count({ where: { imageKey: image.key } });
  if (!stillUsed) await deleteFile(image.key);
  revalidatePath("/", "layout");
}

export async function deleteProductAction(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("productId") ?? "");
  const product = await db.product.findUnique({
    where: { id },
    include: { images: true, _count: { select: { orderItems: true } } },
  });
  if (!product) return;
  if (product._count.orderItems > 0) {
    // The product appears on past orders: archive it so order history stays intact.
    await db.$transaction([
      db.cartItem.deleteMany({ where: { productId: id } }),
      db.product.update({ where: { id }, data: { isArchived: true, isAvailable: false, isFeatured: false } }),
    ]);
  } else {
    await db.product.delete({ where: { id } });
    await Promise.all(product.images.map((i) => deleteFile(i.key)));
  }
  revalidatePath("/", "layout");
  redirect("/admin/products?deleted=1");
}

// ---------------------------------------------------------------- payments

export async function reviewPaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await assertAdmin();
  const parsed = parseForm(
    z.object({
      submissionId: z.string().min(1),
      decision: z.enum(["approve", "reject"]),
      reason: optionalText("Reason", 300),
      confirmChecked: z.string(),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const { submissionId, decision, reason, confirmChecked } = parsed.data;
  const approve = decision === "approve";
  if (!approve && !reason) return { error: "Please give the customer a reason for rejecting this payment." };
  if (approve && confirmChecked !== "on") {
    return { error: "Please tick the box to confirm you have seen this money in your Mobile Money statement." };
  }

  const submission = await db.paymentSubmission.findUnique({
    where: { id: submissionId },
    include: { order: { include: { items: true } } },
  });
  if (!submission) return { error: "Payment submission not found." };
  const order = submission.order;

  const done = await db.$transaction(async (tx) => {
    // Claim the submission first: only one review can ever be recorded for it.
    const claimed = await tx.paymentSubmission.updateMany({
      where: { id: submission.id, status: "PENDING" },
      data: { status: approve ? "APPROVED" : "REJECTED" },
    });
    if (claimed.count !== 1) return false;

    const moved = await transitionOrder(tx, {
      orderId: order.id,
      from: "PAYMENT_VERIFICATION_PENDING",
      to: approve ? "PAYMENT_CONFIRMED" : "AWAITING_PAYMENT",
      actorId: admin.id,
      note: approve ? reason || "Payment verified by administrator" : `Payment rejected: ${reason}`,
    });
    if (!moved) throw new Error("Order is not awaiting payment verification");

    await tx.paymentVerification.create({
      data: { submissionId: submission.id, approved: approve, reason, source: "MANUAL", adminId: admin.id },
    });

    if (approve) {
      for (const item of order.items) {
        if (item.productId) {
          await tx.product.update({ where: { id: item.productId }, data: { soldCount: { increment: item.quantity } } });
        }
      }
      await notify(tx, {
        userId: order.userId,
        orderId: order.id,
        title: "Payment confirmed",
        body: `Your payment for order ${order.orderNumber} has been confirmed. We are now preparing your order.`,
      });
    } else {
      await notify(tx, {
        userId: order.userId,
        orderId: order.id,
        title: "Payment could not be verified",
        body: `We could not verify your payment for order ${order.orderNumber}. Reason: ${reason} Please check your details and submit them again, or contact us for help.`,
      });
    }
    return true;
  });

  if (!done) return { error: "This payment has already been reviewed." };
  revalidatePath("/", "layout");
  return { message: approve ? "Payment approved. The customer has been notified." : "Payment rejected. The customer has been notified." };
}

// ------------------------------------------------------------ order status

export async function updateOrderStatusAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await assertAdmin();
  const parsed = parseForm(
    z.object({
      orderId: z.string().min(1),
      to: z.enum(ORDER_STATUSES, "Please choose a status."),
      note: optionalText("Note", 300),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const { orderId, note } = parsed.data;
  const to: OrderStatusValue = parsed.data.to;

  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { error: "Order not found." };
  if (!ADMIN_TRANSITIONS[order.status].includes(to)) {
    return { error: `An order that is "${STATUS_LABELS[order.status]}" cannot be changed to "${STATUS_LABELS[to]}".` };
  }
  if (to === "CANCELLED" && !note) return { error: "Please give a reason for cancelling this order." };
  if (to === "OUT_FOR_DELIVERY" && !(order.deliveryPerson && order.deliveryPhone)) {
    return { error: "Save the delivery person's name and phone number first, so the customer can see who is bringing their order." };
  }

  const wasPaid = PAID_STATUSES.includes(order.status);
  const done = await db.$transaction(async (tx) => {
    const moved = await transitionOrder(tx, {
      orderId: order.id,
      from: order.status,
      to,
      actorId: admin.id,
      note,
      data: {
        ...(to === "DELIVERED" ? { deliveredAt: new Date() } : {}),
        ...(to === "CANCELLED" ? { cancelReason: note } : {}),
      },
    });
    if (!moved) return false;

    if (to === "CANCELLED") {
      await restoreStock(tx, order.id, wasPaid);
      // A payment still waiting for review can no longer be approved.
      const pending = await tx.paymentSubmission.findMany({ where: { orderId: order.id, status: "PENDING" } });
      for (const p of pending) {
        await tx.paymentSubmission.update({ where: { id: p.id }, data: { status: "REJECTED" } });
        await tx.paymentVerification.create({
          data: { submissionId: p.id, approved: false, reason: `Order cancelled: ${note}`, adminId: admin.id },
        });
      }
    }

    const n = order.orderNumber;
    const messages: Partial<Record<OrderStatusValue, { title: string; body: string }>> = {
      PROCESSING: { title: "Your order is being prepared", body: `We are preparing order ${n}. We will let you know when it is ready for delivery.` },
      READY_FOR_DELIVERY: { title: "Order ready for delivery", body: `Order ${n} is packed and ready for delivery.` },
      OUT_FOR_DELIVERY: {
        title: "Your order is out for delivery",
        body: `Order ${n} is on its way. Delivery contact: ${order.deliveryPerson} (${order.deliveryPhone}).${order.deliveryExpected ? ` Expected: ${order.deliveryExpected}.` : ""}`,
      },
      DELIVERED: { title: "Order delivered", body: `Order ${n} has been delivered. Thank you for shopping with Kamanzi Trade!` },
      CANCELLED: {
        title: "Order cancelled",
        body: `Order ${n} has been cancelled. Reason: ${note}${wasPaid ? " Please contact us about your refund." : ""}`,
      },
    };
    const msg = messages[to];
    if (msg) await notify(tx, { userId: order.userId, orderId: order.id, ...msg });
    return true;
  });

  if (!done) return { error: "This order was just updated by someone else. Please refresh the page." };
  revalidatePath("/", "layout");
  return { message: `Order marked as "${STATUS_LABELS[to]}". The customer has been notified.` };
}

export async function saveDeliveryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = parseForm(
    z.object({
      orderId: z.string().min(1),
      deliveryPerson: optionalText("Delivery person", 80),
      deliveryPhone: optionalPhone("Delivery phone"),
      deliveryExpected: optionalText("Expected delivery", 120),
      deliveryFee: z.string(),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const { orderId, deliveryFee, ...delivery } = parsed.data;

  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { error: "Order not found." };
  if (order.status === "DELIVERED" || order.status === "CANCELLED") {
    return { error: "Delivery details can no longer be changed for this order." };
  }
  if (order.status === "OUT_FOR_DELIVERY" && !(delivery.deliveryPerson && delivery.deliveryPhone)) {
    return { error: "This order is out for delivery, so the delivery person's name and phone are required." };
  }

  // The delivery charge can only change before the customer has paid.
  let feeNote = "";
  if (deliveryFee.trim() && order.status === "AWAITING_PAYMENT") {
    const fee = money("Delivery charge", { max: 5_000_000 }).safeParse(deliveryFee);
    if (!fee.success) return { error: "Delivery charge must be a whole amount in UGX." };
    if (fee.data !== order.deliveryFee) {
      const total = order.subtotal + fee.data;
      const changed = await db.$transaction(async (tx) => {
        const r = await tx.order.updateMany({
          where: { id: order.id, status: "AWAITING_PAYMENT" },
          data: { deliveryFee: fee.data, total },
        });
        if (r.count !== 1) return false;
        await tx.orderStatusEvent.create({
          data: { orderId: order.id, status: "AWAITING_PAYMENT", note: `Delivery charge changed to ${formatUGX(fee.data)}` },
        });
        await notify(tx, {
          userId: order.userId,
          orderId: order.id,
          title: "Delivery charge updated",
          body: `The delivery charge for order ${order.orderNumber} is now ${formatUGX(fee.data)}. The new amount to pay is ${formatUGX(total)}.`,
        });
        return true;
      });
      if (!changed) return { error: "The customer has just submitted payment, so the delivery charge can no longer be changed." };
      feeNote = " Delivery charge updated and the customer notified.";
    }
  }

  await db.order.update({ where: { id: order.id }, data: delivery });
  revalidatePath("/", "layout");
  return { message: `Delivery details saved.${feeNote}` };
}

// ---------------------------------------------------------------- settings

const ussd = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^[*#0-9]{2,40}$/, `${label} may only contain digits, * and #, for example *165#.`);

export async function saveSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = parseForm(
    z.object({
      mtnNumber: optionalPhone("MTN number"),
      mtnAccountName: optionalText("MTN registered name", 80),
      mtnUssd: ussd("MTN USSD code"),
      mtnInstructions: optionalText("MTN instructions", 1500),
      airtelNumber: optionalPhone("Airtel number"),
      airtelAccountName: optionalText("Airtel registered name", 80),
      airtelUssd: ussd("Airtel USSD code"),
      airtelInstructions: optionalText("Airtel instructions", 1500),
      proofRequirement: z.enum(["EITHER", "TRANSACTION_ID", "SCREENSHOT", "BOTH"]),
      whatsappNumber: optionalPhone("WhatsApp number"),
      supportPhone: optionalPhone("Support phone"),
      defaultDeliveryFee: money("Default delivery charge", { max: 5_000_000 }),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const d = parsed.data;
  const data = {
    mtnNumber: d.mtnNumber ?? "",
    mtnAccountName: d.mtnAccountName ?? "",
    mtnUssd: d.mtnUssd,
    mtnInstructions: d.mtnInstructions ?? "",
    airtelNumber: d.airtelNumber ?? "",
    airtelAccountName: d.airtelAccountName ?? "",
    airtelUssd: d.airtelUssd,
    airtelInstructions: d.airtelInstructions ?? "",
    proofRequirement: d.proofRequirement,
    whatsappNumber: d.whatsappNumber ?? "",
    supportPhone: d.supportPhone ?? "",
    defaultDeliveryFee: d.defaultDeliveryFee,
  };
  await db.shopSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
  revalidatePath("/", "layout");
  return { message: "Settings saved." };
}

export async function saveZoneAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = parseForm(
    z.object({
      id: z.string(),
      name: text("Area name", 2, 60),
      fee: money("Delivery charge", { max: 5_000_000 }),
      estimate: z.string().trim().max(60),
      isActive: z.string(),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const { id, isActive, ...rest } = parsed.data;
  const data = { ...rest, isActive: id ? isActive === "on" : true };
  try {
    if (id) await db.deliveryZone.update({ where: { id }, data });
    else await db.deliveryZone.create({ data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "A delivery area with this name already exists." };
    }
    throw e;
  }
  revalidatePath("/", "layout");
  return { message: id ? "Delivery area updated." : "Delivery area added." };
}

export async function deleteZoneAction(formData: FormData) {
  await assertAdmin();
  await db.deliveryZone.deleteMany({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/", "layout");
}

export async function saveCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();
  const parsed = parseForm(z.object({ id: z.string(), name: text("Category name", 2, 50) }), formData);
  if (!parsed.ok) return { error: parsed.error };
  const { id, name } = parsed.data;
  const slug = slugify(name);
  if (!slug) return { error: "Please enter a category name using letters or numbers." };
  try {
    if (id) await db.category.update({ where: { id }, data: { name } });
    else {
      const last = await db.category.aggregate({ _max: { sortOrder: true } });
      await db.category.create({ data: { name, slug, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "A category with this name already exists." };
    }
    throw e;
  }
  revalidatePath("/", "layout");
  return { message: id ? "Category renamed." : "Category added." };
}

export async function deleteCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();
  const id = String(formData.get("id") ?? "");
  const inUse = await db.product.count({ where: { categoryId: id } });
  if (inUse > 0) return { error: `This category still has ${inUse} product(s). Move or delete them first.` };
  await db.category.deleteMany({ where: { id } });
  revalidatePath("/", "layout");
  return { message: "Category deleted." };
}

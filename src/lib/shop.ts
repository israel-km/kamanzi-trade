import { randomInt } from "node:crypto";
import type { OrderStatus, Prisma, ShopSettings } from "@prisma/client";
import { cache } from "react";
import { db } from "./db";
import type { OrderStatusValue, ProviderValue } from "./format";

type Tx = Prisma.TransactionClient;

// ---------------------------------------------------------------- settings

export const getSettings = cache(async (): Promise<ShopSettings> => {
  return db.shopSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
});

export type ProviderConfig = {
  provider: ProviderValue;
  number: string;
  accountName: string;
  ussd: string;
  instructions: string;
};

const DEFAULT_INSTRUCTIONS: Record<ProviderValue, string> = {
  MTN: [
    "Dial *165# on your MTN line.",
    "Choose Send Money, then Mobile User.",
    "Enter the shop's number shown above.",
    "Enter the exact amount shown above.",
    "Use your order number as the reason/reference if asked.",
    "Confirm the recipient name, then enter your Mobile Money PIN.",
    "Keep the confirmation SMS — it contains your Transaction ID.",
  ].join("\n"),
  AIRTEL: [
    "Dial *185# on your Airtel line.",
    "Choose Send Money, then Airtel Number.",
    "Enter the shop's number shown above.",
    "Enter the exact amount shown above.",
    "Use your order number as the reference if asked.",
    "Confirm the recipient name, then enter your Airtel Money PIN.",
    "Keep the confirmation SMS — it contains your Transaction ID.",
  ].join("\n"),
};

/** Payment details for a provider. `number` is empty until the admin configures it. */
export function providerConfig(s: ShopSettings, provider: ProviderValue): ProviderConfig {
  return provider === "MTN"
    ? {
        provider,
        number: s.mtnNumber,
        accountName: s.mtnAccountName,
        ussd: s.mtnUssd || "*165#",
        instructions: s.mtnInstructions || DEFAULT_INSTRUCTIONS.MTN,
      }
    : {
        provider,
        number: s.airtelNumber,
        accountName: s.airtelAccountName,
        ussd: s.airtelUssd || "*185#",
        instructions: s.airtelInstructions || DEFAULT_INSTRUCTIONS.AIRTEL,
      };
}

export { DEFAULT_INSTRUCTIONS };

// ------------------------------------------------------------ order numbers

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O/1/I, easy to read out on the phone

/** e.g. KT-261126-7FK3Q — date (Kampala time) plus a random suffix. Uniqueness is enforced by the database. */
export function generateOrderNumber(now = new Date()): string {
  const kampala = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const yy = String(kampala.getUTCFullYear()).slice(2);
  const mm = String(kampala.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(kampala.getUTCDate()).padStart(2, "0");
  let suffix = "";
  for (let i = 0; i < 5; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `KT-${yy}${mm}${dd}-${suffix}`;
}

// ------------------------------------------------------- status transitions

/** Status changes an administrator may make by hand. Payment confirmation is deliberately
 *  absent: an order only becomes PAYMENT_CONFIRMED by approving a payment submission. */
export const ADMIN_TRANSITIONS: Record<OrderStatusValue, OrderStatusValue[]> = {
  AWAITING_PAYMENT: ["CANCELLED"],
  PAYMENT_VERIFICATION_PENDING: ["CANCELLED"],
  PAYMENT_CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY_FOR_DELIVERY", "CANCELLED"],
  READY_FOR_DELIVERY: ["OUT_FOR_DELIVERY", "PROCESSING", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "READY_FOR_DELIVERY", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

/**
 * Moves an order from one status to another, atomically.
 * The update only succeeds if the order is still in `from`, so two people acting at
 * the same moment can never both apply a change. Records the event in the history.
 */
export async function transitionOrder(
  tx: Tx,
  args: {
    orderId: string;
    from: OrderStatus | OrderStatus[];
    to: OrderStatus;
    actorId: string | null;
    note?: string | null;
    data?: Prisma.OrderUpdateManyMutationInput;
  },
): Promise<boolean> {
  const from = Array.isArray(args.from) ? args.from : [args.from];
  const result = await tx.order.updateMany({
    where: { id: args.orderId, status: { in: from } },
    data: { ...args.data, status: args.to },
  });
  if (result.count !== 1) return false;
  await tx.orderStatusEvent.create({
    data: { orderId: args.orderId, status: args.to, actorId: args.actorId, note: args.note || null },
  });
  return true;
}

/** Puts an order's items back into stock (used when an order is cancelled). */
export async function restoreStock(tx: Tx, orderId: string, wasPaid: boolean) {
  const items = await tx.orderItem.findMany({ where: { orderId } });
  for (const item of items) {
    if (!item.productId) continue;
    await tx.product.update({
      where: { id: item.productId },
      data: {
        stock: { increment: item.quantity },
        ...(wasPaid ? { soldCount: { decrement: item.quantity } } : {}),
      },
    });
  }
}

export async function notify(
  tx: Tx,
  args: { userId: string; orderId?: string; title: string; body: string },
) {
  await tx.notification.create({ data: args });
}

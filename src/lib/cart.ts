import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { getCurrentUser } from "./auth";
import { db } from "./db";

// Carts live in the database. Logged-in customers have one cart tied to their
// account; visitors get an anonymous cart identified by a random cookie, which is
// merged into their account when they log in or register.

const CART_COOKIE = "kt_cart";
const CART_DAYS = 30;

const cartInclude = {
  items: {
    orderBy: { id: "asc" as const },
    include: {
      product: {
        include: { images: { orderBy: { sortOrder: "asc" as const }, take: 1 } },
      },
    },
  },
};

export async function findCart() {
  const user = await getCurrentUser();
  if (user) return db.cart.findUnique({ where: { userId: user.id }, include: cartInclude });
  const id = (await cookies()).get(CART_COOKIE)?.value;
  if (!id) return null;
  return db.cart.findFirst({ where: { id, userId: null }, include: cartInclude });
}

export type CartLine = NonNullable<Awaited<ReturnType<typeof findCart>>>["items"][number];

/** How many units of a line can actually be bought right now. */
export function purchasableQty(line: CartLine): number {
  const p = line.product;
  if (p.isArchived || !p.isAvailable) return 0;
  return Math.min(line.quantity, p.stock);
}

/** Cart for the current visitor with totals. Cached per request. */
export const getCart = cache(async () => {
  const cart = await findCart();
  const items = cart?.items ?? [];
  const count = items.reduce((n, i) => n + i.quantity, 0);
  const subtotal = items.reduce((n, i) => n + i.product.price * purchasableQty(i), 0);
  const hasProblems = items.some((i) => purchasableQty(i) !== i.quantity);
  return { id: cart?.id ?? null, items, count, subtotal, hasProblems };
});

/** For server actions: returns the visitor's cart id, creating the cart if needed. */
export async function getOrCreateCartId(): Promise<string> {
  const user = await getCurrentUser();
  if (user) {
    const cart = await db.cart.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
    return cart.id;
  }
  const store = await cookies();
  const existing = store.get(CART_COOKIE)?.value;
  if (existing) {
    const cart = await db.cart.findFirst({ where: { id: existing, userId: null }, select: { id: true } });
    if (cart) return cart.id;
  }
  const cart = await db.cart.create({ data: { id: randomBytes(16).toString("hex") } });
  store.set(CART_COOKIE, cart.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: CART_DAYS * 24 * 60 * 60,
  });
  return cart.id;
}

/** Moves the anonymous cart's items into the user's cart after login/registration. */
export async function mergeGuestCart(userId: string) {
  const store = await cookies();
  const guestId = store.get(CART_COOKIE)?.value;
  if (!guestId) return;
  store.delete(CART_COOKIE);
  const guest = await db.cart.findFirst({ where: { id: guestId, userId: null }, include: { items: true } });
  if (!guest) return;
  const userCart = await db.cart.upsert({ where: { userId }, create: { userId }, update: {} });
  for (const item of guest.items) {
    await db.cartItem.upsert({
      where: {
        cartId_productId_size_color: {
          cartId: userCart.id,
          productId: item.productId,
          size: item.size,
          color: item.color,
        },
      },
      create: {
        cartId: userCart.id,
        productId: item.productId,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
      },
      update: { quantity: { increment: item.quantity } },
    });
  }
  await db.cart.delete({ where: { id: guest.id } });
}

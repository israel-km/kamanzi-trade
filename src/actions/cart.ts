"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findCart, getOrCreateCartId } from "@/lib/cart";
import { db } from "@/lib/db";
import type { ActionState } from "@/lib/format";

const MAX_PER_LINE = 50;

export async function addToCartAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const productId = String(formData.get("productId") ?? "");
  const size = String(formData.get("size") ?? "");
  const color = String(formData.get("color") ?? "");
  const quantity = Math.floor(Number(formData.get("quantity") ?? 1));
  const buyNow = formData.get("intent") === "buy";

  if (!Number.isFinite(quantity) || quantity < 1 || quantity > MAX_PER_LINE) {
    return { error: "Please choose a valid quantity." };
  }
  const product = await db.product.findFirst({ where: { id: productId, isArchived: false } });
  if (!product) return { error: "This product is no longer available." };
  if (!product.isAvailable || product.stock < 1) return { error: "Sorry, this product is out of stock." };
  if (product.sizes.length > 0 && !product.sizes.includes(size)) return { error: "Please choose a size." };
  if (product.colors.length > 0 && !product.colors.includes(color)) return { error: "Please choose a colour." };

  const cartId = await getOrCreateCartId();
  const key = {
    cartId,
    productId,
    size: product.sizes.length ? size : "",
    color: product.colors.length ? color : "",
  };
  const existing = await db.cartItem.findUnique({ where: { cartId_productId_size_color: key } });
  const wanted = (existing?.quantity ?? 0) + quantity;
  const allowed = Math.min(wanted, product.stock, MAX_PER_LINE);
  if (existing && allowed === existing.quantity) {
    return { error: `Only ${product.stock} in stock — you already have ${existing.quantity} in your cart.` };
  }
  await db.cartItem.upsert({
    where: { cartId_productId_size_color: key },
    create: { ...key, quantity: allowed },
    update: { quantity: allowed },
  });

  revalidatePath("/", "layout");
  if (buyNow) redirect("/checkout");
  return {
    message: allowed < wanted ? `Added — only ${product.stock} available, so your cart has ${allowed}.` : "Added to cart.",
  };
}

export async function updateCartItemAction(formData: FormData) {
  const itemId = String(formData.get("itemId") ?? "");
  const quantity = Math.floor(Number(formData.get("quantity")));
  const cart = await findCart();
  const item = cart?.items.find((i) => i.id === itemId); // only items in the visitor's own cart
  if (!item || !Number.isFinite(quantity)) return;

  if (quantity < 1) {
    await db.cartItem.delete({ where: { id: item.id } });
  } else {
    const max = Math.max(1, Math.min(item.product.stock, MAX_PER_LINE));
    await db.cartItem.update({ where: { id: item.id }, data: { quantity: Math.min(quantity, max) } });
  }
  revalidatePath("/", "layout");
}

export async function removeCartItemAction(formData: FormData) {
  const itemId = String(formData.get("itemId") ?? "");
  const cart = await findCart();
  if (!cart?.items.some((i) => i.id === itemId)) return;
  await db.cartItem.delete({ where: { id: itemId } });
  revalidatePath("/", "layout");
}

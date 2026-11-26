import { ShieldCheck, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { removeCartItemAction, updateCartItemAction } from "@/actions/cart";
import { QuantityInput, SubmitButton } from "@/components/forms";
import { EmptyState } from "@/components/ui";
import { getCart, purchasableQty } from "@/lib/cart";
import { formatUGX, imageUrl } from "@/lib/format";

export const metadata: Metadata = { title: "Shopping cart" };

export default async function CartPage() {
  const cart = await getCart();

  if (cart.items.length === 0) {
    return (
      <EmptyState title="Your cart is empty">
        <p className="text-sm text-neutral-600">Browse our products and add what you like to your cart.</p>
        <Link href="/products" className="btn btn-primary">Start shopping</Link>
      </EmptyState>
    );
  }

  return (
    <>
      <h1 className="section-title mb-3">Shopping cart ({cart.count})</h1>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <ul className="card divide-y divide-neutral-100">
          {cart.items.map((item) => {
            const p = item.product;
            const can = purchasableQty(item);
            const options = [item.size, item.color].filter(Boolean).join(" · ");
            return (
              <li key={item.id} className="flex gap-3 p-3 sm:p-4">
                <Link href={`/products/${p.slug}`} className="size-20 shrink-0 overflow-hidden rounded-lg bg-neutral-100 sm:size-24">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(p.images[0]?.key)} alt={p.name} className="size-full object-cover" />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/products/${p.slug}`} className="line-clamp-2 text-sm font-medium hover:text-brand-600">{p.name}</Link>
                  {options && <p className="mt-0.5 text-xs text-neutral-500">{options}</p>}
                  <p className="mt-1 text-sm font-bold">{formatUGX(p.price)}</p>
                  {can === 0 ? (
                    <p className="mt-1 text-xs font-semibold text-red-700">Out of stock — please remove this item.</p>
                  ) : can < item.quantity ? (
                    <p className="mt-1 text-xs font-semibold text-red-700">Only {can} left — please reduce the quantity.</p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    {can > 0 ? (
                      <form action={updateCartItemAction}>
                        <input type="hidden" name="itemId" value={item.id} />
                        <QuantityInput key={item.quantity} defaultValue={item.quantity} max={Math.min(p.stock, 50)} submitOnChange />
                      </form>
                    ) : <span />}
                    <form action={removeCartItemAction}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <SubmitButton className="btn btn-sm text-red-700 hover:bg-red-50">
                        <Trash2 className="size-4" aria-hidden /> Remove
                      </SubmitButton>
                    </form>
                  </div>
                </div>
                <p className="hidden text-right text-sm font-bold sm:block sm:w-28">{formatUGX(p.price * can)}</p>
              </li>
            );
          })}
        </ul>

        <aside className="card h-fit p-4 lg:sticky lg:top-44">
          <h2 className="font-bold">Cart summary</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-semibold">{formatUGX(cart.subtotal)}</dd></div>
            <div className="flex justify-between text-neutral-600"><dt>Delivery</dt><dd>Calculated at checkout</dd></div>
          </dl>
          {cart.hasProblems ? (
            <p className="notice-warn mt-4">Some items are not available in the quantity you chose. Please update your cart to continue.</p>
          ) : (
            <Link href="/checkout" className="btn btn-primary mt-4 w-full">Checkout ({formatUGX(cart.subtotal)})</Link>
          )}
          <Link href="/products" className="btn btn-outline mt-2 w-full">Continue shopping</Link>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-neutral-500">
            <ShieldCheck className="size-4 text-green-600" /> Pay securely with MTN or Airtel Mobile Money.
          </p>
        </aside>
      </div>
    </>
  );
}

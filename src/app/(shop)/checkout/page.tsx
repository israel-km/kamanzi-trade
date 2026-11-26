import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/CheckoutForm";
import { requireUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { formatUGX, imageUrl } from "@/lib/format";
import { getSettings } from "@/lib/shop";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  const cart = await getCart();
  if (cart.items.length === 0 || cart.hasProblems) redirect("/cart");

  const [zones, addresses, settings] = await Promise.all([
    db.deliveryZone.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }),
    getSettings(),
  ]);

  return (
    <>
      <h1 className="section-title mb-3">Checkout</h1>
      <CheckoutForm
        // One token per page load: submitting the same form twice can never create two orders.
        token={randomUUID()}
        zones={zones.map((z) => ({ id: z.id, name: z.name, fee: z.fee, estimate: z.estimate }))}
        defaultFee={settings.defaultDeliveryFee}
        subtotal={cart.subtotal}
        addresses={addresses.map((a) => ({
          id: a.id, label: a.label, fullName: a.fullName, phone: a.phone, altPhone: a.altPhone,
          zoneId: a.zoneId, town: a.town, details: a.details, instructions: a.instructions,
        }))}
        defaults={{ name: user.name, phone: user.phone }}
      >
        <ul className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-1">
          {cart.items.map((item) => (
            <li key={item.id} className="flex gap-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(item.product.images[0]?.key)} alt="" className="size-14 shrink-0 rounded-lg bg-neutral-100 object-cover" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 leading-snug">{item.product.name}</p>
                <p className="text-xs text-neutral-500">
                  {[item.size, item.color].filter(Boolean).join(" · ")}{item.size || item.color ? " · " : ""}Qty {item.quantity} × {formatUGX(item.product.price)}
                </p>
              </div>
              <p className="shrink-0 font-semibold">{formatUGX(item.product.price * item.quantity)}</p>
            </li>
          ))}
        </ul>
      </CheckoutForm>
    </>
  );
}

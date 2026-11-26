"use client";

import { useState } from "react";
import { placeOrderAction } from "@/actions/orders";
import { formatUGX } from "@/lib/format";
import { ActionForm, SubmitButton } from "./forms";

type Zone = { id: string; name: string; fee: number; estimate: string };
type SavedAddress = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  altPhone: string | null;
  zoneId: string | null;
  town: string;
  details: string;
  instructions: string | null;
};
type Fields = {
  customerName: string;
  momoPhone: string;
  altPhone: string;
  zoneId: string;
  otherDistrict: string;
  town: string;
  addressDetails: string;
  instructions: string;
};

export function CheckoutForm({
  token,
  zones,
  defaultFee,
  subtotal,
  addresses,
  defaults,
  children,
}: {
  token: string;
  zones: Zone[];
  defaultFee: number;
  subtotal: number;
  addresses: SavedAddress[];
  defaults: { name: string; phone: string };
  /** The list of items being ordered, rendered on the server. */
  children: React.ReactNode;
}) {
  const fromAddress = (a: SavedAddress): Fields => ({
    customerName: a.fullName,
    momoPhone: a.phone,
    altPhone: a.altPhone ?? "",
    zoneId: a.zoneId && zones.some((z) => z.id === a.zoneId) ? a.zoneId : "",
    otherDistrict: "",
    town: a.town,
    addressDetails: a.details,
    instructions: a.instructions ?? "",
  });
  const blank: Fields = {
    customerName: defaults.name,
    momoPhone: defaults.phone,
    altPhone: "",
    zoneId: "",
    otherDistrict: "",
    town: "",
    addressDetails: "",
    instructions: "",
  };
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "new");
  const [f, setF] = useState<Fields>(addresses[0] ? fromAddress(addresses[0]) : blank);
  const [provider, setProvider] = useState("");

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((prev) => ({ ...prev, [key]: e.target.value }));

  const zone = zones.find((z) => z.id === f.zoneId);
  const fee = zone ? zone.fee : f.zoneId === "other" ? defaultFee : null;
  const total = subtotal + (fee ?? 0);

  return (
    <ActionForm action={placeOrderAction} className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <input type="hidden" name="checkoutToken" value={token} />

      <div className="space-y-4">
        <section className="card p-4 sm:p-5">
          <h2 className="font-bold">1. Contact &amp; delivery details</h2>

          {addresses.length > 0 && (
            <div className="mt-3">
              <label className="label" htmlFor="saved">Use a saved address</label>
              <select
                id="saved"
                className="input"
                value={addressId}
                onChange={(e) => {
                  setAddressId(e.target.value);
                  const a = addresses.find((x) => x.id === e.target.value);
                  setF(a ? fromAddress(a) : blank);
                }}
              >
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>{a.label} — {a.town}, {a.details.slice(0, 40)}</option>
                ))}
                <option value="new">Enter a new address</option>
              </select>
            </div>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="customerName">Full name</label>
              <input id="customerName" name="customerName" className="input" autoComplete="name" required value={f.customerName} onChange={set("customerName")} />
            </div>
            <div>
              <label className="label" htmlFor="momoPhone">Mobile Money phone number</label>
              <input id="momoPhone" name="momoPhone" type="tel" inputMode="tel" className="input" placeholder="07XX XXX XXX" required value={f.momoPhone} onChange={set("momoPhone")} />
              <p className="hint">We will call this number about your order.</p>
            </div>
            <div>
              <label className="label" htmlFor="altPhone">Alternative contact number <span className="font-normal text-neutral-500">(optional)</span></label>
              <input id="altPhone" name="altPhone" type="tel" inputMode="tel" className="input" placeholder="07XX XXX XXX" value={f.altPhone} onChange={set("altPhone")} />
            </div>
            <div>
              <label className="label" htmlFor="zoneId">District / delivery area</label>
              <select id="zoneId" name="zoneId" className="input" required value={f.zoneId} onChange={set("zoneId")}>
                <option value="" disabled>Choose your area…</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>{z.name} — {formatUGX(z.fee)}</option>
                ))}
                <option value="other">Other district — {formatUGX(defaultFee)}</option>
              </select>
              {zone?.estimate && <p className="hint">Estimated delivery: {zone.estimate}</p>}
            </div>
            {f.zoneId === "other" && (
              <div>
                <label className="label" htmlFor="otherDistrict">Your district</label>
                <input id="otherDistrict" name="otherDistrict" className="input" required value={f.otherDistrict} onChange={set("otherDistrict")} />
              </div>
            )}
            <div>
              <label className="label" htmlFor="town">Town / city</label>
              <input id="town" name="town" className="input" required value={f.town} onChange={set("town")} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="addressDetails">Village, street or detailed delivery location</label>
              <textarea id="addressDetails" name="addressDetails" rows={2} className="input" placeholder="e.g. Ntinda, Kimera Road, near the Shell petrol station, blue gate" required value={f.addressDetails} onChange={set("addressDetails")} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="instructions">Delivery instructions <span className="font-normal text-neutral-500">(optional)</span></label>
              <textarea id="instructions" name="instructions" rows={2} className="input" placeholder="e.g. Call when you arrive; deliver after 5pm" value={f.instructions} onChange={set("instructions")} />
            </div>
          </div>
          {addressId === "new" && (
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" name="saveAddress" defaultChecked className="size-4 accent-brand-500" />
              Save this address to my account
            </label>
          )}
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="font-bold">2. Payment method</h2>
          <p className="mt-1 text-sm text-neutral-600">You will see the number to pay and the exact amount on the next page.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              { value: "MTN", name: "MTN Mobile Money", color: "bg-[#FFCB05] text-black", short: "MTN" },
              { value: "AIRTEL", name: "Airtel Money", color: "bg-[#E40000] text-white", short: "airtel" },
            ].map((p) => (
              <label key={p.value} className="cursor-pointer">
                <input type="radio" name="provider" value={p.value} className="peer sr-only" required checked={provider === p.value} onChange={() => setProvider(p.value)} />
                <span className="flex items-center gap-3 rounded-xl border-2 border-neutral-200 p-3 transition peer-checked:border-brand-500 peer-checked:bg-brand-50 hover:border-neutral-400 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-500">
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${p.color}`}>{p.short}</span>
                  <span className="text-sm font-semibold">{p.name}</span>
                </span>
              </label>
            ))}
          </div>
        </section>
      </div>

      <aside className="card h-fit p-4 sm:p-5 lg:sticky lg:top-44">
        <h2 className="font-bold">Order summary</h2>
        {children}
        <dl className="mt-3 space-y-2 border-t border-neutral-200 pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-semibold">{formatUGX(subtotal)}</dd></div>
          <div className="flex justify-between">
            <dt>Delivery charge</dt>
            <dd className="font-semibold">{fee === null ? <span className="font-normal text-neutral-500">Choose your area</span> : formatUGX(fee)}</dd>
          </div>
          <div className="flex justify-between border-t border-neutral-200 pt-2 text-base">
            <dt className="font-bold">Total to pay</dt>
            <dd className="font-extrabold text-brand-600">{formatUGX(total)}</dd>
          </div>
        </dl>
        <SubmitButton className="btn btn-primary mt-4 w-full">Place order</SubmitButton>
        <p className="mt-2 text-center text-xs text-neutral-500">You pay after placing the order. Nothing is charged automatically.</p>
      </aside>
    </ActionForm>
  );
}

import { MapPin, Package, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { changePasswordAction, deleteAddressAction, saveAddressAction, updateProfileAction } from "@/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "My account" };

type Zone = { id: string; name: string };
type AddressValues = {
  id: string; label: string; fullName: string; phone: string; altPhone: string | null; zoneId: string | null;
  town: string; details: string; instructions: string | null; isDefault: boolean;
};

function AddressForm({ zones, address, defaults }: { zones: Zone[]; address?: AddressValues; defaults: { name: string; phone: string } }) {
  const a = address;
  const id = a?.id ?? "new";
  return (
    <ActionForm action={saveAddressAction} className="grid gap-3 sm:grid-cols-2" resetOnSuccess={!a}>
      <input type="hidden" name="id" value={a?.id ?? ""} />
      <div>
        <label className="label" htmlFor={`label-${id}`}>Label</label>
        <input id={`label-${id}`} name="label" defaultValue={a?.label ?? "Home"} placeholder="Home, Office…" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor={`fullName-${id}`}>Full name</label>
        <input id={`fullName-${id}`} name="fullName" defaultValue={a?.fullName ?? defaults.name} required className="input" />
      </div>
      <div>
        <label className="label" htmlFor={`phone-${id}`}>Phone number</label>
        <input id={`phone-${id}`} name="phone" type="tel" defaultValue={a?.phone ?? defaults.phone} required className="input" />
      </div>
      <div>
        <label className="label" htmlFor={`altPhone-${id}`}>Alternative number (optional)</label>
        <input id={`altPhone-${id}`} name="altPhone" type="tel" defaultValue={a?.altPhone ?? ""} className="input" />
      </div>
      <div>
        <label className="label" htmlFor={`zone-${id}`}>District / delivery area</label>
        <select id={`zone-${id}`} name="zoneId" defaultValue={a?.zoneId ?? ""} className="input">
          <option value="">Other district</option>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`town-${id}`}>Town / city</label>
        <input id={`town-${id}`} name="town" defaultValue={a?.town ?? ""} required className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`details-${id}`}>Village, street or detailed location</label>
        <textarea id={`details-${id}`} name="details" rows={2} defaultValue={a?.details ?? ""} required className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`instructions-${id}`}>Delivery instructions (optional)</label>
        <input id={`instructions-${id}`} name="instructions" defaultValue={a?.instructions ?? ""} className="input" />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="isDefault" defaultChecked={a?.isDefault} className="size-4 accent-brand-500" /> Use as my default address
      </label>
      <div className="sm:col-span-2">
        <SubmitButton className="btn btn-dark">{a ? "Save address" : "Add address"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export default async function AccountPage() {
  const user = await requireUser("/account");
  const [addresses, zones, orderCount] = await Promise.all([
    db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], include: { zone: true } }),
    db.deliveryZone.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.order.count({ where: { userId: user.id } }),
  ]);
  const defaults = { name: user.name, phone: user.phone };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="section-title">My account</h1>

      <Link href="/orders" className="card flex items-center gap-3 p-4 transition hover:shadow-md">
        <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand-600"><Package className="size-5" /></span>
        <div className="flex-1">
          <p className="font-semibold">My orders &amp; shopping history</p>
          <p className="text-sm text-neutral-600">{orderCount} order{orderCount === 1 ? "" : "s"} — track deliveries and view past purchases</p>
        </div>
      </Link>

      <section className="card p-4 sm:p-5">
        <h2 className="font-bold">Personal information</h2>
        <ActionForm action={updateProfileAction} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">Full name</label>
            <input id="name" name="name" defaultValue={user.name} required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="phone">Phone number</label>
            <input id="phone" name="phone" type="tel" defaultValue={user.phone} required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" defaultValue={user.email} required className="input" />
          </div>
          <div className="sm:col-span-2"><SubmitButton className="btn btn-dark">Save changes</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-bold"><MapPin className="size-5 text-brand-600" /> Delivery addresses</h2>
        {addresses.length === 0 && <p className="mt-2 text-sm text-neutral-600">You have no saved addresses yet. Add one to check out faster.</p>}
        <ul className="mt-3 space-y-3">
          {addresses.map((a) => (
            <li key={a.id} className="rounded-xl border border-neutral-200 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="text-sm">
                  <p className="font-semibold">
                    {a.label} {a.isDefault && <span className="ml-1 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">Default</span>}
                  </p>
                  <p className="text-neutral-700">{a.fullName} · {a.phone}</p>
                  <p className="text-neutral-700">{a.details}, {a.town}{a.zone ? `, ${a.zone.name}` : ""}</p>
                </div>
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <SubmitButton className="btn btn-danger btn-sm" confirm="Tap again to delete">Delete</SubmitButton>
                </form>
              </div>
              <details className="mt-2">
                <summary className="text-sm font-semibold text-brand-600">Edit this address</summary>
                <div className="mt-3"><AddressForm zones={zones} address={a} defaults={defaults} /></div>
              </details>
            </li>
          ))}
        </ul>
        <details className="mt-4" open={addresses.length === 0}>
          <summary className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600"><Plus className="size-4" /> Add a new address</summary>
          <div className="mt-3"><AddressForm zones={zones} defaults={defaults} /></div>
        </details>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="font-bold">Change password</h2>
        <ActionForm action={changePasswordAction} className="mt-3 grid gap-3 sm:grid-cols-2" resetOnSuccess>
          <div>
            <label className="label" htmlFor="currentPassword">Current password</label>
            <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="newPassword">New password</label>
            <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={8} required className="input" />
          </div>
          <div className="sm:col-span-2"><SubmitButton className="btn btn-dark">Change password</SubmitButton></div>
        </ActionForm>
      </section>
    </div>
  );
}

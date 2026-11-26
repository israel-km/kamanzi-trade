import type { Metadata } from "next";
import {
  deleteCategoryAction,
  deleteZoneAction,
  saveCategoryAction,
  saveSettingsAction,
  saveZoneAction,
} from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/forms";
import { db } from "@/lib/db";
import { DEFAULT_INSTRUCTIONS, getSettings } from "@/lib/shop";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const [s, zones, categories] = await Promise.all([
    getSettings(),
    db.deliveryZone.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } }),
  ]);

  const providers = [
    { key: "mtn", title: "MTN Mobile Money", number: s.mtnNumber, name: s.mtnAccountName, ussd: s.mtnUssd, instructions: s.mtnInstructions, fallback: DEFAULT_INSTRUCTIONS.MTN },
    { key: "airtel", title: "Airtel Money", number: s.airtelNumber, name: s.airtelAccountName, ussd: s.airtelUssd, instructions: s.airtelInstructions, fallback: DEFAULT_INSTRUCTIONS.AIRTEL },
  ];

  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section className="card p-4 sm:p-5">
        <h2 className="font-bold">Payments &amp; contact</h2>
        <p className="mt-1 text-sm text-neutral-600">
          These are the numbers customers are told to send money to. Double-check every digit — a wrong number sends your customers&apos; money to someone else.
        </p>
        <ActionForm action={saveSettingsAction} className="mt-4 space-y-5">
          {providers.map((p) => (
            <fieldset key={p.key} className="rounded-xl border border-neutral-200 p-3 sm:p-4">
              <legend className="px-1 text-sm font-bold">{p.title}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor={`${p.key}Number`}>Payment number</label>
                  <input id={`${p.key}Number`} name={`${p.key}Number`} type="tel" defaultValue={p.number} placeholder="07XX XXX XXX" className="input font-mono" />
                  <p className="hint">Leave empty to switch this method off.</p>
                </div>
                <div>
                  <label className="label" htmlFor={`${p.key}AccountName`}>Registered name</label>
                  <input id={`${p.key}AccountName`} name={`${p.key}AccountName`} defaultValue={p.name} className="input" />
                  <p className="hint">Customers see this name when they confirm the payment.</p>
                </div>
                <div>
                  <label className="label" htmlFor={`${p.key}Ussd`}>USSD code</label>
                  <input id={`${p.key}Ussd`} name={`${p.key}Ussd`} defaultValue={p.ussd} required className="input font-mono" />
                  <p className="hint">Opened by the &quot;Pay with Mobile Money&quot; button.</p>
                </div>
                <div className="sm:col-span-3">
                  <label className="label" htmlFor={`${p.key}Instructions`}>Payment instructions (one step per line)</label>
                  <textarea id={`${p.key}Instructions`} name={`${p.key}Instructions`} rows={5} defaultValue={p.instructions} placeholder={p.fallback} className="input" />
                  <p className="hint">Leave empty to use the standard steps shown in grey. Check them against your network&apos;s current menu.</p>
                </div>
              </div>
            </fieldset>
          ))}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="proofRequirement">What must customers submit as proof of payment?</label>
              <select id="proofRequirement" name="proofRequirement" defaultValue={s.proofRequirement} className="input">
                <option value="EITHER">Transaction ID or screenshot (either one)</option>
                <option value="TRANSACTION_ID">Transaction ID is required</option>
                <option value="SCREENSHOT">Screenshot is required</option>
                <option value="BOTH">Both Transaction ID and screenshot</option>
              </select>
              <p className="hint">Whatever they submit, an order is only marked as paid after you approve it.</p>
            </div>
            <div>
              <label className="label" htmlFor="whatsappNumber">WhatsApp number for customer help</label>
              <input id="whatsappNumber" name="whatsappNumber" type="tel" defaultValue={s.whatsappNumber} placeholder="07XX XXX XXX" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="supportPhone">Phone number for calls</label>
              <input id="supportPhone" name="supportPhone" type="tel" defaultValue={s.supportPhone} placeholder="07XX XXX XXX" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="defaultDeliveryFee">Delivery charge for other districts (UGX)</label>
              <input id="defaultDeliveryFee" name="defaultDeliveryFee" inputMode="numeric" defaultValue={s.defaultDeliveryFee} required className="input" />
              <p className="hint">Used when the customer&apos;s district is not in the list below.</p>
            </div>
          </div>
          <SubmitButton className="btn btn-primary">Save settings</SubmitButton>
        </ActionForm>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="font-bold">Delivery areas &amp; charges</h2>
        <p className="mt-1 text-sm text-neutral-600">Customers choose their area at checkout and are charged the amount you set here.</p>
        <ul className="mt-4 space-y-3">
          {zones.map((z) => (
            <li key={z.id} className="rounded-xl border border-neutral-200 p-3">
              <ActionForm action={saveZoneAction} className="grid items-end gap-3 sm:grid-cols-[1.4fr_1fr_1fr_auto_auto]">
                <input type="hidden" name="id" value={z.id} />
                <div>
                  <label className="label" htmlFor={`zn-${z.id}`}>Area</label>
                  <input id={`zn-${z.id}`} name="name" defaultValue={z.name} required className="input" />
                </div>
                <div>
                  <label className="label" htmlFor={`zf-${z.id}`}>Charge (UGX)</label>
                  <input id={`zf-${z.id}`} name="fee" inputMode="numeric" defaultValue={z.fee} required className="input" />
                </div>
                <div>
                  <label className="label" htmlFor={`ze-${z.id}`}>Delivery time</label>
                  <input id={`ze-${z.id}`} name="estimate" defaultValue={z.estimate} className="input" />
                </div>
                <label className="flex h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="isActive" defaultChecked={z.isActive} className="size-4 accent-brand-500" /> Active
                </label>
                <SubmitButton className="btn btn-dark">Save</SubmitButton>
              </ActionForm>
              <form action={deleteZoneAction} className="mt-2 text-right">
                <input type="hidden" name="id" value={z.id} />
                <SubmitButton className="cursor-pointer text-xs font-semibold text-red-700 hover:underline" confirm="Tap again to delete this area">Delete area</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-xl bg-neutral-50 p-3">
          <p className="mb-2 text-sm font-semibold">Add a delivery area</p>
          <ActionForm action={saveZoneAction} resetOnSuccess className="grid items-end gap-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
            <input type="hidden" name="id" value="" />
            <div>
              <label className="label" htmlFor="zn-new">Area</label>
              <input id="zn-new" name="name" required placeholder="e.g. Lira" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="zf-new">Charge (UGX)</label>
              <input id="zf-new" name="fee" inputMode="numeric" required placeholder="e.g. 25000" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="ze-new">Delivery time</label>
              <input id="ze-new" name="estimate" placeholder="e.g. 2–3 days" className="input" />
            </div>
            <SubmitButton className="btn btn-primary">Add area</SubmitButton>
          </ActionForm>
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="font-bold">Product categories</h2>
        <ul className="mt-3 divide-y divide-neutral-100">
          {categories.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start gap-3 py-2.5">
              <ActionForm action={saveCategoryAction} className="min-w-56 flex-1">
                <input type="hidden" name="id" value={c.id} />
                <div className="flex gap-2">
                  <input name="name" defaultValue={c.name} required aria-label="Category name" className="input" />
                  <SubmitButton className="btn btn-outline">Rename</SubmitButton>
                </div>
              </ActionForm>
              <span className="pt-3 text-xs text-neutral-500">{c._count.products} product(s)</span>
              {c._count.products === 0 && (
                <ActionForm action={deleteCategoryAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <SubmitButton className="btn btn-danger" confirm="Tap again">Delete</SubmitButton>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        <ActionForm action={saveCategoryAction} resetOnSuccess className="mt-3">
          <input type="hidden" name="id" value="" />
          <label className="label" htmlFor="cat-new">Add a category</label>
          <div className="flex max-w-md gap-2">
            <input id="cat-new" name="name" required placeholder="e.g. Sports & Fitness" className="input" />
            <SubmitButton className="btn btn-primary">Add</SubmitButton>
          </div>
        </ActionForm>
      </section>
    </div>
  );
}

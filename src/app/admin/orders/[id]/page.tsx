import { AlertTriangle, ArrowLeft, MapPin, Phone, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { reviewPaymentAction, saveDeliveryAction, updateOrderStatusAction } from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/forms";
import { StatusBadge, WhatsAppButton } from "@/components/ui";
import { db } from "@/lib/db";
import {
  formatDateTime,
  formatUGX,
  imageUrl,
  PAID_STATUSES,
  PROVIDER_LABELS,
  STATUS_LABELS,
  telLink,
} from "@/lib/format";
import { ADMIN_TRANSITIONS } from "@/lib/shop";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: true,
      events: { orderBy: { createdAt: "desc" } },
      submissions: { orderBy: { createdAt: "desc" }, include: { verification: { include: { admin: { select: { name: true } } } } } },
    },
  });
  if (!order) notFound();

  const status = order.status;
  const pending = order.submissions.find((s) => s.status === "PENDING");
  const next = ADMIN_TRANSITIONS[status];
  const closed = status === "DELIVERED" || status === "CANCELLED";
  const isPaid = PAID_STATUSES.includes(status);

  // The same transaction ID on another order is a common sign of a reused or fake proof.
  const txnIds = order.submissions.map((s) => s.transactionId).filter((t): t is string => !!t);
  const reused = txnIds.length
    ? await db.paymentSubmission.findMany({
        where: { transactionId: { in: txnIds }, orderId: { not: order.id } },
        select: { transactionId: true, order: { select: { id: true, orderNumber: true } } },
      })
    : [];

  const actorIds = [...new Set(order.events.map((e) => e.actorId).filter((a): a is string => !!a))];
  const actors = new Map(
    (await db.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true, role: true } })).map((u) => [u.id, u]),
  );

  const paymentStatus =
    status === "CANCELLED" ? "Order cancelled"
    : isPaid ? "Payment confirmed"
    : status === "PAYMENT_VERIFICATION_PENDING" ? "Payment received, being verified"
    : "Awaiting payment";
  const deliveryLine = order.deliveryPerson
    ? `Delivery by ${order.deliveryPerson} (${order.deliveryPhone ?? "-"})${order.deliveryExpected ? `, expected ${order.deliveryExpected}` : ""}`
    : `Delivery to ${order.addressDetails}, ${order.town}, ${order.district}`;
  const waMessage = [
    `Hello ${order.customerName}, this is Kamanzi Trade about your order ${order.orderNumber}.`,
    `Amount: ${formatUGX(order.total)}`,
    `Payment status: ${paymentStatus}`,
    `Order status: ${STATUS_LABELS[status]}`,
    deliveryLine,
  ].join("\n");

  return (
    <div className="space-y-4">
      <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-600 hover:text-ink">
        <ArrowLeft className="size-4" /> All orders
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-extrabold">{order.orderNumber}</h1>
          <p className="text-sm text-neutral-600">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <StatusBadge status={status} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {/* ------------------------------------------------- payment */}
          <section className="card p-4 sm:p-5">
            <h2 className="font-bold">Payment</h2>
            <p className="mt-1 text-sm text-neutral-600">
              Amount due: <strong className="text-ink">{formatUGX(order.total)}</strong>
              {order.preferredProvider && <> · Customer chose {PROVIDER_LABELS[order.preferredProvider]}</>}
            </p>

            {order.submissions.length === 0 && (
              <p className="notice-info mt-3">The customer has not submitted payment details yet.</p>
            )}

            <div className="mt-3 space-y-4">
              {order.submissions.map((s) => {
                const mismatch = s.amountPaid !== order.total;
                const dupes = reused.filter((r) => r.transactionId === s.transactionId);
                return (
                  <div key={s.id} className={`rounded-xl border p-3 sm:p-4 ${s.status === "PENDING" ? "border-brand-500 bg-brand-50/40" : "border-neutral-200"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">Submitted {formatDateTime(s.createdAt)}</p>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        s.status === "PENDING" ? "bg-sky-100 text-sky-900" : s.status === "APPROVED" ? "bg-green-100 text-green-900" : "bg-red-100 text-red-800"
                      }`}>
                        {s.status === "PENDING" ? "Waiting for your review" : s.status === "APPROVED" ? "Approved" : "Rejected"}
                      </span>
                    </div>
                    <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_auto]">
                      <dl className="grid grid-cols-2 gap-3 text-sm">
                        <div><dt className="text-xs text-neutral-500">Provider</dt><dd className="font-semibold">{PROVIDER_LABELS[s.provider]}</dd></div>
                        <div><dt className="text-xs text-neutral-500">Paid from</dt><dd className="font-mono font-semibold">{s.payerPhone}</dd></div>
                        <div>
                          <dt className="text-xs text-neutral-500">Amount customer says they paid</dt>
                          <dd className={`font-semibold ${mismatch ? "text-red-700" : ""}`}>{formatUGX(s.amountPaid)}</dd>
                        </div>
                        <div><dt className="text-xs text-neutral-500">Transaction ID</dt><dd className="font-mono font-semibold break-all">{s.transactionId ?? "— not provided"}</dd></div>
                      </dl>
                      {s.screenshotKey ? (
                        <a href={imageUrl(s.screenshotKey)} target="_blank" rel="noopener noreferrer" className="block w-32 shrink-0" title="Open full screenshot">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={imageUrl(s.screenshotKey)} alt="Payment screenshot" className="max-h-48 w-full rounded-lg border border-neutral-300 object-cover object-top" />
                          <span className="mt-1 block text-center text-xs font-semibold text-brand-600">Open screenshot</span>
                        </a>
                      ) : (
                        <p className="text-xs text-neutral-500">No screenshot</p>
                      )}
                    </div>

                    {mismatch && (
                      <p className="notice-warn mt-3 flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        The amount entered ({formatUGX(s.amountPaid)}) is different from the order total ({formatUGX(order.total)}).
                      </p>
                    )}
                    {dupes.length > 0 && (
                      <p className="notice-error mt-3 flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        <span>
                          This Transaction ID was also submitted for{" "}
                          {dupes.map((d, i) => (
                            <span key={d.order.id}>{i > 0 && ", "}<Link href={`/admin/orders/${d.order.id}`} className="font-bold underline">{d.order.orderNumber}</Link></span>
                          ))}. One payment cannot pay for two orders.
                        </span>
                      </p>
                    )}

                    {s.verification && (
                      <p className="mt-3 text-sm text-neutral-700">
                        {s.verification.approved ? "Approved" : "Rejected"} by {s.verification.admin?.name ?? "administrator"} on {formatDateTime(s.verification.createdAt)}
                        {s.verification.reason ? ` — ${s.verification.reason}` : ""}
                      </p>
                    )}

                    {s.status === "PENDING" && status === "PAYMENT_VERIFICATION_PENDING" && (
                      <ActionForm action={reviewPaymentAction} className="mt-4 border-t border-neutral-200 pt-4">
                        <input type="hidden" name="submissionId" value={s.id} />
                        <p className="text-sm font-semibold">Verify this payment</p>
                        <p className="mt-1 text-sm text-neutral-700">
                          Open your {PROVIDER_LABELS[s.provider]} messages or statement and find this transaction. Check the Transaction ID, the sender&apos;s number and the amount. A screenshot alone is not proof — screenshots can be edited.
                        </p>
                        <label className="mt-3 flex items-start gap-2 text-sm font-medium">
                          <input type="checkbox" name="confirmChecked" className="mt-0.5 size-4 accent-brand-500" />
                          I have checked my Mobile Money account and received {formatUGX(order.total)} for this order.
                        </label>
                        <div className="mt-3">
                          <label className="label" htmlFor={`reason-${s.id}`}>Reason / note <span className="font-normal text-neutral-500">(required when rejecting — the customer will see it)</span></label>
                          <input id={`reason-${s.id}`} name="reason" className="input" placeholder="e.g. No transaction with this ID was found on our account" />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <SubmitButton name="decision" value="approve" className="btn bg-green-600 text-white hover:bg-green-700">Approve payment</SubmitButton>
                          <SubmitButton name="decision" value="reject" className="btn btn-danger">Reject payment</SubmitButton>
                        </div>
                      </ActionForm>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* --------------------------------------------------- items */}
          <section className="card p-4 sm:p-5">
            <h2 className="font-bold">Items</h2>
            <ul className="mt-3 divide-y divide-neutral-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-3 py-3 text-sm first:pt-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(item.imageKey)} alt="" className="size-14 shrink-0 rounded-lg bg-neutral-100 object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-neutral-600">
                      {item.size && <>Size: <strong>{item.size}</strong> · </>}
                      {item.color && <>Colour: <strong>{item.color}</strong> · </>}
                      Qty <strong>{item.quantity}</strong> × {formatUGX(item.unitPrice)}
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold">{formatUGX(item.unitPrice * item.quantity)}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-neutral-200 pt-3 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatUGX(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Delivery charge</dt><dd>{formatUGX(order.deliveryFee)}</dd></div>
              <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatUGX(order.total)}</dd></div>
            </dl>
          </section>

          {/* ------------------------------------------------- history */}
          <section className="card p-4 sm:p-5">
            <h2 className="font-bold">Status history</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {order.events.map((e) => {
                const actor = e.actorId ? actors.get(e.actorId) : null;
                return (
                  <li key={e.id} className="border-l-2 border-brand-500 pl-3">
                    <p className="font-semibold">{STATUS_LABELS[e.status]}</p>
                    {e.note && <p className="text-neutral-700">{e.note}</p>}
                    <p className="text-xs text-neutral-500">
                      {formatDateTime(e.createdAt)}{actor ? ` · ${actor.name} (${actor.role === "ADMIN" ? "admin" : "customer"})` : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="space-y-4">
          {/* ------------------------------------------------ customer */}
          <section className="card p-4 sm:p-5">
            <h2 className="font-bold">Customer</h2>
            <p className="mt-2 text-sm font-semibold">{order.customerName}</p>
            <p className="text-sm text-neutral-700">Mobile Money: {order.momoPhone}</p>
            {order.altPhone && <p className="text-sm text-neutral-700">Alternative: {order.altPhone}</p>}
            <p className="text-sm text-neutral-700">
              Account: <Link href={`/admin/customers/${order.user.id}`} className="font-semibold text-brand-600 hover:underline">{order.user.email}</Link>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <WhatsAppButton phone={order.momoPhone} text={waMessage}>WhatsApp update</WhatsAppButton>
              <a href={telLink(order.momoPhone)} className="btn btn-outline btn-sm"><Phone className="size-4" /> Call</a>
              {order.altPhone && <a href={telLink(order.altPhone)} className="btn btn-outline btn-sm"><Phone className="size-4" /> Call alt.</a>}
            </div>
            <details className="mt-3">
              <summary className="text-xs font-semibold text-neutral-600">Preview the WhatsApp message</summary>
              <p className="mt-2 rounded-lg bg-neutral-100 p-2 text-xs whitespace-pre-line text-neutral-800">{waMessage}</p>
            </details>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-bold"><MapPin className="size-4 text-brand-600" /> Delivery location</h2>
            <address className="mt-2 text-sm leading-relaxed not-italic">
              <strong>{order.district}</strong> — {order.town}<br />
              {order.addressDetails}
              {order.instructions && (<><br /><span className="text-neutral-600">Instructions: {order.instructions}</span></>)}
            </address>
          </section>

          {/* ---------------------------------------------- delivery */}
          <section className="card p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-bold"><Truck className="size-4 text-brand-600" /> Delivery details</h2>
            {closed ? (
              <dl className="mt-2 space-y-1 text-sm">
                <div><dt className="inline text-neutral-500">Delivery person: </dt><dd className="inline font-semibold">{order.deliveryPerson ?? "—"} {order.deliveryPhone ?? ""}</dd></div>
                {order.deliveredAt && <div><dt className="inline text-neutral-500">Delivered: </dt><dd className="inline font-semibold">{formatDateTime(order.deliveredAt)}</dd></div>}
              </dl>
            ) : (
              <ActionForm action={saveDeliveryAction} className="mt-3 space-y-3">
                <input type="hidden" name="orderId" value={order.id} />
                <div>
                  <label className="label" htmlFor="deliveryPerson">Delivery person / rider</label>
                  <input id="deliveryPerson" name="deliveryPerson" defaultValue={order.deliveryPerson ?? ""} className="input" placeholder="Name of rider or courier" />
                </div>
                <div>
                  <label className="label" htmlFor="deliveryPhone">Delivery person&apos;s phone</label>
                  <input id="deliveryPhone" name="deliveryPhone" type="tel" defaultValue={order.deliveryPhone ?? ""} className="input" placeholder="07XX XXX XXX" />
                </div>
                <div>
                  <label className="label" htmlFor="deliveryExpected">Expected delivery</label>
                  <input id="deliveryExpected" name="deliveryExpected" defaultValue={order.deliveryExpected ?? ""} className="input" placeholder="e.g. Today between 2pm and 5pm" />
                </div>
                {status === "AWAITING_PAYMENT" && (
                  <div>
                    <label className="label" htmlFor="deliveryFee">Delivery charge (UGX)</label>
                    <input id="deliveryFee" name="deliveryFee" inputMode="numeric" defaultValue={order.deliveryFee} className="input" />
                    <p className="hint">Can be changed only before the customer pays. The customer is notified of the new total.</p>
                  </div>
                )}
                <SubmitButton className="btn btn-dark w-full">Save delivery details</SubmitButton>
              </ActionForm>
            )}
          </section>

          {/* ------------------------------------------------- status */}
          <section className="card p-4 sm:p-5">
            <h2 className="font-bold">Update order status</h2>
            {next.length === 0 ? (
              <p className="mt-2 text-sm text-neutral-600">This order is {STATUS_LABELS[status].toLowerCase()} and can no longer be changed.</p>
            ) : (
              <ActionForm action={updateOrderStatusAction} className="mt-3 space-y-3">
                <input type="hidden" name="orderId" value={order.id} />
                {pending && <p className="notice-info">To confirm payment, use the &quot;Verify this payment&quot; section.</p>}
                {status === "AWAITING_PAYMENT" && <p className="notice-info">This order moves forward when the customer submits payment details and you approve them.</p>}
                <div>
                  <label className="label" htmlFor="to">New status</label>
                  <select id="to" name="to" className="input" defaultValue={next[0]} key={status}>
                    {next.map((s) => <option key={s} value={s}>{s === "DELIVERED" ? "Delivered — mark as delivered" : STATUS_LABELS[s]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="note">Note <span className="font-normal text-neutral-500">(the customer can see it; required when cancelling)</span></label>
                  <input id="note" name="note" className="input" />
                </div>
                <SubmitButton className="btn btn-primary w-full">Update status</SubmitButton>
              </ActionForm>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

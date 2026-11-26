import { Check, CheckCircle2, Clock, MapPin, Phone, Smartphone, Truck, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelMyOrderAction, submitPaymentProofAction } from "@/actions/orders";
import { ActionForm, CopyButton, SubmitButton } from "@/components/forms";
import { StatusBadge, WhatsAppButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  formatDateTime,
  formatUGX,
  imageUrl,
  PROVIDER_LABELS,
  STATUS_LABELS,
  telLink,
  type OrderStatusValue,
  type ProviderValue,
} from "@/lib/format";
import { getSettings, providerConfig } from "@/lib/shop";

export const metadata: Metadata = { title: "Order details" };

const FLOW: OrderStatusValue[] = [
  "AWAITING_PAYMENT",
  "PAYMENT_VERIFICATION_PENDING",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "READY_FOR_DELIVERY",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

const PROOF_HINT = {
  EITHER: "Enter the Transaction ID from your confirmation SMS, or upload a screenshot of it. You can also provide both.",
  TRANSACTION_ID: "Enter the Transaction ID from your confirmation SMS. A screenshot is optional.",
  SCREENSHOT: "Upload a screenshot of your payment confirmation message. The Transaction ID is optional.",
  BOTH: "Enter the Transaction ID and upload a screenshot of your payment confirmation message.",
};

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ placed?: string; pay?: string }>;
}) {
  const { orderNumber } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/orders/${orderNumber}`);

  // The userId filter is what stops one customer from opening another customer's order.
  const order = await db.order.findFirst({
    where: { orderNumber, userId: user.id },
    include: {
      items: true,
      events: { orderBy: { createdAt: "asc" } },
      submissions: { orderBy: { createdAt: "desc" }, include: { verification: true } },
    },
  });
  if (!order) notFound();

  const settings = await getSettings();
  const status = order.status;
  const cancelled = status === "CANCELLED";
  const currentIndex = FLOW.indexOf(status);
  const dateOf = (s: OrderStatusValue) => order.events.findLast((e) => e.status === s)?.createdAt;
  const lastSubmission = order.submissions[0];
  const lastRejected = lastSubmission?.status === "REJECTED" ? lastSubmission : null;

  const selected: ProviderValue =
    sp.pay === "MTN" || sp.pay === "AIRTEL" ? sp.pay : (order.preferredProvider ?? "MTN");
  const pay = providerConfig(settings, selected);
  const steps = pay.instructions.split("\n").map((s) => s.trim()).filter(Boolean);
  const helpText = `Hello Kamanzi Trade, I need help with my order ${order.orderNumber}.`;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {sp.placed === "1" && status === "AWAITING_PAYMENT" && (
        <div className="notice-success flex animate-fade-up items-start gap-2">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
          <p><strong>Your order has been placed.</strong> Complete the payment below, then submit your payment details so we can verify it.</p>
        </div>
      )}

      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-neutral-500">Order number</p>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-xl font-extrabold">{order.orderNumber}</h1>
              <CopyButton value={order.orderNumber} />
            </div>
            <p className="mt-1 text-xs text-neutral-500">Placed on {formatDateTime(order.createdAt)}</p>
          </div>
          <StatusBadge status={status} />
        </div>

        {cancelled ? (
          <div className="notice-error mt-4 flex items-start gap-2">
            <XCircle className="mt-0.5 size-5 shrink-0" />
            <p><strong>This order was cancelled</strong> on {formatDateTime(dateOf("CANCELLED") ?? order.updatedAt)}.{order.cancelReason ? ` Reason: ${order.cancelReason}` : ""}</p>
          </div>
        ) : (
          <ol className="mt-5">
            {FLOW.map((s, i) => {
              const done = i < currentIndex || status === "DELIVERED";
              const current = i === currentIndex && status !== "DELIVERED";
              const date = i <= currentIndex ? dateOf(s) : undefined;
              return (
                <li key={s} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < FLOW.length - 1 && (
                    <span className={`absolute top-6 left-[11px] h-full w-0.5 ${i < currentIndex ? "bg-green-500" : "bg-neutral-200"}`} aria-hidden />
                  )}
                  <span
                    className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full text-white ${
                      done ? "bg-green-500" : current ? "bg-brand-500 ring-4 ring-brand-100" : "bg-neutral-200"
                    }`}
                  >
                    {done ? <Check className="size-3.5" /> : current ? <Clock className="size-3.5" /> : null}
                  </span>
                  <div className="-mt-0.5">
                    <p className={`text-sm ${done || current ? "font-semibold" : "text-neutral-500"}`}>{STATUS_LABELS[s]}</p>
                    {date && <p className="text-xs text-neutral-500">{formatDateTime(date)}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* ------------------------------------------------ payment: awaiting */}
      {status === "AWAITING_PAYMENT" && (
        <section className="card overflow-hidden" id="pay">
          <div className="bg-ink px-4 py-3 text-white sm:px-5">
            <h2 className="flex items-center gap-2 font-bold"><Smartphone className="size-5 text-brand-400" /> Pay with Mobile Money</h2>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            {lastRejected && (
              <div className="notice-error">
                <p className="font-semibold">Your previous payment submission could not be verified.</p>
                <p className="mt-1">Reason: {lastRejected.verification?.reason ?? "Not specified"}</p>
                <p className="mt-1">Please check your details and submit them again, or contact us for help.</p>
              </div>
            )}

            <div>
              <p className="label">Step 1 — Choose how you want to pay</p>
              <div className="grid grid-cols-2 gap-2">
                {(["MTN", "AIRTEL"] as const).map((p) => (
                  <Link
                    key={p}
                    href={`/orders/${order.orderNumber}?pay=${p}#pay`}
                    scroll={false}
                    aria-current={selected === p}
                    className={`flex items-center gap-2 rounded-xl border-2 p-2.5 text-sm font-semibold transition ${
                      selected === p ? "border-brand-500 bg-brand-50" : "border-neutral-200 hover:border-neutral-400"
                    }`}
                  >
                    <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold ${p === "MTN" ? "bg-[#FFCB05] text-black" : "bg-[#E40000] text-white"}`}>
                      {p === "MTN" ? "MTN" : "airtel"}
                    </span>
                    {PROVIDER_LABELS[p]}
                  </Link>
                ))}
              </div>
            </div>

            {!pay.number ? (
              <div className="notice-warn">
                <p className="font-semibold">{PROVIDER_LABELS[selected]} payments are not available yet.</p>
                <p className="mt-1">Please choose the other payment method or contact us and we will help you complete your order.</p>
              </div>
            ) : (
              <>
                <div>
                  <p className="label">Step 2 — Send the exact amount to our number</p>
                  <dl className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-neutral-50">
                    <div className="flex items-center justify-between gap-3 p-3">
                      <div>
                        <dt className="text-xs text-neutral-500">Pay to ({PROVIDER_LABELS[selected]})</dt>
                        <dd className="font-mono text-lg font-bold tracking-wide">{pay.number}</dd>
                        {pay.accountName && <dd className="text-xs text-neutral-600">Registered name: <strong>{pay.accountName}</strong></dd>}
                      </div>
                      <CopyButton value={pay.number} label="Copy number" />
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3">
                      <div>
                        <dt className="text-xs text-neutral-500">Exact amount to pay</dt>
                        <dd className="text-lg font-extrabold text-brand-600">{formatUGX(order.total)}</dd>
                      </div>
                      <CopyButton value={String(order.total)} label="Copy amount" />
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3">
                      <div>
                        <dt className="text-xs text-neutral-500">Reason / reference</dt>
                        <dd className="font-mono font-semibold">{order.orderNumber}</dd>
                      </div>
                    </div>
                  </dl>

                  <a href={telLink(pay.ussd)} className="btn btn-primary mt-3 w-full text-base">
                    <Phone className="size-5" aria-hidden /> Pay with Mobile Money ({pay.ussd})
                  </a>
                  <p className="hint">
                    This opens your phone&apos;s dialer with the {PROVIDER_LABELS[selected]} menu code. The payment itself is made by you in that menu — this website does not take money from your account.
                  </p>

                  <details className="mt-3 rounded-xl border border-neutral-200 p-3" open>
                    <summary className="text-sm font-semibold">Button not working? Follow these steps on your phone</summary>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-neutral-700">
                      {steps.map((s, i) => <li key={i}>{s.replace(/^\d+[.)]\s*/, "")}</li>)}
                    </ol>
                  </details>
                </div>

                <div className="border-t border-neutral-200 pt-4">
                  <p className="label">Step 3 — After paying, confirm your payment here</p>
                  <p className="mb-3 text-sm text-neutral-600">{PROOF_HINT[settings.proofRequirement]}</p>
                  <ActionForm action={submitPaymentProofAction} className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="orderNumber">Order number</label>
                      <input id="orderNumber" name="orderNumber" value={order.orderNumber} readOnly className="input bg-neutral-100 font-mono" />
                    </div>
                    <div>
                      <label className="label" htmlFor="provider">Mobile Money provider</label>
                      <select id="provider" name="provider" defaultValue={selected} key={selected} className="input" required>
                        <option value="MTN">MTN Mobile Money</option>
                        <option value="AIRTEL">Airtel Money</option>
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="payerPhone">Phone number used for payment</label>
                      <input id="payerPhone" name="payerPhone" type="tel" inputMode="tel" defaultValue={order.momoPhone} required className="input" />
                    </div>
                    <div>
                      <label className="label" htmlFor="amountPaid">Amount paid (UGX)</label>
                      <input id="amountPaid" name="amountPaid" inputMode="numeric" defaultValue={order.total} required className="input" />
                    </div>
                    <div>
                      <label className="label" htmlFor="transactionId">Transaction ID / reference number</label>
                      <input id="transactionId" name="transactionId" autoComplete="off" placeholder="From your confirmation SMS" className="input font-mono" />
                    </div>
                    <div>
                      <label className="label" htmlFor="screenshot">Payment screenshot</label>
                      <input id="screenshot" name="screenshot" type="file" accept="image/jpeg,image/png,image/webp" className="input p-1.5 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white" />
                      <p className="hint">JPG or PNG, up to 8 MB.</p>
                    </div>
                    <div className="sm:col-span-2">
                      <SubmitButton className="btn btn-dark w-full">Submit payment details</SubmitButton>
                    </div>
                  </ActionForm>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* ----------------------------------------- payment: being verified */}
      {status === "PAYMENT_VERIFICATION_PENDING" && lastSubmission && (
        <section className="card p-4 sm:p-5">
          <div className="notice-info flex items-start gap-2">
            <Clock className="mt-0.5 size-5 shrink-0" />
            <p>Your payment details have been submitted successfully. Your order is awaiting payment verification. We will contact you once your payment has been confirmed.</p>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-neutral-500">Provider</dt><dd className="font-semibold">{PROVIDER_LABELS[lastSubmission.provider]}</dd></div>
            <div><dt className="text-xs text-neutral-500">Paid from</dt><dd className="font-semibold">{lastSubmission.payerPhone}</dd></div>
            <div><dt className="text-xs text-neutral-500">Amount</dt><dd className="font-semibold">{formatUGX(lastSubmission.amountPaid)}</dd></div>
            <div><dt className="text-xs text-neutral-500">Transaction ID</dt><dd className="font-mono font-semibold break-all">{lastSubmission.transactionId ?? "—"}</dd></div>
          </dl>
          {lastSubmission.screenshotKey && (
            <a href={imageUrl(lastSubmission.screenshotKey)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-brand-600 hover:underline">
              View the screenshot you uploaded
            </a>
          )}
        </section>
      )}

      {status === "PAYMENT_CONFIRMED" || status === "PROCESSING" ? (
        <p className="notice-success flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
          <span><strong>Payment confirmed.</strong> We are preparing your order and will notify you when it is on its way.</span>
        </p>
      ) : null}

      {/* -------------------------------------------------------- delivery */}
      {(status === "OUT_FOR_DELIVERY" || status === "READY_FOR_DELIVERY" || status === "DELIVERED") && (
        <section className="card p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-bold"><Truck className="size-5 text-brand-600" /> Delivery</h2>
          {status === "READY_FOR_DELIVERY" && <p className="mt-2 text-sm text-neutral-700">Your order is packed and will be handed to the delivery person shortly.</p>}
          {status === "DELIVERED" && (
            <p className="mt-2 text-sm text-neutral-700">Delivered on {formatDateTime(order.deliveredAt ?? order.updatedAt)}. Thank you for shopping with Kamanzi Trade!</p>
          )}
          {status === "OUT_FOR_DELIVERY" && (
            <>
              <p className="mt-2 text-sm text-neutral-700">Your order is on its way. Please keep your phone on.</p>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-neutral-500">Delivery person</dt><dd className="font-semibold">{order.deliveryPerson}</dd></div>
                <div>
                  <dt className="text-xs text-neutral-500">Contact</dt>
                  <dd><a href={telLink(order.deliveryPhone ?? "")} className="font-semibold text-brand-600 hover:underline">{order.deliveryPhone}</a></dd>
                </div>
                {order.deliveryExpected && <div><dt className="text-xs text-neutral-500">Expected delivery</dt><dd className="font-semibold">{order.deliveryExpected}</dd></div>}
              </dl>
            </>
          )}
        </section>
      )}

      {/* ----------------------------------------------------------- items */}
      <section className="card p-4 sm:p-5">
        <h2 className="font-bold">Items in this order</h2>
        <ul className="mt-3 divide-y divide-neutral-100">
          {order.items.map((item) => (
            <li key={item.id} className="flex gap-3 py-3 text-sm first:pt-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(item.imageKey)} alt="" className="size-14 shrink-0 rounded-lg bg-neutral-100 object-cover" />
              <div className="min-w-0 flex-1">
                <p className="leading-snug font-medium">{item.name}</p>
                <p className="text-xs text-neutral-500">
                  {[item.size, item.color].filter(Boolean).join(" · ")}{item.size || item.color ? " · " : ""}Qty {item.quantity} × {formatUGX(item.unitPrice)}
                </p>
              </div>
              <p className="shrink-0 font-semibold">{formatUGX(item.unitPrice * item.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className="space-y-1.5 border-t border-neutral-200 pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatUGX(order.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery charge ({order.district})</dt><dd>{formatUGX(order.deliveryFee)}</dd></div>
          <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatUGX(order.total)}</dd></div>
        </dl>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-bold"><MapPin className="size-5 text-brand-600" /> Delivery address</h2>
        <address className="mt-2 text-sm leading-relaxed text-neutral-800 not-italic">
          {order.customerName}<br />
          {order.momoPhone}{order.altPhone ? ` / ${order.altPhone}` : ""}<br />
          {order.addressDetails}<br />
          {order.town}, {order.district}
          {order.instructions && (<><br /><span className="text-neutral-600">Instructions: {order.instructions}</span></>)}
        </address>
      </section>

      {order.events.some((e) => e.note) && (
        <section className="card p-4 sm:p-5">
          <h2 className="font-bold">Order updates</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {order.events.filter((e) => e.note).reverse().map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-x-4 border-b border-neutral-100 pb-2 last:border-0">
                <span>{e.note}</span>
                <span className="text-xs text-neutral-500">{formatDateTime(e.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {settings.whatsappNumber && <WhatsAppButton phone={settings.whatsappNumber} text={helpText} className="btn bg-[#25D366] text-white hover:brightness-95">Get help on WhatsApp</WhatsAppButton>}
          <Link href="/orders" className="btn btn-outline">All my orders</Link>
        </div>
        {status === "AWAITING_PAYMENT" && (
          <form action={cancelMyOrderAction}>
            <input type="hidden" name="orderNumber" value={order.orderNumber} />
            <SubmitButton className="btn btn-danger" confirm="Tap again to cancel this order">Cancel order</SubmitButton>
          </form>
        )}
      </div>
    </div>
  );
}

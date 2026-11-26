// Helpers that are safe to use on both the server and in client components.

export const SHOP_NAME = "Kamanzi Trade";
export const TAGLINE = "Your Marketplace, Your Convenience.";

export function formatUGX(amount: number): string {
  return `UGX ${Math.round(amount).toLocaleString("en-US")}`;
}

const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Kampala",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Kampala",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatDateTime(d: Date): string {
  return dateTimeFmt.format(d);
}
export function formatDate(d: Date): string {
  return dateFmt.format(d);
}

/**
 * Normalises a Ugandan phone number to the local 10-digit form (07XXXXXXXX).
 * Accepts 07..., 7..., +2567..., 2567... with spaces or dashes. Returns null if invalid.
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "");
  const m = /^(?:\+?256|0)?([2347]\d{8})$/.exec(digits);
  return m ? `0${m[1]}` : null;
}

/** 07XXXXXXXX -> 2567XXXXXXXX (for wa.me links). */
export function toIntlPhone(local: string): string {
  const n = normalizePhone(local);
  return n ? `256${n.slice(1)}` : local.replace(/\D/g, "");
}

export function whatsappLink(phone: string, text?: string): string {
  const base = `https://wa.me/${toIntlPhone(phone)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** tel: link that opens the phone dialer, e.g. for USSD codes like *165# */
export function telLink(value: string): string {
  return `tel:${encodeURIComponent(value.replace(/\s/g, ""))}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function discountPercent(price: number, compareAtPrice: number | null | undefined): number {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function imageUrl(key: string | null | undefined): string {
  return key ? `/api/files/${key}` : "/placeholder.svg";
}

// ------------------------------------------------------------ order status

export const ORDER_STATUSES = [
  "AWAITING_PAYMENT",
  "PAYMENT_VERIFICATION_PENDING",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "READY_FOR_DELIVERY",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatusValue, string> = {
  AWAITING_PAYMENT: "Awaiting Payment",
  PAYMENT_VERIFICATION_PENDING: "Payment Verification Pending",
  PAYMENT_CONFIRMED: "Payment Confirmed",
  PROCESSING: "Order Processing",
  READY_FOR_DELIVERY: "Ready for Delivery",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const STATUS_STYLES: Record<OrderStatusValue, string> = {
  AWAITING_PAYMENT: "bg-amber-100 text-amber-900",
  PAYMENT_VERIFICATION_PENDING: "bg-sky-100 text-sky-900",
  PAYMENT_CONFIRMED: "bg-emerald-100 text-emerald-900",
  PROCESSING: "bg-indigo-100 text-indigo-900",
  READY_FOR_DELIVERY: "bg-violet-100 text-violet-900",
  OUT_FOR_DELIVERY: "bg-orange-100 text-orange-900",
  DELIVERED: "bg-green-600 text-white",
  CANCELLED: "bg-neutral-200 text-neutral-700",
};

/** Statuses that count as paid (used for revenue and "confirmed payments"). */
export const PAID_STATUSES: OrderStatusValue[] = [
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "READY_FOR_DELIVERY",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export const PROVIDER_LABELS = { MTN: "MTN Mobile Money", AIRTEL: "Airtel Money" } as const;
export type ProviderValue = keyof typeof PROVIDER_LABELS;

export type ActionState = { error?: string; message?: string };

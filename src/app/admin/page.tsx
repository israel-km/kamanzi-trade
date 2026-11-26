import { AlertTriangle, Banknote, CheckCircle2, Clock, Package, ShoppingBag, Truck, Users } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDateTime, formatUGX, PAID_STATUSES } from "@/lib/format";
import { getSettings } from "@/lib/shop";

const LOW_STOCK = 5;

export default async function AdminDashboard() {
  const [settings, revenue, byStatus, productCount, outOfStock, lowStock, customers, recent, toVerify] = await Promise.all([
    getSettings(),
    db.order.aggregate({ where: { status: { in: PAID_STATUSES } }, _sum: { total: true }, _count: true }),
    db.order.groupBy({ by: ["status"], _count: true }),
    db.product.count({ where: { isArchived: false } }),
    db.product.count({ where: { isArchived: false, OR: [{ stock: 0 }, { isAvailable: false }] } }),
    db.product.findMany({
      where: { isArchived: false, isAvailable: true, stock: { lte: LOW_STOCK } },
      orderBy: { stock: "asc" },
      take: 8,
      select: { id: true, name: true, stock: true },
    }),
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
    db.order.findMany({
      where: { status: "PAYMENT_VERIFICATION_PENDING" },
      orderBy: { updatedAt: "asc" },
      take: 8,
      include: { submissions: { where: { status: "PENDING" }, take: 1 } },
    }),
  ]);

  const count = (...statuses: string[]) => byStatus.filter((s) => statuses.includes(s.status)).reduce((n, s) => n + s._count, 0);
  const totalOrders = byStatus.reduce((n, s) => n + s._count, 0);
  const awaitingDelivery = count("PAYMENT_CONFIRMED", "PROCESSING", "READY_FOR_DELIVERY", "OUT_FOR_DELIVERY");

  const setup = [
    !settings.mtnNumber && !settings.airtelNumber && "Add your MTN and/or Airtel Mobile Money number — customers cannot pay until you do.",
    settings.mtnNumber && !settings.airtelNumber && "Airtel Money number is not set, so customers can only pay with MTN.",
    !settings.mtnNumber && settings.airtelNumber && "MTN Mobile Money number is not set, so customers can only pay with Airtel.",
    !settings.whatsappNumber && "Add a WhatsApp number so customers can reach you for help.",
  ].filter(Boolean);

  const stats = [
    { label: "Total revenue", value: formatUGX(revenue._sum.total ?? 0), sub: "From confirmed payments", icon: Banknote, href: "/admin/orders?status=paid" },
    { label: "Total orders", value: totalOrders, sub: `${count("CANCELLED")} cancelled`, icon: ShoppingBag, href: "/admin/orders" },
    { label: "Payments to verify", value: count("PAYMENT_VERIFICATION_PENDING"), sub: `${count("AWAITING_PAYMENT")} not yet paid`, icon: Clock, href: "/admin/orders?status=PAYMENT_VERIFICATION_PENDING", alert: count("PAYMENT_VERIFICATION_PENDING") > 0 },
    { label: "Confirmed payments", value: revenue._count, sub: `${count("DELIVERED")} delivered`, icon: CheckCircle2, href: "/admin/orders?status=paid" },
    { label: "Awaiting delivery", value: awaitingDelivery, sub: `${count("OUT_FOR_DELIVERY")} out for delivery`, icon: Truck, href: "/admin/orders?status=delivery" },
    { label: "Products", value: productCount, sub: `${outOfStock} out of stock`, icon: Package, href: "/admin/products" },
    { label: "Customers", value: customers, sub: "Registered accounts", icon: Users, href: "/admin/customers" },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {setup.length > 0 && (
        <div className="notice-warn">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" /> Finish setting up your shop</p>
          <ul className="mt-1 list-disc pl-6">{setup.map((s) => <li key={String(s)}>{s}</li>)}</ul>
          <Link href="/admin/settings" className="mt-2 inline-block font-semibold underline">Open settings</Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, sub, icon: Icon, href, alert }) => (
          <Link key={label} href={href} className={`card p-4 transition hover:shadow-md ${alert ? "border-brand-500 ring-2 ring-brand-100" : ""}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-neutral-600">{label}</p>
              <Icon className={`size-4 ${alert ? "text-brand-600" : "text-neutral-400"}`} aria-hidden />
            </div>
            <p className="mt-1 text-xl font-extrabold break-words sm:text-2xl">{value}</p>
            <p className="text-xs text-neutral-500">{sub}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card">
          <h2 className="border-b border-neutral-200 px-4 py-3 font-bold">Payments waiting for verification</h2>
          {toVerify.length === 0 ? (
            <p className="p-4 text-sm text-neutral-600">No payments are waiting. You are up to date.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {toVerify.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-neutral-50">
                    <div>
                      <p className="font-mono font-bold">{o.orderNumber}</p>
                      <p className="text-xs text-neutral-600">{o.customerName} · {o.submissions[0]?.transactionId ?? "screenshot only"}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{formatUGX(o.total)}</p>
                      <p className="text-xs font-semibold text-brand-600">Verify →</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="border-b border-neutral-200 px-4 py-3 font-bold">Low stock</h2>
          {lowStock.length === 0 ? (
            <p className="p-4 text-sm text-neutral-600">All available products have more than {LOW_STOCK} in stock.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {lowStock.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/products/${p.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-neutral-50">
                    <span className="line-clamp-1">{p.name}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${p.stock === 0 ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`}>
                      {p.stock === 0 ? "Out of stock" : `${p.stock} left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
          <h2 className="font-bold">Recent orders</h2>
          <Link href="/admin/orders" className="text-sm font-semibold text-brand-600 hover:underline">View all</Link>
        </div>
        {recent.length === 0 ? (
          <p className="p-4 text-sm text-neutral-600">No orders yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id} className="hover:bg-neutral-50">
                    <td><Link href={`/admin/orders/${o.id}`} className="font-mono font-bold text-brand-600 hover:underline">{o.orderNumber}</Link></td>
                    <td>{o.customerName}</td>
                    <td className="whitespace-nowrap text-neutral-600">{formatDateTime(o.createdAt)}</td>
                    <td className="font-semibold whitespace-nowrap">{formatUGX(o.total)}</td>
                    <td><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

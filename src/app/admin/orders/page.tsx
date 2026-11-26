import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { Pagination, StatusBadge } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDateTime, formatUGX, ORDER_STATUSES, PAID_STATUSES, STATUS_LABELS, type OrderStatusValue } from "@/lib/format";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 25;
const GROUPS: Record<string, { label: string; statuses: OrderStatusValue[] }> = {
  paid: { label: "All paid orders", statuses: PAID_STATUSES },
  delivery: { label: "Awaiting delivery", statuses: ["PAYMENT_CONFIRMED", "PROCESSING", "READY_FOR_DELIVERY", "OUT_FOR_DELIVERY"] },
};

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  const statuses = GROUPS[status]?.statuses ?? (ORDER_STATUSES.includes(status as OrderStatusValue) ? [status as OrderStatusValue] : null);
  const where: Prisma.OrderWhereInput = {
    ...(statuses ? { status: { in: statuses } } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { customerName: { contains: q, mode: "insensitive" } },
            { momoPhone: { contains: q.replace(/\s/g, "") } },
            { submissions: { some: { transactionId: { contains: q.replace(/\s/g, ""), mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
  const [orders, total] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE, include: { _count: { select: { items: true } } } }),
    db.order.count({ where }),
  ]);
  const hrefFor = (p: number) => `/admin/orders?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Orders</h1>
      <form className="card flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-48 flex-1">
          <label className="label" htmlFor="q">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Order number, customer, phone or transaction ID" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={status} className="input">
            <option value="">All orders</option>
            {Object.entries(GROUPS).map(([k, g]) => <option key={k} value={k}>{g.label}</option>)}
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <button type="submit" className="btn btn-dark">Filter</button>
      </form>

      <div className="card">
        {orders.length === 0 ? (
          <p className="p-6 text-center text-sm text-neutral-600">No orders match.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Order</th><th>Customer</th><th>Area</th><th>Placed</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-neutral-50">
                    <td><Link href={`/admin/orders/${o.id}`} className="font-mono font-bold text-brand-600 hover:underline">{o.orderNumber}</Link></td>
                    <td>{o.customerName}<br /><span className="text-xs text-neutral-500">{o.momoPhone}</span></td>
                    <td>{o.district}</td>
                    <td className="whitespace-nowrap text-neutral-600">{formatDateTime(o.createdAt)}</td>
                    <td>{o._count.items}</td>
                    <td className="font-semibold whitespace-nowrap">{formatUGX(o.total)}</td>
                    <td><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="text-sm text-neutral-600">{total} order{total === 1 ? "" : "s"}</p>
      <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} hrefFor={hrefFor} />
    </div>
  );
}

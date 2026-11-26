import { ArrowLeft, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge, WhatsAppButton } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, formatUGX, PAID_STATUSES, telLink } from "@/lib/format";

export const metadata: Metadata = { title: "Customer" };

export default async function AdminCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = await db.user.findUnique({
    where: { id },
    select: {
      id: true, name: true, email: true, phone: true, role: true, createdAt: true,
      addresses: { include: { zone: true }, orderBy: { isDefault: "desc" } },
      orders: { orderBy: { createdAt: "desc" }, include: { _count: { select: { items: true } } } },
    },
  });
  if (!customer) notFound();
  const paid = customer.orders.filter((o) => PAID_STATUSES.includes(o.status));
  const totalPaid = paid.reduce((n, o) => n + o.total, 0);

  return (
    <div className="space-y-4">
      <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-600 hover:text-ink">
        <ArrowLeft className="size-4" /> All customers
      </Link>
      <div className="card p-4 sm:p-5">
        <h1 className="text-2xl font-bold">{customer.name}</h1>
        <p className="mt-1 text-sm text-neutral-700">{customer.email} · <span className="font-mono">{customer.phone}</span></p>
        <p className="text-sm text-neutral-600">Customer since {formatDate(customer.createdAt)} · {customer.orders.length} order(s) · {formatUGX(totalPaid)} paid</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <WhatsAppButton phone={customer.phone} text={`Hello ${customer.name}, this is Kamanzi Trade.`} />
          <a href={telLink(customer.phone)} className="btn btn-outline btn-sm"><Phone className="size-4" /> Call</a>
        </div>
      </div>

      {customer.addresses.length > 0 && (
        <section className="card p-4 sm:p-5">
          <h2 className="font-bold">Saved addresses</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {customer.addresses.map((a) => (
              <li key={a.id}>
                <strong>{a.label}:</strong> {a.details}, {a.town}{a.zone ? `, ${a.zone.name}` : ""} — {a.fullName}, {a.phone}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="border-b border-neutral-200 px-4 py-3 font-bold">Order history</h2>
        {customer.orders.length === 0 ? (
          <p className="p-4 text-sm text-neutral-600">This customer has not placed any orders yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Order</th><th>Placed</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {customer.orders.map((o) => (
                  <tr key={o.id} className="hover:bg-neutral-50">
                    <td><Link href={`/admin/orders/${o.id}`} className="font-mono font-bold text-brand-600 hover:underline">{o.orderNumber}</Link></td>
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
      </section>
    </div>
  );
}

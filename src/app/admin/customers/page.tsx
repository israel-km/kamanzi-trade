import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDate, formatUGX, PAID_STATUSES } from "@/lib/format";

export const metadata: Metadata = { title: "Customers" };

const PAGE_SIZE = 25;

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const where: Prisma.UserWhereInput = {
    role: "CUSTOMER",
    ...(q
      ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\s/g, "") } }] }
      : {}),
  };
  const [customers, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      select: { id: true, name: true, email: true, phone: true, createdAt: true, _count: { select: { orders: true } } },
    }),
    db.user.count({ where }),
  ]);
  const spent = await db.order.groupBy({
    by: ["userId"],
    where: { userId: { in: customers.map((c) => c.id) }, status: { in: PAID_STATUSES } },
    _sum: { total: true },
  });
  const spentBy = new Map(spent.map((s) => [s.userId, s._sum.total ?? 0]));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Customers</h1>
      <form className="card flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-48 flex-1">
          <label className="label" htmlFor="q">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name, email or phone" className="input" />
        </div>
        <button type="submit" className="btn btn-dark">Search</button>
      </form>
      <div className="card">
        {customers.length === 0 ? (
          <p className="p-6 text-center text-sm text-neutral-600">No customers found.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Joined</th><th>Orders</th><th>Total paid</th></tr></thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-neutral-50">
                    <td><Link href={`/admin/customers/${c.id}`} className="font-semibold text-brand-600 hover:underline">{c.name}</Link></td>
                    <td className="font-mono">{c.phone}</td>
                    <td>{c.email}</td>
                    <td className="whitespace-nowrap text-neutral-600">{formatDate(c.createdAt)}</td>
                    <td>{c._count.orders}</td>
                    <td className="font-semibold whitespace-nowrap">{formatUGX(spentBy.get(c.id) ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="text-sm text-neutral-600">{total} customer{total === 1 ? "" : "s"}</p>
      <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} hrefFor={(p) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`} />
    </div>
  );
}

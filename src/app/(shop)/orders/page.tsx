import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, StatusBadge } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatUGX, imageUrl } from "@/lib/format";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const user = await requireUser("/orders");
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: true },
    take: 100,
  });
  const isActive = (s: string) => s !== "DELIVERED" && s !== "CANCELLED";
  const groups = [
    { title: "Current orders", list: orders.filter((o) => isActive(o.status)) },
    { title: "Previous orders", list: orders.filter((o) => !isActive(o.status)) },
  ];

  if (orders.length === 0) {
    return (
      <EmptyState title="You have not placed any orders yet">
        <Link href="/products" className="btn btn-primary">Start shopping</Link>
      </EmptyState>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="section-title mb-3">My orders</h1>
      {groups.map((g) => g.list.length > 0 && (
        <section key={g.title} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-600 uppercase">{g.title}</h2>
          <ul className="space-y-3">
            {g.list.map((o) => (
              <li key={o.id}>
                <Link href={`/orders/${o.orderNumber}`} className="card flex items-center gap-3 p-3 transition hover:shadow-md sm:p-4">
                  <div className="flex -space-x-3">
                    {o.items.slice(0, 3).map((i) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={i.id} src={imageUrl(i.imageKey)} alt="" className="size-12 rounded-lg border-2 border-white bg-neutral-100 object-cover" />
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-sm font-bold">{o.orderNumber}</p>
                    <p className="text-xs text-neutral-600">
                      {formatDate(o.createdAt)} · {o.items.reduce((n, i) => n + i.quantity, 0)} item(s) · {formatUGX(o.total)}
                    </p>
                    <div className="mt-1.5"><StatusBadge status={o.status} /></div>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-neutral-400" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

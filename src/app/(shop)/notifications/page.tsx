import { Bell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { markNotificationsReadAction } from "@/actions/orders";
import { SubmitButton } from "@/components/forms";
import { EmptyState } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const notifications = await db.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { order: { select: { orderNumber: true } } },
  });
  const unread = notifications.filter((n) => !n.readAt).length;

  if (notifications.length === 0) {
    return <EmptyState title="No notifications yet"><p className="text-sm text-neutral-600">Updates about your orders and deliveries will appear here.</p></EmptyState>;
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h1 className="section-title">Notifications</h1>
        {unread > 0 && (
          <form action={markNotificationsReadAction}>
            <SubmitButton className="btn btn-outline btn-sm">Mark all as read ({unread})</SubmitButton>
          </form>
        )}
      </div>
      <ul className="card divide-y divide-neutral-100">
        {notifications.map((n) => {
          const body = (
            <div className="flex gap-3 p-3 sm:p-4">
              <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${n.readAt ? "bg-neutral-100 text-neutral-400" : "bg-brand-100 text-brand-600"}`}>
                <Bell className="size-4" />
              </span>
              <div className="min-w-0">
                <p className={`text-sm ${n.readAt ? "font-medium" : "font-bold"}`}>{n.title}</p>
                <p className="mt-0.5 text-sm text-neutral-700">{n.body}</p>
                <p className="mt-1 text-xs text-neutral-500">{formatDateTime(n.createdAt)}</p>
              </div>
            </div>
          );
          return (
            <li key={n.id} className={n.readAt ? "" : "bg-brand-50/50"}>
              {n.order ? <Link href={`/orders/${n.order.orderNumber}`} className="block hover:bg-neutral-50">{body}</Link> : body}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

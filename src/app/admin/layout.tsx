import { LayoutDashboard, LogOut, Package, Settings, ShoppingBag, Store, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/actions/auth";
import { Logo } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Kamanzi Trade Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Guards every page under /admin. Each admin server action also checks the role itself.
  const admin = await requireAdmin();
  const toVerify = await db.order.count({ where: { status: "PAYMENT_VERIFICATION_PENDING" } });

  const links = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/orders", label: "Orders", icon: ShoppingBag, badge: toVerify },
    { href: "/admin/products", label: "Products", icon: Package },
    { href: "/admin/customers", label: "Customers", icon: Users },
    { href: "/admin/settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="bg-ink text-white lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0">
        <div className="flex items-center justify-between px-4 py-3 lg:block lg:py-5">
          <Link href="/admin"><Logo /></Link>
          <p className="text-xs text-neutral-400 lg:mt-2">Admin · {admin.name.split(" ")[0]}</p>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-2 pb-2 lg:flex-col lg:px-3">
          {links.map(({ href, label, icon: Icon, badge }) => (
            <Link key={href} href={href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-neutral-200 hover:bg-white/10 hover:text-white">
              <Icon className="size-4" aria-hidden /> {label}
              {badge ? <span className="rounded-full bg-brand-500 px-1.5 text-xs font-bold text-white">{badge}</span> : null}
            </Link>
          ))}
          <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-neutral-200 hover:bg-white/10 lg:mt-4">
            <Store className="size-4" aria-hidden /> View shop
          </Link>
          <form action={logoutAction} className="shrink-0">
            <button type="submit" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-neutral-200 hover:bg-white/10">
              <LogOut className="size-4" aria-hidden /> Log out
            </button>
          </form>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-3 sm:p-6">{children}</main>
    </div>
  );
}

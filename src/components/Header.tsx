import { Bell, ChevronDown, LayoutDashboard, LogOut, Package, Search, ShoppingCart, User } from "lucide-react";
import Link from "next/link";
import { logoutAction } from "@/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { TAGLINE } from "@/lib/format";
import { Logo } from "./ui";

function SearchForm({ className = "" }: { className?: string }) {
  return (
    <form action="/products" role="search" className={`flex ${className}`}>
      <label className="sr-only" htmlFor="q">Search products</label>
      <input
        id="q"
        name="q"
        type="search"
        placeholder="Search products, categories, keywords…"
        className="min-w-0 flex-1 rounded-l-lg border-0 bg-white px-3 py-2.5 text-base text-ink placeholder:text-neutral-500 focus:ring-2 focus:ring-brand-400 focus:outline-none sm:text-sm"
      />
      <button type="submit" className="flex cursor-pointer items-center gap-1.5 rounded-r-lg bg-brand-500 px-4 text-sm font-semibold text-white hover:bg-brand-600">
        <Search className="size-4" aria-hidden />
        <span className="hidden sm:inline">Search</span>
      </button>
    </form>
  );
}

function Badge({ count }: { count: number }) {
  if (count < 1) return null;
  return (
    <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export async function Header() {
  const user = await getCurrentUser();
  const [cart, unread, categories] = await Promise.all([
    getCart(),
    user ? db.notification.count({ where: { userId: user.id, readAt: null } }) : 0,
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const firstName = user?.name.split(" ")[0];

  return (
    <header className="sticky top-0 z-40 bg-ink text-white shadow-md">
      <div className="bg-brand-500 py-1 text-center text-xs font-medium text-white">
        {TAGLINE} &nbsp;•&nbsp; Pay with MTN Mobile Money or Airtel Money
      </div>
      <div className="container-page flex items-center gap-3 py-3">
        <Link href="/" aria-label="Kamanzi Trade home" className="shrink-0">
          <Logo />
        </Link>
        <SearchForm className="mx-2 hidden flex-1 md:flex" />
        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          {user ? (
            <details className="group relative">
              <summary className="flex list-none items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium hover:bg-white/10">
                <User className="size-5" aria-hidden />
                <span className="hidden max-w-24 truncate sm:inline">Hi, {firstName}</span>
                <ChevronDown className="size-4 transition group-open:rotate-180" aria-hidden />
              </summary>
              <div className="absolute right-0 z-50 mt-2 w-56 animate-fade-up overflow-hidden rounded-xl border border-neutral-200 bg-white py-1 text-ink shadow-xl">
                {user.role === "ADMIN" && (
                  <Link href="/admin" className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-brand-600 hover:bg-neutral-100">
                    <LayoutDashboard className="size-4" /> Admin dashboard
                  </Link>
                )}
                <Link href="/account" className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-neutral-100">
                  <User className="size-4" /> My account
                </Link>
                <Link href="/orders" className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-neutral-100">
                  <Package className="size-4" /> My orders
                </Link>
                <form action={logoutAction}>
                  <button type="submit" className="flex w-full cursor-pointer items-center gap-2 border-t border-neutral-100 px-4 py-2.5 text-left text-sm hover:bg-neutral-100">
                    <LogOut className="size-4" /> Log out
                  </button>
                </form>
              </div>
            </details>
          ) : (
            <Link href="/login" className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium hover:bg-white/10">
              <User className="size-5" aria-hidden />
              <span>Log in</span>
            </Link>
          )}
          {user && (
            <Link href="/notifications" aria-label={`Notifications, ${unread} unread`} className="relative rounded-lg p-2 hover:bg-white/10">
              <Bell className="size-5" aria-hidden />
              <Badge count={unread} />
            </Link>
          )}
          <Link href="/cart" aria-label={`Cart, ${cart.count} items`} className="relative flex items-center gap-1.5 rounded-lg p-2 text-sm font-medium hover:bg-white/10">
            <span className="relative">
              <ShoppingCart className="size-5" aria-hidden />
              <Badge count={cart.count} />
            </span>
            <span className="hidden sm:inline">Cart</span>
          </Link>
        </nav>
      </div>
      <div className="container-page pb-3 md:hidden">
        <SearchForm />
      </div>
      <div className="border-t border-white/10 bg-neutral-900">
        <div className="container-page no-scrollbar flex gap-1 overflow-x-auto py-1.5 text-sm">
          <Link href="/products" className="shrink-0 rounded-md px-2.5 py-1.5 font-semibold text-brand-400 hover:bg-white/10">All products</Link>
          {categories.map((c) => (
            <Link key={c.id} href={`/products?category=${c.slug}`} className="shrink-0 rounded-md px-2.5 py-1.5 text-neutral-200 hover:bg-white/10 hover:text-white">
              {c.name}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}

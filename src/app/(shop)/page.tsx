import { ArrowRight, BadgeCheck, MessageCircle, Smartphone, Truck } from "lucide-react";
import Link from "next/link";
import { ProductGrid } from "@/components/ui";
import { listProducts, type CardProduct } from "@/lib/catalog";
import { db } from "@/lib/db";
import { imageUrl, TAGLINE } from "@/lib/format";

function Section({ title, href, products }: { title: string; href: string; products: CardProduct[] }) {
  if (products.length === 0) return null;
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title flex items-center gap-2">
          <span className="h-5 w-1.5 rounded-full bg-brand-500" aria-hidden />
          {title}
        </h2>
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">
          See all <ArrowRight className="size-4" />
        </Link>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}

export default async function HomePage() {
  const available = { isAvailable: true, stock: { gt: 0 } };
  const [categories, featured, offers, arrivals, bestSellers] = await Promise.all([
    db.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        products: {
          where: { isArchived: false },
          orderBy: { soldCount: "desc" },
          take: 1,
          select: { images: { orderBy: { sortOrder: "asc" }, take: 1, select: { key: true } } },
        },
      },
    }),
    listProducts({ where: { isFeatured: true, ...available }, orderBy: { soldCount: "desc" }, take: 10 }),
    listProducts({ where: { compareAtPrice: { not: null }, ...available }, orderBy: { updatedAt: "desc" }, take: 10 }),
    listProducts({ where: available, orderBy: { createdAt: "desc" }, take: 10 }),
    listProducts({ where: available, orderBy: { soldCount: "desc" }, take: 10 }),
  ]);
  const heroImages = featured.slice(0, 3);

  return (
    <>
      {/* Hero banner */}
      <section className="relative overflow-hidden rounded-2xl bg-ink text-white">
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-brand-500/40 blur-3xl" aria-hidden />
        <div className="absolute -bottom-32 left-1/3 size-80 rounded-full bg-brand-600/25 blur-3xl" aria-hidden />
        <div className="relative grid items-center gap-6 p-6 sm:p-10 lg:grid-cols-2">
          <div className="animate-fade-up">
            <p className="inline-block rounded-full bg-brand-500 px-3 py-1 text-xs font-bold tracking-wide uppercase">Welcome to Kamanzi Trade</p>
            <h1 className="mt-4 text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
              Your Marketplace, <span className="text-brand-400">Your Convenience.</span>
            </h1>
            <p className="mt-3 max-w-md text-neutral-300">
              Fashion, electronics, beauty and home essentials — pay easily with Mobile Money and we deliver to your door anywhere in Uganda.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/products" className="btn btn-primary px-6">Shop now <ArrowRight className="size-4" /></Link>
              <Link href="/products?offers=1" className="btn border border-white/30 text-white hover:bg-white/10">Special offers</Link>
            </div>
          </div>
          <div className="hidden grid-cols-3 gap-3 lg:grid">
            {heroImages.map((p, i) => (
              <Link
                key={p.id}
                href={`/products/${p.slug}`}
                className={`overflow-hidden rounded-2xl border border-white/10 shadow-2xl transition hover:scale-[1.03] ${i === 1 ? "translate-y-6" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(p.images[0]?.key)} alt={p.name} className="aspect-[3/4] size-full object-cover" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Promises */}
      <section className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { icon: Smartphone, title: "Mobile Money", text: "Pay with MTN or Airtel" },
          { icon: Truck, title: "Countrywide delivery", text: "To your home or office" },
          { icon: BadgeCheck, title: "Order tracking", text: "Follow every step" },
          { icon: MessageCircle, title: "WhatsApp support", text: "We are here to help" },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="card flex items-center gap-3 p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{title}</p>
              <p className="truncate text-xs text-neutral-500">{text}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Categories */}
      <section className="mt-8">
        <h2 className="section-title mb-3 flex items-center gap-2">
          <span className="h-5 w-1.5 rounded-full bg-brand-500" aria-hidden />
          Shop by category
        </h2>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 md:grid-cols-5 lg:grid-cols-9">
          {categories.map((c) => (
            <Link key={c.id} href={`/products?category=${c.slug}`} className="group card overflow-hidden text-center transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="aspect-square overflow-hidden bg-neutral-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl(c.products[0]?.images[0]?.key)}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover transition duration-300 group-hover:scale-110"
                />
              </div>
              <p className="px-1 py-2 text-xs leading-tight font-semibold group-hover:text-brand-600">{c.name}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Promo banners */}
      <section className="mt-8 grid gap-3 sm:grid-cols-2">
        <Link href="/products?offers=1" className="group relative overflow-hidden rounded-2xl bg-brand-500 p-6 text-white transition hover:shadow-lg">
          <p className="text-xs font-bold tracking-widest uppercase opacity-90">Special offers</p>
          <p className="mt-1 text-2xl font-extrabold">Save on top picks</p>
          <p className="mt-1 text-sm opacity-90">Discounted prices while stock lasts.</p>
          <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-600">
            View deals <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </span>
        </Link>
        <Link href="/products?sort=newest" className="group relative overflow-hidden rounded-2xl bg-ink p-6 text-white transition hover:shadow-lg">
          <p className="text-xs font-bold tracking-widest text-brand-400 uppercase">Just landed</p>
          <p className="mt-1 text-2xl font-extrabold">New arrivals</p>
          <p className="mt-1 text-sm text-neutral-300">{TAGLINE}</p>
          <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-brand-500 px-4 py-2 text-sm font-bold">
            Discover <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </span>
        </Link>
      </section>

      <Section title="Featured products" href="/products?featured=1" products={featured} />
      <Section title="Special offers" href="/products?offers=1" products={offers} />
      <Section title="New arrivals" href="/products?sort=newest" products={arrivals} />
      <Section title="Best sellers" href="/products?sort=popular" products={bestSellers} />
    </>
  );
}

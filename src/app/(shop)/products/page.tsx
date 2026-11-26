import type { Prisma } from "@prisma/client";
import { SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, Pagination, ProductGrid } from "@/components/ui";
import { listProducts } from "@/lib/catalog";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Shop all products" };

const PAGE_SIZE = 20;

const SORTS = {
  newest: { label: "Newest first", orderBy: { createdAt: "desc" } },
  popular: { label: "Best selling", orderBy: { soldCount: "desc" } },
  price_asc: { label: "Price: low to high", orderBy: { price: "asc" } },
  price_desc: { label: "Price: high to low", orderBy: { price: "desc" } },
} satisfies Record<string, { label: string; orderBy: Prisma.ProductOrderByWithRelationInput }>;

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
const amount = (v: string) => {
  const n = Number(v.replace(/[,\s]/g, ""));
  return v && Number.isFinite(n) && n >= 0 && n <= 2_000_000_000 ? Math.floor(n) : undefined;
};

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const q = one(sp.q).slice(0, 80);
  const categorySlug = one(sp.category);
  const size = one(sp.size);
  const color = one(sp.color);
  const min = amount(one(sp.min));
  const max = amount(one(sp.max));
  const onlyInStock = one(sp.stock) === "1";
  const featured = one(sp.featured) === "1";
  const offers = one(sp.offers) === "1";
  const sortKey = (one(sp.sort) in SORTS ? one(sp.sort) : "newest") as keyof typeof SORTS;
  const page = Math.max(1, Math.floor(Number(one(sp.page))) || 1);

  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" } });
  const category = categories.find((c) => c.slug === categorySlug);

  // Base filter (search + category) also decides which sizes/colours are offered as filters.
  const base: Prisma.ProductWhereInput = {
    isArchived: false,
    ...(category ? { categoryId: category.id } : {}),
    ...(q
      ? {
          AND: q.split(/\s+/).slice(0, 6).map((word) => ({
            OR: [
              { name: { contains: word, mode: "insensitive" as const } },
              { description: { contains: word, mode: "insensitive" as const } },
              { category: { name: { contains: word, mode: "insensitive" as const } } },
            ],
          })),
        }
      : {}),
  };
  const where: Prisma.ProductWhereInput = {
    ...base,
    ...(min !== undefined || max !== undefined ? { price: { gte: min, lte: max } } : {}),
    ...(size ? { sizes: { has: size } } : {}),
    ...(color ? { colors: { has: color } } : {}),
    ...(onlyInStock ? { isAvailable: true, stock: { gt: 0 } } : {}),
    ...(featured ? { isFeatured: true } : {}),
    ...(offers ? { compareAtPrice: { not: null } } : {}),
  };

  const [products, total, optionRows] = await Promise.all([
    listProducts({ where, orderBy: [SORTS[sortKey].orderBy, { id: "asc" }], take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    db.product.count({ where }),
    db.product.findMany({ where: base, select: { sizes: true, colors: true }, take: 500 }),
  ]);
  const sizes = [...new Set(optionRows.flatMap((p) => p.sizes))];
  const colors = [...new Set(optionRows.flatMap((p) => p.colors))].sort();
  const pages = Math.ceil(total / PAGE_SIZE);

  const current: Record<string, string> = {};
  for (const [k, v] of Object.entries({
    q, category: category?.slug ?? "", size, color,
    min: min?.toString() ?? "", max: max?.toString() ?? "",
    stock: onlyInStock ? "1" : "", featured: featured ? "1" : "", offers: offers ? "1" : "",
    sort: sortKey === "newest" ? "" : sortKey,
  })) if (v) current[k] = v;
  const hrefFor = (p: number) => `/products?${new URLSearchParams({ ...current, ...(p > 1 ? { page: String(p) } : {}) })}`;
  const filterCount = Object.keys(current).filter((k) => k !== "q" && k !== "sort").length;

  const heading = q ? `Results for “${q}”` : category?.name ?? (offers ? "Special offers" : featured ? "Featured products" : "All products");

  const filters = (
    <form action="/products" className="space-y-4">
      {q && <input type="hidden" name="q" value={q} />}
      {featured && <input type="hidden" name="featured" value="1" />}
      <div>
        <label className="label" htmlFor="f-category">Category</label>
        <select id="f-category" name="category" defaultValue={category?.slug ?? ""} className="input">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <span className="label">Price (UGX)</span>
        <div className="flex items-center gap-2">
          <input name="min" inputMode="numeric" placeholder="Min" defaultValue={min ?? ""} className="input" aria-label="Minimum price" />
          <span className="text-neutral-400">–</span>
          <input name="max" inputMode="numeric" placeholder="Max" defaultValue={max ?? ""} className="input" aria-label="Maximum price" />
        </div>
      </div>
      {sizes.length > 0 && (
        <div>
          <label className="label" htmlFor="f-size">Size</label>
          <select id="f-size" name="size" defaultValue={size} className="input">
            <option value="">Any size</option>
            {sizes.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      )}
      {colors.length > 0 && (
        <div>
          <label className="label" htmlFor="f-color">Colour</label>
          <select id="f-color" name="color" defaultValue={color} className="input">
            <option value="">Any colour</option>
            {colors.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="stock" value="1" defaultChecked={onlyInStock} className="size-4 accent-brand-500" />
        In stock only
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="offers" value="1" defaultChecked={offers} className="size-4 accent-brand-500" />
        Discounted items only
      </label>
      <div>
        <label className="label" htmlFor="f-sort">Sort by</label>
        <select id="f-sort" name="sort" defaultValue={sortKey} className="input">
          {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1">Apply</button>
        <Link href={q ? `/products?q=${encodeURIComponent(q)}` : "/products"} className="btn btn-outline">Clear</Link>
      </div>
    </form>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
      <aside>
        <details className="card p-4 lg:hidden">
          <summary className="flex list-none items-center justify-between text-sm font-semibold">
            <span className="inline-flex items-center gap-2"><SlidersHorizontal className="size-4" /> Filter &amp; sort</span>
            {filterCount > 0 && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-xs text-white">{filterCount}</span>}
          </summary>
          <div className="mt-4">{filters}</div>
        </details>
        <div className="card sticky top-44 hidden p-4 lg:block">
          <p className="mb-3 flex items-center gap-2 font-semibold"><SlidersHorizontal className="size-4" /> Filters</p>
          {filters}
        </div>
      </aside>
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="section-title">{heading}</h1>
          <p className="text-sm text-neutral-600">{total} {total === 1 ? "product" : "products"}</p>
        </div>
        {products.length === 0 ? (
          <EmptyState title="No products found">
            <p className="text-sm text-neutral-600">Try a different search word or remove some filters.</p>
            <Link href="/products" className="btn btn-primary">View all products</Link>
          </EmptyState>
        ) : (
          <>
            <ProductGrid products={products} />
            <Pagination page={page} pages={pages} hrefFor={hrefFor} />
          </>
        )}
      </section>
    </div>
  );
}

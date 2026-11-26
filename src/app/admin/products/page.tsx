import type { Prisma } from "@prisma/client";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/ui";
import { db } from "@/lib/db";
import { formatUGX, imageUrl } from "@/lib/format";

export const metadata: Metadata = { title: "Products" };

const PAGE_SIZE = 25;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; stock?: string; page?: string; deleted?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const where: Prisma.ProductWhereInput = {
    isArchived: false,
    ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    ...(sp.category ? { categoryId: sp.category } : {}),
    ...(sp.stock === "out" ? { OR: [{ stock: 0 }, { isAvailable: false }] } : {}),
    ...(sp.stock === "low" ? { stock: { gt: 0, lte: 5 } } : {}),
  };
  const [products, total, categories] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { category: true, images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    }),
    db.product.count({ where }),
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const hrefFor = (p: number) =>
    `/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.category ? { category: sp.category } : {}), ...(sp.stock ? { stock: sp.stock } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Products</h1>
        <Link href="/admin/products/new" className="btn btn-primary"><Plus className="size-4" /> Add product</Link>
      </div>
      {sp.deleted === "1" && <p className="notice-success">Product deleted.</p>}

      <form className="card flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-44 flex-1">
          <label className="label" htmlFor="q">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Product name" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="category">Category</label>
          <select id="category" name="category" defaultValue={sp.category ?? ""} className="input">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="stock">Stock</label>
          <select id="stock" name="stock" defaultValue={sp.stock ?? ""} className="input">
            <option value="">Any</option>
            <option value="low">Low stock (5 or fewer)</option>
            <option value="out">Out of stock</option>
          </select>
        </div>
        <button type="submit" className="btn btn-dark">Filter</button>
      </form>

      <div className="card">
        {products.length === 0 ? (
          <p className="p-6 text-center text-sm text-neutral-600">No products match.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Sold</th><th>Status</th></tr></thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-neutral-50">
                    <td>
                      <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 font-medium hover:text-brand-600">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={imageUrl(p.images[0]?.key)} alt="" className="size-11 shrink-0 rounded-lg bg-neutral-100 object-cover" />
                        <span className="line-clamp-2 max-w-64">{p.name}</span>
                      </Link>
                    </td>
                    <td>{p.category.name}</td>
                    <td className="whitespace-nowrap">
                      <span className="font-semibold">{formatUGX(p.price)}</span>
                      {p.compareAtPrice && <><br /><span className="text-xs text-neutral-500 line-through">{formatUGX(p.compareAtPrice)}</span></>}
                    </td>
                    <td className={p.stock === 0 ? "font-bold text-red-700" : p.stock <= 5 ? "font-bold text-amber-700" : ""}>{p.stock}</td>
                    <td>{p.soldCount}</td>
                    <td>
                      {!p.isAvailable || p.stock === 0 ? (
                        <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-semibold text-neutral-700">Out of stock</span>
                      ) : (
                        <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-900">Available</span>
                      )}
                      {p.isFeatured && <span className="ml-1 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">Featured</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="text-sm text-neutral-600">{total} product{total === 1 ? "" : "s"}</p>
      <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} hrefFor={hrefFor} />
    </div>
  );
}

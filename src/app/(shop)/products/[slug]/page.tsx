import { CheckCircle2, ChevronRight, Smartphone, Truck, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BuyBox, Gallery } from "@/components/product";
import { ProductGrid } from "@/components/ui";
import { inStock, listProducts } from "@/lib/catalog";
import { db } from "@/lib/db";
import { discountPercent, formatUGX, imageUrl } from "@/lib/format";

const getProduct = cache((slug: string) =>
  db.product.findFirst({
    where: { slug, isArchived: false },
    include: { category: true, images: { orderBy: { sortOrder: "asc" } } },
  }),
);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: "Product not found" };
  return { title: product.name, description: product.description.slice(0, 160) };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();

  const related = await listProducts({
    where: { categoryId: product.categoryId, id: { not: product.id } },
    orderBy: { soldCount: "desc" },
    take: 5,
  });
  const off = discountPercent(product.price, product.compareAtPrice);
  const available = inStock(product);

  return (
    <>
      <nav className="mb-3 flex flex-wrap items-center gap-1 text-xs text-neutral-600" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand-600">Home</Link>
        <ChevronRight className="size-3" />
        <Link href={`/products?category=${product.category.slug}`} className="hover:text-brand-600">{product.category.name}</Link>
        <ChevronRight className="size-3" />
        <span className="line-clamp-1 text-neutral-900">{product.name}</span>
      </nav>

      <div className="card grid gap-6 p-4 sm:p-6 md:grid-cols-2">
        <Gallery images={product.images.map((i) => imageUrl(i.key))} alt={product.name} />

        <div>
          <h1 className="text-xl leading-snug font-bold sm:text-2xl">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-1">
            <p className="text-3xl font-extrabold text-ink">{formatUGX(product.price)}</p>
            {off > 0 && (
              <>
                <p className="pb-1 text-base text-neutral-500 line-through">{formatUGX(product.compareAtPrice!)}</p>
                <span className="mb-1 rounded-md bg-brand-100 px-2 py-0.5 text-sm font-bold text-brand-700">-{off}%</span>
              </>
            )}
          </div>

          <p className={`mt-3 inline-flex items-center gap-1.5 text-sm font-semibold ${available ? "text-green-700" : "text-red-700"}`}>
            {available ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
            {!available ? "Out of stock" : product.stock <= 5 ? `Only ${product.stock} left in stock` : "In stock"}
          </p>

          <div className="mt-5 border-t border-neutral-200 pt-5">
            {available ? (
              <BuyBox productId={product.id} sizes={product.sizes} colors={product.colors} stock={product.stock} />
            ) : (
              <p className="notice-warn">This product is currently out of stock. Please check back soon or browse similar items below.</p>
            )}
          </div>

          <ul className="mt-5 space-y-2 rounded-lg bg-neutral-50 p-3 text-sm text-neutral-700">
            <li className="flex items-center gap-2"><Smartphone className="size-4 text-brand-600" /> Pay with MTN Mobile Money or Airtel Money</li>
            <li className="flex items-center gap-2"><Truck className="size-4 text-brand-600" /> Delivery across Uganda — charge shown at checkout</li>
          </ul>
        </div>
      </div>

      <section className="card mt-4 p-4 sm:p-6">
        <h2 className="section-title">Product details</h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed whitespace-pre-line text-neutral-800">{product.description}</p>
        <dl className="mt-4 grid max-w-xl grid-cols-[120px_1fr] gap-y-1.5 text-sm">
          <dt className="text-neutral-500">Category</dt>
          <dd>{product.category.name}</dd>
          {product.sizes.length > 0 && (<><dt className="text-neutral-500">Sizes</dt><dd>{product.sizes.join(", ")}</dd></>)}
          {product.colors.length > 0 && (<><dt className="text-neutral-500">Colours</dt><dd>{product.colors.join(", ")}</dd></>)}
        </dl>
      </section>

      {related.length > 0 && (
        <section className="mt-8">
          <h2 className="section-title mb-3">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </>
  );
}

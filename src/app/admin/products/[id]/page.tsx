import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteProductAction, deleteProductImageAction } from "@/actions/admin";
import { SubmitButton } from "@/components/forms";
import { ProductForm } from "@/components/ProductForm";
import { db } from "@/lib/db";
import { imageUrl } from "@/lib/format";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const [product, categories] = await Promise.all([
    db.product.findFirst({
      where: { id, isArchived: false },
      include: { images: { orderBy: { sortOrder: "asc" } }, _count: { select: { orderItems: true } } },
    }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!product) notFound();

  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/admin/products" className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-600 hover:text-ink">
        <ArrowLeft className="size-4" /> All products
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Edit product</h1>
        <Link href={`/products/${product.slug}`} target="_blank" className="btn btn-outline btn-sm"><ExternalLink className="size-4" /> View in shop</Link>
      </div>
      {(await searchParams).created === "1" && <p className="notice-success">Product added. It is now visible in the shop.</p>}

      <section className="card p-4 sm:p-5">
        <h2 className="font-bold">Images</h2>
        {product.images.length === 0 ? (
          <p className="notice-warn mt-3">This product has no images yet. Add at least one below.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-3">
            {product.images.map((image, i) => (
              <li key={image.id} className="w-28">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(image.key)} alt="" className="aspect-square w-full rounded-lg border border-neutral-200 object-cover" />
                <p className="mt-1 text-center text-xs text-neutral-500">{i === 0 ? "Main image" : `Image ${i + 1}`}</p>
                <form action={deleteProductImageAction} className="mt-1">
                  <input type="hidden" name="imageId" value={image.id} />
                  <SubmitButton className="btn btn-danger btn-sm w-full" confirm="Tap again">Remove</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4 sm:p-5">
        {/* key: remount after images change so the file input is cleared */}
        <ProductForm key={product.images.length} product={product} categories={categories} />
      </section>

      <section className="card border-red-200 p-4 sm:p-5">
        <h2 className="font-bold text-red-800">Delete product</h2>
        <p className="mt-1 text-sm text-neutral-700">
          {product._count.orderItems > 0
            ? "This product appears on past orders. It will be removed from the shop, but stays visible on those orders."
            : "This permanently removes the product and its images."}
        </p>
        <form action={deleteProductAction} className="mt-3">
          <input type="hidden" name="productId" value={product.id} />
          <SubmitButton className="btn btn-danger" confirm="Tap again to delete this product">Delete product</SubmitButton>
        </form>
      </section>
    </div>
  );
}

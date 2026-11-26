import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/ProductForm";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/admin/products" className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-600 hover:text-ink">
        <ArrowLeft className="size-4" /> All products
      </Link>
      <h1 className="text-2xl font-bold">Add product</h1>
      <div className="card p-4 sm:p-5">
        <ProductForm categories={categories} />
      </div>
    </div>
  );
}

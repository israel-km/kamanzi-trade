import { MessageCircle, ShoppingBag, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { addToCartAction } from "@/actions/cart";
import { inStock, type CardProduct } from "@/lib/catalog";
import {
  discountPercent,
  formatUGX,
  imageUrl,
  STATUS_LABELS,
  STATUS_STYLES,
  whatsappLink,
  type OrderStatusValue,
} from "@/lib/format";
import { ActionForm, SubmitButton } from "./forms";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className}`}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-brand-500 text-white">
        <ShoppingBag className="size-5" aria-hidden />
      </span>
      <span className="text-xl leading-none">
        Kamanzi<span className="text-brand-500">Trade</span>
      </span>
    </span>
  );
}

export function StatusBadge({ status }: { status: OrderStatusValue }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function ProductCard({ product }: { product: CardProduct }) {
  const off = discountPercent(product.price, product.compareAtPrice);
  const available = inStock(product);
  const hasOptions = product.sizes.length > 0 || product.colors.length > 0;
  const href = `/products/${product.slug}`;

  return (
    <article className="group card flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link href={href} className="relative block aspect-square overflow-hidden bg-neutral-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl(product.images[0]?.key)}
          alt={product.name}
          loading="lazy"
          className={`size-full object-cover transition duration-300 group-hover:scale-105 ${available ? "" : "opacity-50 grayscale"}`}
        />
        {off > 0 && available && (
          <span className="absolute top-2 left-2 rounded-md bg-brand-500 px-1.5 py-0.5 text-xs font-bold text-white">-{off}%</span>
        )}
        {!available && (
          <span className="absolute top-2 left-2 rounded-md bg-ink px-2 py-0.5 text-xs font-semibold text-white">Out of stock</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <Link href={href} className="line-clamp-2 min-h-10 text-sm leading-5 font-medium hover:text-brand-600">
          {product.name}
        </Link>
        <div className="mt-1.5">
          <p className="text-base font-bold">{formatUGX(product.price)}</p>
          <p className="h-4 text-xs text-neutral-500 line-through">{off > 0 ? formatUGX(product.compareAtPrice!) : ""}</p>
        </div>
        <div className="mt-2">
          {!available ? (
            <Link href={href} className="btn btn-outline btn-sm w-full">View details</Link>
          ) : hasOptions ? (
            <Link href={href} className="btn btn-primary btn-sm w-full">Choose options</Link>
          ) : (
            <ActionForm action={addToCartAction} toast>
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="quantity" value="1" />
              <SubmitButton className="btn btn-primary btn-sm w-full">
                <ShoppingCart className="size-3.5" aria-hidden /> Add to Cart
              </SubmitButton>
            </ActionForm>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: CardProduct[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

export function WhatsAppButton({
  phone,
  text,
  children = "Chat on WhatsApp",
  className = "btn btn-sm bg-[#25D366] text-white hover:brightness-95",
}: {
  phone: string;
  text?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <a href={whatsappLink(phone, text)} target="_blank" rel="noopener noreferrer" className={className}>
      <MessageCircle className="size-4" aria-hidden />
      {children}
    </a>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children}
    </div>
  );
}

export function Pagination({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pagination">
      {page > 1 ? <Link className="btn btn-outline btn-sm" href={hrefFor(page - 1)}>Previous</Link> : <span className="btn btn-outline btn-sm opacity-40">Previous</span>}
      <span className="text-sm text-neutral-600">Page {page} of {pages}</span>
      {page < pages ? <Link className="btn btn-outline btn-sm" href={hrefFor(page + 1)}>Next</Link> : <span className="btn btn-outline btn-sm opacity-40">Next</span>}
    </nav>
  );
}

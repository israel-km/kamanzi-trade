"use client";

import { ShoppingCart, Zap } from "lucide-react";
import { useState } from "react";
import { addToCartAction } from "@/actions/cart";
import { ActionForm, QuantityInput, SubmitButton } from "./forms";

export function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const list = images.length ? images : ["/placeholder.svg"];
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={list[active]} src={list[active]} alt={alt} className="size-full animate-fade-up object-cover" />
      </div>
      {list.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {list.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === active}
              className={`size-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition sm:size-20 ${
                i === active ? "border-brand-500" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Options({ name, label, values }: { name: string; label: string; values: string[] }) {
  if (values.length === 0) return null;
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {values.map((v, i) => (
          <label key={v}>
            <input type="radio" name={name} value={v} className="peer sr-only" required defaultChecked={values.length === 1 && i === 0} />
            <span className="chip">{v}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function BuyBox({
  productId,
  sizes,
  colors,
  stock,
}: {
  productId: string;
  sizes: string[];
  colors: string[];
  stock: number;
}) {
  return (
    <ActionForm action={addToCartAction} className="space-y-4">
      <input type="hidden" name="productId" value={productId} />
      <Options name="size" label="Size" values={sizes} />
      <Options name="color" label="Colour" values={colors} />
      <div>
        <span className="label">Quantity</span>
        <QuantityInput max={Math.min(stock, 50)} />
      </div>
      <div className="grid grid-cols-2 gap-3 pt-1">
        <SubmitButton name="intent" value="cart" className="btn btn-dark">
          <ShoppingCart className="size-4" aria-hidden /> Add to Cart
        </SubmitButton>
        <SubmitButton name="intent" value="buy" className="btn btn-primary">
          <Zap className="size-4" aria-hidden /> Buy Now
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

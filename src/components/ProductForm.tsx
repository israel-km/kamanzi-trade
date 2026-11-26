import { saveProductAction } from "@/actions/admin";
import { ActionForm, SubmitButton } from "./forms";

type ProductValues = {
  id: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  categoryId: string;
  sizes: string[];
  colors: string[];
  stock: number;
  isAvailable: boolean;
  isFeatured: boolean;
};

export function ProductForm({ product, categories }: { product?: ProductValues; categories: { id: string; name: string }[] }) {
  const p = product;
  return (
    <ActionForm action={saveProductAction} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <div className="sm:col-span-2">
        <label className="label" htmlFor="name">Product name</label>
        <input id="name" name="name" defaultValue={p?.name} required className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="description">Description</label>
        <textarea id="description" name="description" rows={6} defaultValue={p?.description} required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="price">Selling price (UGX)</label>
        <input id="price" name="price" inputMode="numeric" defaultValue={p?.price} required className="input" placeholder="e.g. 45000" />
      </div>
      <div>
        <label className="label" htmlFor="compareAtPrice">Original price before discount (UGX)</label>
        <input id="compareAtPrice" name="compareAtPrice" inputMode="numeric" defaultValue={p?.compareAtPrice ?? ""} className="input" placeholder="Leave empty if not discounted" />
        <p className="hint">If filled in, the shop shows this price crossed out with the % saved.</p>
      </div>
      <div>
        <label className="label" htmlFor="categoryId">Category</label>
        <select id="categoryId" name="categoryId" defaultValue={p?.categoryId ?? ""} required className="input">
          <option value="" disabled>Choose a category…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="stock">Stock quantity</label>
        <input id="stock" name="stock" inputMode="numeric" defaultValue={p?.stock ?? 0} required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="sizes">Sizes</label>
        <input id="sizes" name="sizes" defaultValue={p?.sizes.join(", ")} className="input" placeholder="S, M, L, XL" />
        <p className="hint">Separate with commas. Leave empty if the product has no sizes.</p>
      </div>
      <div>
        <label className="label" htmlFor="colors">Colours</label>
        <input id="colors" name="colors" defaultValue={p?.colors.join(", ")} className="input" placeholder="Black, White, Red" />
        <p className="hint">Separate with commas. Leave empty if there is only one colour.</p>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="images">{p ? "Add more images" : "Product images"}</label>
        <input id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple className="input p-1.5 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white" />
        <p className="hint">You can select several images at once (JPG, PNG or WebP, up to 8 MB each, at most 8 per product). The first image is the main picture.</p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isAvailable" defaultChecked={p?.isAvailable ?? true} className="size-4 accent-brand-500" />
        Available for sale <span className="text-neutral-500">(untick to mark as out of stock)</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isFeatured" defaultChecked={p?.isFeatured ?? false} className="size-4 accent-brand-500" />
        Show in &quot;Featured products&quot; on the homepage
      </label>
      <div className="sm:col-span-2">
        <SubmitButton className="btn btn-primary">{p ? "Save product" : "Add product"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

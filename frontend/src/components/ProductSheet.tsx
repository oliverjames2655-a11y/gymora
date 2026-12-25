"use client";

import { ImageUp } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { CATEGORY } from "@/lib/format";
import { shrinkPhoto } from "@/lib/photo";
import type { Product } from "@/lib/types";
import { useGym } from "./GymProvider";
import { ProductPhoto, Sheet, Switch, inputClass } from "./ui";

const isService = (category: string) => category === "pt" || category === "diet";

/** Adds a product, or edits one when `product` is given. */
export function ProductSheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { pending, run } = useGym();
  const [form, setForm] = useState({
    name: product?.name ?? "",
    category: product?.category ?? "protein",
    description: product?.description ?? "",
    price: product ? String(product.price) : "",
    unit: product?.unit ?? "",
    stock: product?.stock != null ? String(product.stock) : "",
  });
  const [stockStatus, setStockStatus] = useState(product?.stockStatus ?? "auto");
  const [active, setActive] = useState(product?.active ?? true);
  // undefined = unchanged, null = removed
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [photoError, setPhotoError] = useState("");
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const service = isService(form.category);
  const hasPhoto = image === undefined ? Boolean(product?.imageVersion) : Boolean(image);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      setImage(await shrinkPhoto(file));
      setPhotoError("");
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Could not read that photo.");
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const { stock, ...details } = form;
    // Unchanged stock is left out, so a sale made while this form was open is not undone.
    const stockChanged = !service && (product?.stock == null || stock !== String(product.stock));
    const body = { ...details, ...(stockChanged && { stock }), stockStatus: service && stockStatus === "low" ? "auto" : stockStatus, active, ...(image !== undefined && { image }) };
    const ok = await run(() => (product ? api.updateProduct(product.id, body) : api.createProduct(body)), product ? "Product saved" : `${form.name.trim()} added to the store`);
    if (ok) onClose();
  };

  return (
    <Sheet title={product ? "Edit product" : "Add product"} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <div className="flex items-center gap-3">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview
            <img src={image} alt="Product photo preview" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
          ) : product && image === undefined ? <ProductPhoto product={product} size={80} /> : (
            <span className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-white/5 text-white/40"><ImageUp /></span>
          )}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 bg-surface-5 px-4 py-2.5 text-sm font-bold focus-within:border-brand/60">
              <ImageUp size={16} /> {hasPhoto ? "Change photo" : "Upload photo"}
              <input type="file" accept="image/*" className="sr-only" onChange={(event) => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
            </label>
            {hasPhoto && <button type="button" onClick={() => setImage(null)} className="rounded-2xl px-3 py-2.5 text-white/60"><span className="text-sm font-bold">Remove</span></button>}
          </div>
        </div>
        {photoError && <p role="alert" className="text-sm text-rose-300">{photoError}</p>}
        <label className="block text-sm text-white/55">
          Product name
          <input required minLength={2} maxLength={80} value={form.name} onChange={set("name")} className={inputClass} />
        </label>
        <label className="block text-sm text-white/55">
          Category
          <select value={form.category} onChange={set("category")} className={inputClass}>
            {Object.entries(CATEGORY).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm text-white/55">
            Price (Rs)
            <input required type="number" inputMode="numeric" min={1} step={1} value={form.price} onChange={set("price")} className={inputClass} />
          </label>
          <label className="block text-sm text-white/55">
            Sold as
            <input maxLength={30} placeholder={service ? "8 sessions" : "2 lb tub"} value={form.unit} onChange={set("unit")} className={inputClass} />
          </label>
        </div>
        {!service && (
          <label className="block text-sm text-white/55">
            Quantity in stock
            <input required type="number" inputMode="numeric" min={0} step={1} value={form.stock} onChange={set("stock")} className={inputClass} />
          </label>
        )}
        <label className="block text-sm text-white/55">
          Description (optional)
          <textarea maxLength={300} value={form.description} onChange={set("description")} className={`${inputClass} h-20 resize-none`} />
        </label>
        <div className="divide-y divide-white/8 rounded-2xl border border-white/10 px-4 py-1">
          {!service && <Switch label="Low stock" hint="Members see a low stock label" checked={stockStatus === "low"} onChange={(on) => setStockStatus(on ? "low" : "auto")} />}
          <Switch label="Out of stock" hint="Members see it but cannot buy it" checked={stockStatus === "out"} onChange={(on) => setStockStatus(on ? "out" : "auto")} />
          <Switch label="Show in store" hint="Off hides it from members; past purchases stay" checked={active} onChange={setActive} />
        </div>
        <button type="submit" disabled={pending} className="w-full rounded-2xl bg-brand py-3.5 text-on-brand disabled:opacity-40">
          <span className="font-black">{product ? "Save product" : "Add product"}</span>
        </button>
      </form>
    </Sheet>
  );
}

"use client";

import { Dumbbell, X } from "lucide-react";
import type { ReactNode } from "react";
import { PRODUCT } from "@/lib/company";
import { productPhotoUrl } from "@/lib/api";
import type { MemberStatus, Product } from "@/lib/types";
import { initials } from "@/lib/theme";
import { useBrand } from "./BrandProvider";

/** Phone-width column; `wide` grows into a full desktop page from the lg breakpoint. */
export function Frame({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={`relative mx-auto min-h-dvh w-full max-w-[430px] overflow-x-clip bg-surface-0 px-4 pb-28 ${wide ? "lg:max-w-7xl lg:px-10 lg:pb-12" : ""}`}>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(70%_100%_at_15%_0%,color-mix(in_oklab,var(--brand)_16%,transparent),transparent),radial-gradient(60%_90%_at_100%_0%,color-mix(in_oklab,var(--brand-2)_14%,transparent),transparent)]" />
      <div className="relative">{children}</div>
    </div>
  );
}

/** The gym's uploaded logo and name, or a monogram in its colours; GymManagement's mark outside a gym. */
export function Logo() {
  const brand = useBrand();
  if (brand) {
    return (
      <div className="flex min-w-0 items-center gap-2.5">
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- data URL from the API
          <img src={brand.logo} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-white/5 object-contain" />
        ) : (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,var(--brand),var(--brand-2))] text-sm font-black text-on-brand">
            {initials(brand.name)}
          </span>
        )}
        <span className="truncate text-xl font-black tracking-tight">{brand.name}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-on-brand">
        <Dumbbell size={20} strokeWidth={2.5} />
      </span>
      <span className="text-lg font-black tracking-tight sm:text-xl lg:text-[1.65rem]">
        {PRODUCT.slice(0, 3)}<span className="text-brand-ink">{PRODUCT.slice(3)}</span>
      </span>
    </div>
  );
}

export function Avatar({ initials, color, size = 44 }: { initials: string; color: string; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-bold text-[#fff]"
      style={{ background: color, width: size, height: size, fontSize: size < 40 ? 11 : 13 }}
    >
      {initials}
    </span>
  );
}

export function StatusPill({ status }: { status: MemberStatus }) {
  const styles = {
    active: "bg-emerald-400/15 text-emerald-300",
    expiring: "bg-amber-400/15 text-amber-300",
    expired: "bg-rose-400/15 text-rose-300",
  }[status];
  const label = status === "active" ? "Active" : status === "expiring" ? "Expiring" : "Expired";
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold ${styles}`}>{label}</span>;
}

export const inputClass = "mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white outline-none focus:border-brand/60";

export function Switch({ checked, onChange, label, hint, disabled = false }: { checked: boolean; onChange: (on: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-3 py-2 text-left disabled:opacity-50">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-white/45">{hint}</span>}
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-brand" : "bg-white/15"}`}>
        <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full shadow transition-transform ${checked ? "translate-x-5 bg-on-brand" : "bg-white/70"}`} />
      </span>
    </button>
  );
}

export function ProductPhoto({ product, size = 56 }: { product: Product; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white/5 text-2xl" style={{ width: size, height: size }}>
      {product.imageVersion ? (
        // eslint-disable-next-line @next/next/no-img-element -- served by the API, already resized
        <img src={productPhotoUrl(product)} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : product.emoji}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-surface-3 ${className}`}>{children}</div>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-bold tracking-[0.16em] text-white/45 uppercase">{children}</p>;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-3xl border border-white/10 bg-surface-2 lg:top-0 lg:my-auto lg:h-fit lg:max-w-lg lg:rounded-3xl">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-xl font-black">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/8 text-white/80">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-8">{children}</div>
      </div>
    </div>
  );
}

export function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-surface-0">
      <div className="flex flex-col items-center gap-3">
        <Logo />
        <p className="animate-pulse text-sm text-white/45">Loading…</p>
      </div>
    </div>
  );
}

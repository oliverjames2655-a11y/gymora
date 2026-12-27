"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setGymSlug } from "@/lib/api";
import { themeCss, type Brand } from "@/lib/theme";

const BrandContext = createContext<Brand | null>(null);

const ReloadContext = createContext<() => Promise<void>>(async () => {});

export const useBrand = () => useContext(BrandContext);

/** Loads the gym's name, logo and colours again after the owner changes them. */
export const useReloadBrand = () => useContext(ReloadContext);

/** Builds a link inside the current gym, e.g. gymHref("/gate") → "/iron-republic/gate". */
export function useGymHref() {
  const brand = useBrand();
  return (path = "") => (brand ? `/${brand.slug}${path}` : path || "/");
}

type Load = { slug: string; brand: Brand | null; error: string | null };

/**
 * Loads a gym's public branding and applies its theme to the whole page.
 * With `optional`, a missing gym just keeps the default GymManagement look (used on the login screen).
 */
export function BrandProvider({ slug, optional, fallback, children }: { slug: string | null; optional?: boolean; fallback?: ReactNode; children: ReactNode }) {
  const [load, setLoad] = useState<Load | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    api.brand(slug).then(
      (brand) => active && setLoad({ slug, brand, error: null }),
      (err) => active && setLoad({ slug, brand: null, error: err instanceof Error ? err.message : "Could not load this gym." }),
    );
    return () => {
      active = false;
    };
  }, [slug]);

  const reload = useCallback(async () => {
    if (slug) setLoad({ slug, brand: await api.brand(slug), error: null });
  }, [slug]);

  const current = slug && load?.slug === slug ? load : null;
  const brand = current?.brand ?? null;

  // Set during render so the children's first API calls already carry the gym.
  if (brand && !optional) setGymSlug(brand.slug);
  useEffect(() => {
    if (optional) return;
    return () => setGymSlug(null);
  }, [optional]);

  if (!slug) return children;
  if (!current && !optional) return fallback ?? null;
  if (current?.error && !optional) return <GymNotFound message={current.error} />;

  return (
    <BrandContext.Provider value={brand}>
      {brand && <style>{themeCss(brand)}</style>}
      <ReloadContext.Provider value={reload}>{children}</ReloadContext.Provider>
    </BrandContext.Provider>
  );
}

function GymNotFound({ message }: { message: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-surface-0 px-6 text-center">
      <div>
        <p className="text-[11px] font-bold tracking-[0.16em] text-white/45 uppercase">GymManagement</p>
        <h1 className="mt-2 text-2xl font-black">Gym not found</h1>
        <p className="mt-2 text-sm text-white/55">{message}</p>
      </div>
    </div>
  );
}

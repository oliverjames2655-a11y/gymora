// Gym white-label theme: a primary/secondary colour plus a surface palette, turned into the CSS
// variables globals.css maps to Tailwind colours (bg-brand, bg-surface-3, text-white = ink, …).

export type Mode = "dark" | "light";

export type Brand = {
  slug: string;
  name: string;
  logo: string | null;
  primaryColor: string;
  secondaryColor: string;
  surface: string;
  live: boolean;
};

export type BrandColors = Pick<Brand, "primaryColor" | "secondaryColor" | "surface">;

// Shades 0, 50, 100 … 900, 950 (PrimeNG Aura surface palettes; keep in sync with backend SURFACES).
export const SURFACES: Record<string, string[]> = {
  slate: ["#ffffff", "#f8fafc", "#f1f5f9", "#e2e8f0", "#cbd5e1", "#94a3b8", "#64748b", "#475569", "#334155", "#1e293b", "#0f172a", "#020617"],
  gray: ["#ffffff", "#f9fafb", "#f3f4f6", "#e5e7eb", "#d1d5db", "#9ca3af", "#6b7280", "#4b5563", "#374151", "#1f2937", "#111827", "#030712"],
  zinc: ["#ffffff", "#fafafa", "#f4f4f5", "#e4e4e7", "#d4d4d8", "#a1a1aa", "#71717a", "#52525b", "#3f3f46", "#27272a", "#18181b", "#09090b"],
  neutral: ["#ffffff", "#fafafa", "#f5f5f5", "#e5e5e5", "#d4d4d4", "#a3a3a3", "#737373", "#525252", "#404040", "#262626", "#171717", "#0a0a0a"],
  stone: ["#ffffff", "#fafaf9", "#f5f5f4", "#e7e5e4", "#d6d3d1", "#a8a29e", "#78716c", "#57534e", "#44403c", "#292524", "#1c1917", "#0c0a09"],
  soho: ["#ffffff", "#ececec", "#dedfdf", "#c4c4c6", "#adaeb0", "#97979b", "#7f8084", "#6a6b70", "#55565b", "#3f4046", "#2c2c34", "#16161d"],
  viva: ["#ffffff", "#f3f3f3", "#e7e7e8", "#cfd0d0", "#b7b8b9", "#9fa1a1", "#87898a", "#6e7173", "#565a5b", "#3e4244", "#262b2c", "#0e1315"],
  ocean: ["#ffffff", "#fbfcfc", "#f7f9f8", "#eff3f2", "#dadedd", "#b1b7b6", "#828787", "#5f7274", "#415b61", "#29444e", "#183240", "#0c1920"],
};

// Fixed colours offered on the gym form (Tailwind/PrimeNG 500 shades, plus GymManagement lime).
export const PRESETS: { name: string; hex: string }[] = [
  { name: "GymManagement lime", hex: "#d6ff3f" },
  { name: "Emerald", hex: "#10b981" },
  { name: "Green", hex: "#22c55e" },
  { name: "Lime", hex: "#84cc16" },
  { name: "Orange", hex: "#f97316" },
  { name: "Amber", hex: "#f59e0b" },
  { name: "Yellow", hex: "#eab308" },
  { name: "Teal", hex: "#14b8a6" },
  { name: "Cyan", hex: "#06b6d4" },
  { name: "Sky", hex: "#0ea5e9" },
  { name: "Blue", hex: "#3b82f6" },
  { name: "Indigo", hex: "#6366f1" },
  { name: "Violet", hex: "#8b5cf6" },
  { name: "Purple", hex: "#a855f7" },
  { name: "Fuchsia", hex: "#d946ef" },
  { name: "Pink", hex: "#ec4899" },
  { name: "Rose", hex: "#f43f5e" },
  { name: "Red", hex: "#ef4444" },
  { name: "Noir", hex: "#3f3f46" },
];

export const DEFAULT_COLORS: BrandColors = { primaryColor: "#d6ff3f", secondaryColor: "#38bdf8", surface: "zinc" };

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (value: string) => HEX.test(value);

function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Blend a toward b by t (0..1). */
export function mix(a: string, b: string, t: number) {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Black or white text, whichever reads better on the colour. */
export const onColor = (hex: string) => (contrast(hex, "#000000") >= contrast(hex, "#ffffff") ? "#000000" : "#ffffff");

/** The colour nudged toward the ink until it reads as text on the background (WCAG 3:1 for large/bold UI text). */
function readable(hex: string, background: string, ink: string) {
  let out = hex;
  for (let t = 0.1; contrast(out, background) < 3 && t <= 1; t += 0.1) out = mix(hex, ink, t);
  return out;
}

/** Sanitises colours from the API so only valid values reach CSS. */
export function safeColors(brand: Partial<BrandColors> | null | undefined): BrandColors {
  return {
    primaryColor: brand?.primaryColor && isHex(brand.primaryColor) ? brand.primaryColor.toLowerCase() : DEFAULT_COLORS.primaryColor,
    secondaryColor: brand?.secondaryColor && isHex(brand.secondaryColor) ? brand.secondaryColor.toLowerCase() : DEFAULT_COLORS.secondaryColor,
    surface: brand?.surface && SURFACES[brand.surface] ? brand.surface : DEFAULT_COLORS.surface,
  };
}

/** CSS variables for one mode. Dark and light are both derived from the surface palette. */
export function themeVars(brand: Partial<BrandColors> | null | undefined, mode: Mode): Record<string, string> {
  const { primaryColor, secondaryColor, surface } = safeColors(brand);
  const [s0, s50, s100, s200, s300, , , , , s800, s900, s950] = SURFACES[surface];
  const surfaces = mode === "dark"
    ? [mix(s950, "#000000", 0.4), s950, mix(s950, s900, 0.3), mix(s950, s900, 0.6), s900, mix(s900, s800, 0.35), mix(s900, s800, 0.65), s800]
    : [s100, s50, s0, s0, s0, s100, s200, s300];
  const ink = mode === "dark" ? s50 : s950;
  const base = surfaces[1];
  return {
    "--page": surfaces[0],
    ...Object.fromEntries(surfaces.slice(1).map((value, i) => [`--surface-${i}`, value])),
    "--ink": mode === "dark" ? "#ffffff" : ink,
    "--ink-inverse": mode === "dark" ? "#000000" : "#ffffff",
    "--brand": primaryColor,
    "--brand-ink": readable(primaryColor, base, ink),
    "--on-brand": onColor(primaryColor),
    "--brand-2": secondaryColor,
    "--brand-2-ink": readable(secondaryColor, base, ink),
    "--on-brand-2": onColor(secondaryColor),
  };
}

/** A stylesheet for <html> covering both modes, so switching mode needs no re-render. */
export function themeCss(brand: Partial<BrandColors> | null | undefined) {
  const block = (vars: Record<string, string>) => Object.entries(vars).map(([k, v]) => `${k}:${v};`).join("");
  return `html:root{${block(themeVars(brand, "dark"))}}html:root[data-mode="light"]{${block(themeVars(brand, "light"))}}`;
}

export const MODE_KEY = "gymora-mode";

// Runs before paint (see app/layout.tsx) so the saved mode never flashes.
export const MODE_SCRIPT = `try{document.documentElement.dataset.mode=localStorage.getItem("${MODE_KEY}")==="light"?"light":"dark"}catch(e){document.documentElement.dataset.mode="dark"}`;

export function initials(name: string) {
  return name.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w[0] ?? "")).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "G";
}

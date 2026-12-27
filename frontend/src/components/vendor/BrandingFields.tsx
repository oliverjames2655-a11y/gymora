"use client";

import { Check, ImageUp, Moon, Sun, Trash2 } from "lucide-react";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_COLORS, PRESETS, SURFACES, initials, isHex, onColor, themeVars, type Mode } from "@/lib/theme";

export type BrandingForm = { slug: string; logo: string | null; primaryColor: string; secondaryColor: string; surface: string };

export const emptyBranding = (): BrandingForm => ({ slug: "", logo: null, ...DEFAULT_COLORS });

export const slugify = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

const MAX_LOGO_BYTES = 300 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-bold text-white/60">{title}</p>
      {hint && <p className="mt-0.5 text-xs text-white/40">{hint}</p>}
      <div className="mt-2">{children}</div>
    </div>
  );
}

/** Fixed swatches plus a custom picker and hex box. */
function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setText(value);
  }
  const custom = !PRESETS.some((p) => p.hex === value);
  return (
    <Section title={label}>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {PRESETS.map((preset) => {
          const on = preset.hex === value;
          return (
            <button
              key={preset.hex}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={preset.name}
              title={preset.name}
              onClick={() => onChange(preset.hex)}
              className={`grid h-8 w-8 place-items-center rounded-full ring-offset-2 ring-offset-surface-2 transition hover:scale-110 ${on ? "ring-2 ring-white" : ""}`}
              style={{ background: preset.hex }}
            >
              {on && <Check size={15} strokeWidth={3} style={{ color: onColor(preset.hex) }} />}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <label htmlFor={id} className={`relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 ${custom ? "border-white" : "border-white/15"}`} style={{ background: value }} title="Custom colour">
          <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={`${label}: custom colour`} />
        </label>
        <input
          value={text}
          onChange={(e) => {
            const next = e.target.value.trim();
            setText(next);
            const hex = next.startsWith("#") ? next : `#${next}`;
            if (isHex(hex)) onChange(hex.toLowerCase());
          }}
          spellCheck={false}
          aria-label={`${label}: hex code`}
          className="w-28 rounded-xl border border-white/10 bg-surface-1 px-3 py-2 font-mono text-sm text-white uppercase outline-none focus:border-brand/60"
        />
        <span className="text-xs text-white/40">Custom colour</span>
      </div>
    </Section>
  );
}

function LogoPicker({ logo, name, onChange }: { logo: string | null; name: string; onChange: (logo: string | null) => void }) {
  const [error, setError] = useState<string | null>(null);
  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return setError("Use a PNG, JPG, WebP or SVG image.");
    if (file.size > MAX_LOGO_BYTES) return setError("Logo must be under 300 KB.");
    const reader = new FileReader();
    reader.onload = () => {
      setError(null);
      onChange(String(reader.result));
    };
    reader.onerror = () => setError("Could not read that file.");
    reader.readAsDataURL(file);
  };
  return (
    <Section title="Logo" hint="Shown on the owner and member apps. Square PNG or SVG works best, up to 300 KB.">
      <div className="flex items-center gap-3">
        <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] text-lg font-black text-white/40">
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
          {logo ? <img src={logo} alt="Logo preview" className="h-full w-full object-contain" /> : initials(name || "Gym")}
        </span>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-sm font-bold hover:bg-white/10 focus-within:border-brand/60">
          <ImageUp size={16} /> {logo ? "Replace" : "Upload logo"}
          <input type="file" accept={LOGO_TYPES.join(",")} className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {logo && (
          <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold text-white/55 hover:bg-white/8 hover:text-white">
            <Trash2 size={15} /> Remove
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}
    </Section>
  );
}

/** A miniature member screen rendered with the chosen theme, in either mode. */
function Preview({ value, name }: { value: BrandingForm; name: string }) {
  const [mode, setMode] = useState<Mode>("dark");
  const vars = themeVars(value, mode);
  // Map text-white / bg-black inside the preview to this theme's ink, as globals.css does for the page.
  const style = { ...vars, "--color-white": "var(--ink)", "--color-black": "var(--ink-inverse)", colorScheme: mode } as CSSProperties;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-bold text-white/60">Preview</p>
        <div className="flex rounded-full bg-white/[0.06] p-0.5 text-xs font-bold">
          {(["dark", "light"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 capitalize ${mode === m ? "bg-white/15 text-white" : "text-white/50"}`}>
              {m === "dark" ? <Moon size={12} /> : <Sun size={12} />} {m}
            </button>
          ))}
        </div>
      </div>
      <div style={style} className="overflow-hidden rounded-2xl border border-white/10 bg-surface-0 p-3 text-white transition-colors">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
          {value.logo ? <img src={value.logo} alt="" className="h-8 w-8 rounded-lg object-contain" /> : (
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[linear-gradient(135deg,var(--brand),var(--brand-2))] text-[11px] font-black text-on-brand">{initials(name || "Gym")}</span>
          )}
          <span className="truncate text-sm font-black">{name || "Your gym"}</span>
        </div>
        <div className="mt-3 rounded-xl border border-white/10 bg-surface-3 p-3">
          <p className="text-[10px] font-bold tracking-[0.14em] text-white/45 uppercase">Membership</p>
          <p className="mt-1 text-lg font-black">22 days left</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-2/3 rounded-full bg-brand" /></div>
          <div className="mt-3 flex gap-1">
            {[1, 0, 1, 1, 0, 1, 0].map((on, i) => <span key={i} className={`h-5 flex-1 rounded-md ${on ? "bg-brand-2" : "bg-white/5"}`} />)}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <span className="rounded-xl bg-brand py-2 text-center text-xs font-black text-on-brand">Check in</span>
          <span className="rounded-xl border border-white/10 bg-surface-4 py-2 text-center text-xs font-bold">Store</span>
        </div>
        <p className="mt-2 text-center text-[11px] font-bold text-brand-ink">Primary text · <span className="text-brand-2-ink">Secondary text</span></p>
      </div>
    </div>
  );
}

/** Gym web address, logo and theme. With `lockSlug` the address is only shown, for the owner's own settings. */
export function BrandingFields({ value, name, onChange, slugTouched = true, onSlugTouched, lockSlug = false }: { value: BrandingForm; name: string; onChange: (patch: Partial<BrandingForm>) => void; slugTouched?: boolean; onSlugTouched?: () => void; lockSlug?: boolean }) {
  const slug = slugTouched ? value.slug : slugify(name);
  const origin = typeof window === "undefined" ? "" : window.location.host;
  return (
    <div className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <div>
        <h3 className="text-sm font-black">Branding</h3>
        <p className="text-xs text-white/45">The gym&apos;s own address, logo and colours on its owner and member apps.</p>
      </div>
      <Section title="Web address" hint={lockSlug ? "Members already use this link, so only GymManagement support can change it." : undefined}>
        <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-surface-1 focus-within:border-brand/60">
          <span className="shrink-0 pl-3.5 text-sm text-white/40">{origin}/</span>
          <input
            value={slug}
            readOnly={lockSlug}
            onChange={(e) => { onSlugTouched?.(); onChange({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }); }}
            placeholder="iron-republic"
            aria-label="Web address"
            className="min-w-0 flex-1 bg-transparent py-2.5 pr-3.5 text-sm font-bold text-white outline-none"
          />
        </div>
      </Section>
      <LogoPicker logo={value.logo} name={name} onChange={(logo) => onChange({ logo })} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_240px]">
        <div className="space-y-5">
          <ColorPicker label="Primary colour" value={value.primaryColor} onChange={(primaryColor) => onChange({ primaryColor })} />
          <ColorPicker label="Secondary colour" value={value.secondaryColor} onChange={(secondaryColor) => onChange({ secondaryColor })} />
          <Section title="Surface" hint="Backgrounds and cards. Dark and light mode are both made from it.">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Surface">
              {Object.entries(SURFACES).map(([id, shades]) => {
                const on = value.surface === id;
                return (
                  <button key={id} type="button" role="radio" aria-checked={on} onClick={() => onChange({ surface: id })} className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${on ? "border-brand bg-brand/10" : "border-white/10 hover:border-white/25"}`}>
                    <span className="flex h-6 w-14 overflow-hidden rounded-md">
                      {[1, 4, 7, 9, 11].map((i) => <span key={i} className="flex-1" style={{ background: shades[i] }} />)}
                    </span>
                    <span className="text-[11px] font-bold capitalize">{id}</span>
                  </button>
                );
              })}
            </div>
          </Section>
        </div>
        <Preview value={value} name={name} />
      </div>
    </div>
  );
}

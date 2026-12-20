"use client";

import { X } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { useEffect } from "react";
import { karachiKey, rs, shortDate } from "@/lib/format";
import type { DisplayStatus, Health, SubState, Usage } from "@/lib/vendor-types";

export function rsShort(amount: number) {
  const abs = Math.abs(amount);
  const fmt = (n: number, digits: number) => n.toFixed(digits).replace(/\.0$/, "");
  if (abs >= 10_000_000) return `Rs ${fmt(amount / 10_000_000, abs >= 100_000_000 ? 0 : 1)}Cr`;
  if (abs >= 100_000) return `Rs ${fmt(amount / 100_000, abs >= 1_000_000 ? 0 : 1)}L`;
  if (abs >= 1_000) return `Rs ${fmt(amount / 1_000, abs >= 10_000 ? 0 : 1)}k`;
  return rs(amount);
}

export function monthShort(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function fullDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function dateOf(at: string) {
  return fullDate(karachiKey(at));
}

export function ago(at: string | null) {
  if (!at) return "Never";
  const minutes = Math.round((Date.now() - Date.parse(at)) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return shortDate(karachiKey(at));
}

export function change(now: number, before: number) {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-surface-3 ${className}`}>{children}</div>;
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-bold tracking-[0.16em] text-white/45 uppercase">{children}</p>;
}

export function PanelHead({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5">
      <div className="min-w-0">
        <h2 className="text-lg font-black">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-white/45">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHead({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-black tracking-tight">{title}</h1>
        {hint && <p className="mt-1 text-white/50">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function Kpi({ label, value, sub, delta, tone = "default", icon }: { label: string; value: string; sub?: ReactNode; delta?: number | null; tone?: "default" | "accent" | "bad" | "warn"; icon?: ReactNode }) {
  const ring = tone === "accent" ? "border-brand/40 bg-brand/[0.06]" : tone === "bad" ? "border-rose-400/30 bg-rose-400/[0.05]" : tone === "warn" ? "border-amber-400/30 bg-amber-400/[0.05]" : "border-white/10 bg-surface-3";
  return (
    <div className={`rounded-2xl border p-5 ${ring}`}>
      <div className="flex items-center justify-between gap-2">
        <Label>{label}</Label>
        {icon && <span className="text-white/35">{icon}</span>}
      </div>
      <p className={`mt-3 text-[1.9rem] leading-none font-black tracking-tight ${tone === "accent" ? "text-brand-ink" : tone === "bad" ? "text-rose-300" : ""}`}>{value}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-white/50">
        {delta != null && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${delta >= 0 ? "bg-emerald-400/15 text-emerald-300" : "bg-rose-400/15 text-rose-300"}`}>
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}%
          </span>
        )}
        {sub}
      </div>
    </div>
  );
}

const STATUS: Record<DisplayStatus, [string, string]> = {
  active: ["Active", "bg-emerald-400/15 text-emerald-300"],
  trial: ["Trial", "bg-sky-400/15 text-sky-300"],
  past_due: ["Past due", "bg-amber-400/15 text-amber-300"],
  suspended: ["Suspended", "bg-orange-500/15 text-orange-300"],
  cancelled: ["Cancelled", "bg-rose-400/15 text-rose-300"],
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  const [label, style] = STATUS[status];
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${style}`}>{label}</span>;
}

const HEALTH: Record<Health, [string, string]> = {
  healthy: ["Healthy", "bg-emerald-400"],
  watch: ["Watch", "bg-amber-400"],
  risk: ["At risk", "bg-rose-400"],
  churned: ["Churned", "bg-white/30"],
};

export function HealthBadge({ health }: { health: Health }) {
  const [label, dot] = HEALTH[health];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white/70">
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

const USAGE: Record<Usage, [string, string]> = {
  active: ["Using daily", "text-emerald-300"],
  quiet: ["Quiet", "text-amber-300"],
  inactive: ["Inactive", "text-rose-300"],
};

export function UsageTag({ usage }: { usage: Usage }) {
  const [label, style] = USAGE[usage];
  return <span className={`text-xs font-bold ${style}`}>{label}</span>;
}

const SUB: Record<SubState, [string, string]> = {
  current: ["Current", "bg-emerald-400/15 text-emerald-300"],
  upcoming: ["Upcoming", "bg-sky-400/15 text-sky-300"],
  ended: ["Ended", "bg-white/8 text-white/55"],
  changed: ["Changed", "bg-violet-400/15 text-violet-300"],
  cancelled: ["Cancelled", "bg-rose-400/15 text-rose-300"],
  void: ["Void", "bg-white/8 text-white/40 line-through"],
};

export function SubBadge({ state }: { state: SubState }) {
  const [label, style] = SUB[state];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${style}`}>{label}</span>;
}

const INVOICE: Record<string, [string, string]> = {
  paid: ["Paid", "bg-emerald-400/15 text-emerald-300"],
  due: ["Due", "bg-sky-400/15 text-sky-300"],
  overdue: ["Overdue", "bg-rose-400/15 text-rose-300"],
  void: ["Void", "bg-white/8 text-white/40"],
};

export function InvoiceBadge({ state }: { state: string }) {
  const [label, style] = INVOICE[state] ?? [state, "bg-white/8"];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${style}`}>{label}</span>;
}

export function PlanChip({ name }: { name: string }) {
  const style = name === "Pro" ? "border-brand/40 text-brand-ink" : name === "Growth" ? "border-sky-300/30 text-sky-200" : "border-white/15 text-white/70";
  return <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-bold ${style}`}>{name}</span>;
}

export function GymMark({ name, logo, size = 44 }: { name: string; logo?: string | null; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- data URL from the API
  if (logo) return <img src={logo} alt="" className="shrink-0 rounded-xl bg-white/[0.04] object-contain" style={{ width: size, height: size }} />;
  const initials = name.split(/\s+/).filter((w) => /[A-Za-z]/.test(w[0])).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const hues = [72, 190, 260, 330, 30, 150, 210];
  const hue = hues[hash % hues.length];
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl font-black"
      style={{ width: size, height: size, fontSize: size < 40 ? 12 : 15, background: `hsl(${hue} 70% 55% / 0.16)`, color: `hsl(${hue} 85% 72%)` }}
    >
      {initials}
    </span>
  );
}

export function Bars({ points, height = 180, format = rsShort }: { points: { label: string; values: { value: number; color: string; name: string }[] }[]; height?: number; format?: (n: number) => string }) {
  const max = Math.max(1, ...points.map((p) => p.values.reduce((s, v) => s + v.value, 0)));
  return (
    <div className="flex items-end gap-3" style={{ height }}>
      {points.map((point, i) => {
        const total = point.values.reduce((s, v) => s + v.value, 0);
        const last = i === points.length - 1;
        return (
          <div key={point.label} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <span className={`text-[11px] font-bold ${last ? "text-white" : "text-white/40 group-hover:text-white/80"}`}>{format(total)}</span>
            <div className="flex w-full max-w-14 flex-col-reverse overflow-hidden rounded-lg bg-white/[0.04]" style={{ height: `${Math.max(3, (total / max) * 100)}%` }} title={point.values.map((v) => `${v.name}: ${format(v.value)}`).join("\n")}>
              {point.values.map((v) => (
                <div key={v.name} style={{ height: `${total ? (v.value / total) * 100 : 0}%`, background: v.color, opacity: last ? 1 : 0.75 }} className="transition-opacity group-hover:opacity-100" />
              ))}
            </div>
            <span className={`text-xs ${last ? "font-bold text-white" : "text-white/45"}`}>{point.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Sparkline({ values, color = "var(--brand)", width = 96, height = 28 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * width},${height - 2 - ((v - min) / span) * (height - 4)}`);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <polyline points={pts.join(" ")} fill="none" style={{ stroke: color }} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={width} cy={pts[pts.length - 1].split(",")[1]} r={2.5} style={{ fill: color }} />
    </svg>
  );
}

export function Meter({ value, max, tone = "var(--brand)" }: { value: number; max: number | null; tone?: string }) {
  if (!max) return <div className="h-1.5 rounded-full bg-white/8"><div className="h-full w-full rounded-full bg-white/15" /></div>;
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/8">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: value > max ? "#fb7185" : tone }} />
    </div>
  );
}

export function Modal({ title, hint, onClose, children, wide }: { title: string; hint?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={`relative flex max-h-[90dvh] w-full flex-col rounded-3xl border border-white/10 bg-surface-2 shadow-2xl ${wide ? "max-w-2xl" : "max-w-lg"}`}>
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
          <div>
            <h2 className="text-xl font-black">{title}</h2>
            {hint && <p className="mt-1 text-sm text-white/50">{hint}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/8 text-white/80 hover:bg-white/15">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 pb-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-white/60">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-white/40">{hint}</span>}
    </label>
  );
}

const control = "w-full rounded-xl border border-white/10 bg-surface-1 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-brand/60";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${control} ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${control} ${props.className ?? ""}`} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${control} ${props.className ?? ""}`} />;
}

type Tone = "primary" | "ghost" | "danger" | "quiet";
const TONES: Record<Tone, string> = {
  primary: "bg-brand text-on-brand hover:bg-brand/85",
  ghost: "border border-white/12 bg-white/[0.04] text-white hover:bg-white/10",
  danger: "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25",
  quiet: "text-white/60 hover:bg-white/8 hover:text-white",
};

export function Button({ tone = "ghost", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${TONES[tone]} ${className}`}
    />
  );
}

export function Choice<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; sub?: string }[]; onChange: (id: T) => void }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(options.length, 3)}, minmax(0, 1fr))` }}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          aria-pressed={value === option.id}
          className={`rounded-xl border px-3 py-2.5 text-left transition ${value === option.id ? "border-brand bg-brand/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
        >
          <span className="block text-sm font-bold">{option.label}</span>
          {option.sub && <span className="block text-xs text-white/50">{option.sub}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; count?: number }[]; onChange: (id: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          aria-pressed={value === option.id}
          className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${value === option.id ? "bg-brand text-on-brand" : "bg-white/[0.06] text-white/65 hover:bg-white/12 hover:text-white"}`}
        >
          {option.label}
          {option.count != null && <span className={`ml-1.5 ${value === option.id ? "text-on-brand/60" : "text-white/35"}`}>{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-white/40">{children}</p>;
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-white/10 text-[11px] tracking-[0.12em] text-white/40 uppercase">
            {head.map((h, i) => (
              <th key={i} className="px-5 py-3 font-bold whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06]">{children}</tbody>
      </table>
    </div>
  );
}

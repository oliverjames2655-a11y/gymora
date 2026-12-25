import { Check, MessageCircle, QrCode } from "lucide-react";
import type { ReactNode } from "react";
import { rs } from "@/lib/format";
import { initials } from "@/lib/theme";
import { Avatar } from "../ui";

export type DeskState = { visits: { id: number; name: string; color: string; time: string }[]; order: "none" | "requested" | "done"; count: number };

export const SHAKE = 650;
const SALES = 127500;

export function Phone({ name, children, className = "" }: { name: string; children: ReactNode; className?: string }) {
  return (
    <div className={`w-full max-w-[310px] rounded-[2.6rem] border border-white/15 bg-surface-6 p-2 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7)] ${className}`}>
      <div className="relative h-[560px] overflow-hidden rounded-[2.1rem] bg-surface-0 px-4 pt-4">
        <div aria-hidden className="absolute inset-x-0 top-0 h-40 bg-[radial-gradient(70%_100%_at_15%_0%,color-mix(in_oklab,var(--brand)_24%,transparent),transparent),radial-gradient(60%_90%_at_100%_0%,color-mix(in_oklab,var(--brand-2)_20%,transparent),transparent)]" />
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,var(--brand),var(--brand-2))] text-xs font-black text-on-brand">{initials(name)}</span>
            <span className="truncate text-lg font-black tracking-tight">{name}</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-surface-3 p-2.5">
      <p className={`text-xs font-bold ${tone}`}>{label}</p>
      <p key={value} className="lp-pop mt-1 text-2xl font-black tabular-nums">{value}</p>
    </div>
  );
}

const WEEK = [52, 70, 61, 78, 66, 90, 74];

/** The owner's front desk, drawn from the real app's screen. */
export function DeskScreen({ desk, onDone }: { desk: DeskState; onDone?: () => void }) {
  return (
    <>
      <p className="mt-4 text-2xl font-black tracking-tight">Front desk</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Tile label="Today" value={desk.count} tone="text-emerald-300" />
        <Tile label="At risk" value={2} tone="text-rose-300" />
        <Tile label="Expiring" value={7} tone="text-amber-300" />
      </div>
      <div className="mt-3 rounded-xl border border-white/10 bg-surface-3 p-3">
        <p className="text-xs text-white/60">Revenue this month</p>
        <p key={desk.order} className="lp-pop text-2xl font-black tracking-tight tabular-nums">{rs(SALES + (desk.order === "done" ? SHAKE : 0))}</p>
        <div aria-hidden className="mt-2 flex h-12 items-end gap-1.5">
          {WEEK.map((height, i) => <span key={i} className={`lp-bar flex-1 rounded-t ${i === WEEK.length - 1 ? "bg-brand" : "bg-brand-2/60"}`} style={{ height: `${height}%`, animationDelay: `${i * 60}ms` }} />)}
        </div>
      </div>
      {desk.order !== "none" && (
        <div className="lp-row mt-3 flex items-center gap-2.5 rounded-xl border border-brand/50 bg-brand/10 p-2.5 text-sm">
          <span aria-hidden className="text-xl">🥤</span>
          <span className="min-w-0 flex-1"><b className="block">Protein shake</b><span className="text-xs text-white/60">Hassan · {rs(SHAKE)}</span></span>
          {desk.order === "done" ? <span className="flex items-center gap-1 text-xs font-bold text-emerald-300"><Check size={14} strokeWidth={3} /> Paid</span> : (
            <button type="button" onClick={onDone} className="min-h-11 rounded-full bg-brand px-4 text-on-brand"><span className="text-xs font-black">Done</span></button>
          )}
        </div>
      )}
      <p className="mt-4 text-sm font-bold text-white/70">Checked in today</p>
      <div className="mt-2 overflow-hidden rounded-xl border border-white/10 bg-surface-3">
        {desk.visits.map((visit) => (
          <div key={visit.id} className="lp-row flex items-center gap-2.5 border-b border-white/[0.07] px-3 py-2 last:border-0">
            <Avatar initials={initials(visit.name)} color={visit.color} size={28} />
            <span className="flex-1 truncate text-sm font-semibold">{visit.name}</span>
            <span className="text-xs text-white/60">{visit.time}</span>
          </div>
        ))}
      </div>
    </>
  );
}

/** What one member sees. */
export function MemberScreen({ checkedIn, ordered, onCheckIn, onOrder }: { checkedIn: boolean; ordered: boolean; onCheckIn: () => void; onOrder: () => void }) {
  return (
    <>
      <p className="mt-4 text-sm text-white/60">Assalam o Alaikum,</p>
      <p className="text-2xl font-black tracking-tight">Hassan</p>
      <div className="mt-3 rounded-xl border border-white/10 bg-surface-3 p-3">
        <div className="flex items-center justify-between text-xs"><span className="text-white/60">Monthly membership</span><span className="rounded-full bg-emerald-400/15 px-2 py-1 font-bold text-emerald-300">Active</span></div>
        <p className="mt-1 text-2xl font-black">22 <span className="text-sm font-semibold text-white/60">days left</span></p>
        <div className="mt-2 h-1.5 rounded-full bg-white/10"><div className="h-full w-[73%] rounded-full bg-emerald-400" /></div>
      </div>
      <div className="mt-5 grid place-items-center">
        <button type="button" disabled={checkedIn} onClick={onCheckIn} className="grid h-40 w-40 place-items-center rounded-full bg-brand text-center text-on-brand transition duration-200 enabled:hover:scale-105 enabled:active:scale-95">
          <span key={String(checkedIn)} className="lp-pop">
            {checkedIn ? <Check className="mx-auto mb-1" size={34} strokeWidth={3} /> : <QrCode className="mx-auto mb-1" size={34} />}
            <span className="block text-xl leading-tight font-black">{checkedIn ? "You're in" : "Scan the gate"}</span>
            <span className="block text-xs font-semibold">{checkedIn ? "Have a good workout" : "Tap to try it"}</span>
          </span>
        </button>
      </div>
      <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-white/10 bg-surface-3 p-2.5">
        <span aria-hidden className="text-2xl">🥤</span>
        <span className="min-w-0 flex-1 text-sm"><b className="block">Protein shake</b><span className="text-xs text-white/60">{rs(SHAKE)}</span></span>
        <button type="button" disabled={ordered} onClick={onOrder} className="min-h-11 rounded-full border border-white/20 px-3.5 transition enabled:hover:bg-white/10 disabled:text-white/60"><span className="block text-xs font-black">{ordered ? "Requested" : "Request"}</span></button>
      </div>
      <p className="mt-3 text-center text-xs text-white/60">Paid at your front desk, not in the app.</p>
    </>
  );
}

export function WhatsAppButton() {
  return <span className="inline-flex items-center gap-2 rounded-xl bg-[#157f43] px-4 py-2.5 text-sm font-bold text-[#fff]"><MessageCircle size={16} /> WhatsApp</span>;
}

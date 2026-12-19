"use client";

import { Dumbbell, X } from "lucide-react";
import type { ReactNode } from "react";
import type { MemberStatus } from "@/lib/types";

export function Frame({ children }: { children: ReactNode }) {
  return <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-[#0b0d10] px-4 pb-28">{children}</div>;
}

export function Logo() {
  return (
    <div className="flex items-center gap-2">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#d6ff3f] text-black">
        <Dumbbell size={20} strokeWidth={2.5} />
      </span>
      <span className="text-[1.65rem] font-black tracking-tight">
        Gym<span className="text-[#d6ff3f]">ora</span>
      </span>
    </div>
  );
}

export function Avatar({ initials, color, size = 44 }: { initials: string; color: string; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-bold text-white"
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

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-[#17191f] ${className}`}>{children}</div>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-bold tracking-[0.16em] text-white/45 uppercase">{children}</p>;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-3xl border border-white/10 bg-[#14161c]">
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
    <div className="grid min-h-dvh place-items-center bg-[#0b0d10]">
      <div className="flex flex-col items-center gap-3">
        <Logo />
        <p className="animate-pulse text-sm text-white/45">Loading…</p>
      </div>
    </div>
  );
}

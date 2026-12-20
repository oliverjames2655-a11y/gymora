"use client";

import { useEffect } from "react";
import { CalendarDays, CircleUser, CreditCard, House, LayoutGrid, Store, Users } from "lucide-react";
import { SignOutButton } from "./SignOutButton";
import { ThemeToggle } from "./ThemeToggle";
import { DashboardView } from "./DashboardView";
import { useGym } from "./GymProvider";
import { MemberView } from "./MemberView";
import { MembersView } from "./MembersView";
import { PaymentsView } from "./PaymentsView";
import { StoreView } from "./StoreView";
import { Frame, Logo, Splash } from "./ui";

const OWNER = [
  ["dashboard", "Dashboard", LayoutGrid],
  ["members", "Members", Users],
  ["store", "Store", Store],
  ["payments", "Payments", CreditCard],
] as const;

const MEMBER = [
  ["home", "Home", House],
  ["visits", "Visits", CalendarDays],
  ["store", "Store", Store],
  ["account", "Account", CircleUser],
] as const;

export function GymApp() {
  const { data, error, role, tab, setTab, refresh } = useGym();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab, role]);

  if (error && !data) {
    return (
      <Frame>
        <div className="grid min-h-[70dvh] place-items-center text-center">
          <div>
            <Logo />
            <p className="mt-4 text-sm text-white/60">{error}</p>
            <button type="button" onClick={() => void refresh()} className="mt-4 rounded-2xl bg-brand px-4 py-3 font-black text-on-brand">Retry</button>
            <div className="mt-3"><SignOutButton /></div>
          </div>
        </div>
      </Frame>
    );
  }

  if (!data) return <Splash />;

  const nav = role === "owner" ? OWNER : MEMBER;

  const badge = (
    <span className="rounded-full border border-brand/50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-brand-ink">
      {data.mode === "supabase" ? "LIVE · SUPABASE" : "LOCAL · DEMO"}
    </span>
  );

  return (
    <div className="min-h-dvh bg-surface-0 lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-surface-1 px-4 py-6 lg:flex">
        <div className="px-2"><Logo /></div>
        <nav className="mt-8 space-y-1">
          {nav.map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button key={id} type="button" aria-current={active ? "page" : undefined} onClick={() => setTab(id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${active ? "bg-brand/15 text-brand-ink" : "text-white/60 hover:bg-white/5 hover:text-white"}`}>
                <Icon size={18} /> {label}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 px-2">
          {badge}
          <div className="flex items-center justify-between gap-2">
            <ThemeToggle />
            {!data.viewer.demo && <SignOutButton />}
          </div>
        </div>
      </aside>
      <Frame wide>
        <header className="flex items-center justify-between gap-3 py-4 lg:hidden">
          <Logo />
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <span className="hidden min-[420px]:inline">{badge}</span>
            {!data.viewer.demo && <SignOutButton />}
          </div>
        </header>
        <div className="lg:pt-8">
          {role === "owner" && tab === "dashboard" && <DashboardView />}
          {role === "owner" && tab === "members" && <MembersView />}
          {role === "owner" && tab === "store" && <StoreView />}
          {role === "owner" && tab === "payments" && <PaymentsView />}
          {role === "member" && <MemberView />}
        </div>
        <nav className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-[430px] -translate-x-1/2 grid-cols-4 border-t border-white/10 bg-surface-0/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
          {nav.map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button key={id} type="button" aria-current={active ? "page" : undefined} onClick={() => setTab(id)} className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold transition-colors ${active ? "text-brand-ink" : "text-white/40"}`}>
                <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${active ? "bg-brand/15" : ""}`}><Icon size={20} /></span>
                {label}
              </button>
            );
          })}
        </nav>
      </Frame>
    </div>
  );
}

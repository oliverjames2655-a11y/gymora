"use client";

import { useEffect } from "react";
import { CalendarDays, CircleUser, CreditCard, House, LayoutGrid, Store, Users } from "lucide-react";
import { SignOutButton } from "./SignOutButton";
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
            <button type="button" onClick={() => void refresh()} className="mt-4 rounded-2xl bg-[#d6ff3f] px-4 py-3 font-black text-black">Retry</button>
            <div className="mt-3"><SignOutButton /></div>
          </div>
        </div>
      </Frame>
    );
  }

  if (!data) return <Splash />;

  const nav = role === "owner" ? OWNER : MEMBER;

  return (
    <Frame>
      <header className="flex items-center justify-between py-4">
        <Logo />
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#d6ff3f]/50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-[#d6ff3f]">
            {data.mode === "supabase" ? "LIVE · SUPABASE" : "LOCAL · DEMO"}
          </span>
          {!data.viewer.demo && <SignOutButton />}
        </div>
      </header>
      {role === "owner" && tab === "dashboard" && <DashboardView />}
      {role === "owner" && tab === "members" && <MembersView />}
      {role === "owner" && tab === "store" && <StoreView />}
      {role === "owner" && tab === "payments" && <PaymentsView />}
      {role === "member" && <MemberView />}
      <nav className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-[430px] -translate-x-1/2 grid-cols-4 border-t border-white/10 bg-[#0b0d10]/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur">
        {nav.map(([id, label, Icon]) => {
          const active = tab === id;
          return (
            <button key={id} type="button" aria-current={active ? "page" : undefined} onClick={() => setTab(id)} className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold ${active ? "text-[#d6ff3f]" : "text-white/40"}`}>
              <Icon size={20} />
              {label}
            </button>
          );
        })}
      </nav>
    </Frame>
  );
}

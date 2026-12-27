"use client";

import { useEffect } from "react";
import { CalendarDays, CircleUser, Dumbbell, House, Settings, Store } from "lucide-react";
import { ADMIN_SCREENS, MAIN_SCREENS } from "@/lib/screens";
import { SignOutButton } from "./SignOutButton";
import { ThemeToggle } from "./ThemeToggle";
import { DashboardView } from "./DashboardView";
import { EntranceScan } from "./EntranceScan";
import { EntranceView } from "./EntranceView";
import { useGym } from "./GymProvider";
import { MemberView } from "./MemberView";
import { MembersView } from "./MembersView";
import { PaymentsView } from "./PaymentsView";
import { PermissionsView } from "./PermissionsView";
import { RoutinesView } from "./RoutinesView";
import { SettingsView } from "./SettingsView";
import { StoreView } from "./StoreView";
import { UsersView } from "./UsersView";
import { Frame, Logo, Splash } from "./ui";

const MEMBER = [
  { id: "home", label: "Home", Icon: House },
  { id: "workout", label: "Workout", Icon: Dumbbell },
  { id: "visits", label: "Visits", Icon: CalendarDays },
  { id: "store", label: "Store", Icon: Store },
  { id: "account", label: "Account", Icon: CircleUser },
];

export function GymApp() {
  const { data, error, role, can, tab, setTab, refresh } = useGym();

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

  const { locked } = data.viewer;
  const nav = role === "owner" ? MAIN_SCREENS.filter((screen) => can(screen.id)) : locked ? [] : MEMBER;
  const admin = ADMIN_SCREENS.filter((screen) => can(screen.id));
  const adminTab = admin.some((screen) => screen.id === tab);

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
          {[...nav, ...admin].map(({ id, label, Icon }) => {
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
            {admin.length > 0 && (
              <button type="button" aria-label={admin.map((screen) => screen.label).join(", ")} onClick={() => setTab(can("settings") ? "settings" : admin[0].id)} className={`grid h-9 w-9 place-items-center rounded-full border ${adminTab ? "border-brand/50 bg-brand/15 text-brand-ink" : "border-white/10 bg-white/[0.06] text-white/75"}`}>
                <Settings size={17} />
              </button>
            )}
            <ThemeToggle />
            <span className="hidden min-[420px]:inline">{badge}</span>
            {!data.viewer.demo && <SignOutButton />}
          </div>
        </header>
        <div className="lg:pt-8">
          {adminTab && (
            <div className="mb-4 flex flex-wrap gap-2 lg:hidden">
              {admin.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`rounded-2xl px-4 py-3 ${tab === id ? "bg-brand text-on-brand" : "bg-surface-5 text-white/75"}`}>
                  <span className="text-sm font-bold">{label}</span>
                </button>
              ))}
            </div>
          )}
          {role === "owner" && !tab && <p className="py-20 text-center text-sm text-white/55">No screens are switched on for your role yet. Ask the gym owner to turn them on in Permissions.</p>}
          {role === "owner" && tab === "entrance" && <EntranceView />}
          {role === "owner" && tab === "users" && <UsersView />}
          {role === "owner" && tab === "settings" && <SettingsView />}
          {role === "owner" && tab === "permissions" && <PermissionsView />}
          {role === "owner" && tab === "dashboard" && <DashboardView />}
          {role === "owner" && tab === "members" && <MembersView />}
          {role === "owner" && tab === "routines" && <RoutinesView />}
          {role === "owner" && tab === "store" && <StoreView />}
          {role === "owner" && tab === "payments" && <PaymentsView />}
          {role === "member" && (locked ? <EntranceScan /> : <MemberView />)}
        </div>
        {nav.length > 0 && <nav style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }} className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-[430px] -translate-x-1/2 border-t border-white/10 bg-surface-0/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
          {nav.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button key={id} type="button" aria-current={active ? "page" : undefined} onClick={() => setTab(id)} className={`flex flex-col items-center gap-1 py-1 font-semibold transition-colors ${active ? "text-brand-ink" : "text-white/40"}`}>
                <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${active ? "bg-brand/15" : ""}`}><Icon size={20} /></span>
                <span className="text-[11px]">{label}</span>
              </button>
            );
          })}
        </nav>}
      </Frame>
    </div>
  );
}

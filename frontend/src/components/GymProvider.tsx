"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { ApiError, loginPath, watchSignOut } from "@/lib/supabase";
import { Logo } from "./ui";
import { SignOutButton } from "./SignOutButton";
import type { ScreenId } from "@/lib/screens";
import type { AppState, MemberFilter, Role } from "@/lib/types";

type Toast = { text: string; tone: "ok" | "bad" };

type GymValue = {
  data: AppState | null;
  error: string | null;
  pending: boolean;
  isMember: boolean;
  isOwner: boolean;
  isTrainer: boolean;
  /** Whether this person's role has the screen switched on. */
  can: (screen: ScreenId) => boolean;
  role: Role;
  memberId: string | null;
  setMemberId: (id: string) => void;
  tab: string;
  setTab: (tab: string) => void;
  filter: MemberFilter;
  setFilter: (filter: MemberFilter) => void;
  refresh: () => Promise<void>;
  run: (fn: () => Promise<AppState>, success?: string) => Promise<boolean>;
};

const GymContext = createContext<GymValue | null>(null);
const STAFF_TABS = new Set(["dashboard", "members", "routines", "payments", "entrance", "users", "settings", "permissions"]);
const MEMBER_KEY = "gympulse-member";

export function GymProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [memberId, setMemberIdState] = useState<string | null>(null);
  const [tab, setTab] = useState("dashboard");
  const [filter, setFilter] = useState<MemberFilter>("all");
  const [pending, setPending] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [hydrated, setHydrated] = useState(false);
  useEffect(watchSignOut, []);

  const flash = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    setToast({ text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const next = await api.state();
      setData(next);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        window.location.replace(loginPath());
        return;
      }
      setError(err instanceof Error ? err.message : "Could not reach the API");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMemberIdState(window.localStorage.getItem(MEMBER_KEY));
      setHydrated(true);
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  // Phones bring back yesterday's page: load again, so a new day asks for a new scan and the desk sees who came.
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [refresh]);

  const selectedMemberId = data?.members.some((member) => member.id === memberId) ? memberId
    : data?.members.find((member) => member.status !== "expired")?.id ?? data?.members[0]?.id ?? null;

  useEffect(() => {
    if (!hydrated) return;
    if (selectedMemberId && data?.viewer.kind === "staff") window.localStorage.setItem(MEMBER_KEY, selectedMemberId);
  }, [data, hydrated, selectedMemberId]);

  const run = useCallback(async (fn: () => Promise<AppState>, success?: string) => {
    setPending(true);
    try {
      const next = await fn();
      setData(next);
      setError(null);
      if (success) {
        if (next.mail?.sent && !next.mail.error) flash(`${success}. Login emailed.`);
        else if (next.mail) flash(`${success}. ${next.mail.error}`, "bad");
        else flash(success);
      }
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        window.location.replace(loginPath());
        return false;
      }
      flash(err instanceof Error ? err.message : "Something went wrong", "bad");
      return false;
    } finally {
      setPending(false);
    }
  }, [flash]);

  const value = useMemo<GymValue>(() => {
    const isMember = data?.viewer?.kind === "member";
    const screens: string[] = data?.viewer.screens ?? [];
    const staffTab = screens.includes(tab) ? tab : screens[0] ?? "";
    return {
      data,
      error,
      pending,
      isMember,
      isOwner: data?.viewer.role === "owner",
      isTrainer: data?.viewer.role === "trainer",
      can: (screen) => screens.includes(screen),
      role: isMember ? "member" : "owner",
      memberId: isMember ? data!.viewer.memberId : selectedMemberId,
      setMemberId: setMemberIdState,
      tab: !isMember ? staffTab : STAFF_TABS.has(tab) ? "home" : tab,
      setTab,
      filter,
      setFilter,
      refresh,
      run,
    };
  }, [data, error, pending, selectedMemberId, tab, filter, refresh, run]);

  return (
    <GymContext.Provider value={value}>
      {data?.license?.blocked ? <LicenseBlocked status={data.license.status} gymName={data.license.gymName} onRetry={refresh} /> : children}
      {toast && (
        <div className={`fixed bottom-24 left-1/2 z-50 w-[min(100%-2rem,398px)] -translate-x-1/2 rounded-2xl px-4 py-3 text-center text-sm font-bold shadow-xl ${toast.tone === "bad" ? "bg-rose-500 text-[#fff]" : "bg-brand text-on-brand"}`}>
          {toast.text}
        </div>
      )}
    </GymContext.Provider>
  );
}

function LicenseBlocked({ status, gymName, onRetry }: { status: string; gymName: string; onRetry: () => Promise<void> }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-surface-0 px-6">
      <div className="w-full max-w-[380px] text-center">
        <div className="flex justify-center"><Logo /></div>
        <div className="mt-8 rounded-2xl border border-rose-400/30 bg-rose-400/[0.06] p-6">
          <p className="text-[11px] font-bold tracking-[0.16em] text-rose-300 uppercase">License {status}</p>
          <h1 className="mt-2 text-2xl font-black">{gymName} is paused</h1>
          <p className="mt-2 text-sm text-white/60">
            {status === "cancelled" ? "This gym's GymManagement license has been cancelled." : "This gym's GymManagement license is suspended, usually because of an unpaid invoice."} Contact GymManagement support to restore access.
          </p>
          <button type="button" onClick={() => void onRetry()} className="mt-5 w-full rounded-xl bg-brand py-3 text-sm font-black text-on-brand">Check again</button>
        </div>
        <div className="mt-4 flex items-center justify-center gap-3">
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

export function useGym() {
  const value = useContext(GymContext);
  if (!value) throw new Error("useGym must be used inside GymProvider");
  return value;
}

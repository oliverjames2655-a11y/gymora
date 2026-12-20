"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, loginPath, watchSignOut } from "@/lib/supabase";
import { setVendorActor, vendorApi } from "@/lib/vendor-api";
import type { Perm, VendorState } from "@/lib/vendor-types";

type Toast = { text: string; tone: "ok" | "bad" };

type VendorValue = {
  data: VendorState | null;
  error: string | null;
  pending: boolean;
  userId: string | null;
  setUserId: (id: string) => void;
  can: (perm: Perm) => boolean;
  refresh: () => Promise<void>;
  run: (fn: () => Promise<VendorState>, success?: string) => Promise<boolean>;
};

const VendorContext = createContext<VendorValue | null>(null);
const USER_KEY = "gympulse-vendor-user";

export function VendorProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<VendorState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [userId, setUserIdState] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | null>(null);
  useEffect(watchSignOut, []);

  const flash = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    setToast({ text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), tone === "bad" ? 9000 : 3200);
  }, []);

  const accept = useCallback((next: VendorState) => {
    setData(next);
    setError(null);
    setVendorActor(next.auth ? null : next.me.id);
    setUserIdState(next.me.id);
    if (!next.auth) window.localStorage.setItem(USER_KEY, next.me.id);
  }, []);

  const fail = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.replace(loginPath());
      return;
    }
    setError(err instanceof Error ? err.message : "Could not reach the API");
  }, []);

  const refresh = useCallback(async () => {
    try {
      accept(await vendorApi.state());
    } catch (err) {
      fail(err);
    }
  }, [accept, fail]);

  useEffect(() => {
    setVendorActor(window.localStorage.getItem(USER_KEY));
    vendorApi.state().then(accept, fail);
  }, [accept, fail]);

  const setUserId = useCallback((id: string) => {
    setVendorActor(id);
    void refresh();
  }, [refresh]);

  const run = useCallback(async (fn: () => Promise<VendorState>, success?: string) => {
    setPending(true);
    try {
      const next = await fn();
      accept(next);
      if (next.notice) flash(next.notice, "bad");
      else if (success) flash(success);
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
  }, [accept, flash]);

  const can = useCallback((perm: Perm) => Boolean(data?.me.perms.includes(perm)), [data]);

  const value = useMemo<VendorValue>(
    () => ({ data, error, pending, userId, setUserId, can, refresh, run }),
    [data, error, pending, userId, setUserId, can, refresh, run],
  );

  return (
    <VendorContext.Provider value={value}>
      {children}
      {toast && (
        <div role="status" className={`fixed right-6 bottom-6 z-[60] max-w-sm rounded-2xl px-4 py-3 text-sm font-bold shadow-xl ${toast.tone === "bad" ? "bg-rose-500 text-[#fff]" : "bg-brand text-on-brand"}`}>
          {toast.text}
        </div>
      )}
    </VendorContext.Provider>
  );
}

export function useVendor() {
  const value = useContext(VendorContext);
  if (!value) throw new Error("useVendor must be used inside VendorProvider");
  return value;
}

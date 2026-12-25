"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { authEnabled, loginPath, signOut, supabase } from "@/lib/supabase";
import { Logo } from "./ui";

function AuthSplash({ label }: { label: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-surface-0">
      <div className="flex flex-col items-center gap-3">
        <Logo />
        <p className="animate-pulse text-sm text-white/45">{label}</p>
      </div>
    </div>
  );
}

function sendTo(path: string) {
  if (`${window.location.pathname}${window.location.search}` === path) return;
  window.location.replace(path);
}

export function RequireAuth({ children, portal }: { children: ReactNode; portal: "gym" | "vendor" }) {
  const [ready, setReady] = useState(!authEnabled);

  useEffect(() => {
    if (!authEnabled) return;
    const sb = supabase();
    if (!sb) return;
    let cancelled = false;

    const kickOut = () => {
      if (cancelled) return;
      window.location.replace(loginPath());
    };

    const place = async () => {
      const { data, error } = await sb.auth.getUser();
      if (cancelled) return;
      if (error || !data.user) {
        kickOut();
        return;
      }
      try {
        const session = await api.session();
        if (cancelled) return;
        if (portal === "vendor") {
          if (session.auth && session.vendor) {
            setReady(true);
            return;
          }
          if (session.auth && (session.staff || session.member)) {
            sendTo(session.gymSlug ? `/${session.gymSlug}` : "/app");
            return;
          }
          await signOut();
          kickOut();
          return;
        }
        if (session.auth && (session.staff || session.member)) {
          setReady(true);
          return;
        }
        if (session.auth && session.vendor) {
          sendTo("/vendor");
          return;
        }
        await signOut();
        kickOut();
      } catch {
        kickOut();
      }
    };

    void place();

    const { data } = sb.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") kickOut();
      if ((event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") && !session) kickOut();
    });

    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [portal]);

  if (!ready) return <AuthSplash label="Checking session…" />;
  return children;
}

export function LoginSplash() {
  return <AuthSplash label="Opening your workspace…" />;
}

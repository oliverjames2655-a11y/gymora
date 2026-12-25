"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { gymSlugOf, loginDestination } from "@/lib/login-destination";
import { authEnabled, demoAvailable, signOut, supabase } from "@/lib/supabase";
import { BrandProvider } from "./BrandProvider";
import { LoginSplash } from "./RequireAuth";
import { ThemeToggle } from "./ThemeToggle";
import { Logo } from "./ui";

/** Signing in from a gym's address shows that gym's logo and colours. */
export function LoginScreen() {
  const next = useSearchParams().get("next");
  const path = next?.startsWith("/") && !next.startsWith("//") ? next.split(/[?#]/)[0] : "";
  return (
    <BrandProvider slug={gymSlugOf(path)} optional>
      <LoginForm next={next} />
    </BrandProvider>
  );
}

function LoginForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);
  const [checking, setChecking] = useState(authEnabled);

  useEffect(() => {
    if (authEnabled || !demoAvailable) return;
    let active = true;
    api.health().then((health) => { if (active) setDemo(health.auth === false); }, () => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!authEnabled) return;
    const sb = supabase();
    let active = true;
    if (!sb) {
      queueMicrotask(() => { if (active) setChecking(false); });
      return () => { active = false; };
    }
    sb.auth.getUser().then(async ({ data, error }) => {
      if (!active) return;
      if (error || !data.user) {
        setChecking(false);
        return;
      }
      try {
        const session = await api.session();
        const to = loginDestination(next, session);
        if (to) {
          router.replace(to);
          return;
        }
        await signOut();
      } catch {
        await signOut();
      }
      if (active) setChecking(false);
    }, () => {
      if (active) setChecking(false);
    });
    return () => { active = false; };
  }, [next, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const sb = supabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    try {
      const { error: signInError } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw new Error(signInError.code === "invalid_credentials" ? "Email or password is wrong." : signInError.message);
      const session = await api.session();
      const to = loginDestination(next, session);
      if (!to) {
        await signOut();
        throw new Error(session.auth
          ? "This account is not linked to a gym or to the vendor team yet. Ask your admin to add you."
          : "The backend is running in demo mode. Configure it for the same Supabase project.");
      }
      router.replace(to);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach the API.");
      setBusy(false);
    }
  };

  if (checking) return <LoginSplash />;

  return (
    <div className="relative grid min-h-dvh place-items-center bg-surface-0 px-5">
      <div className="absolute top-4 right-4"><ThemeToggle /></div>
      <div className="w-full max-w-[380px]">
        <div className="flex justify-center"><Logo /></div>
        <div className="mt-8 rounded-3xl border border-white/10 bg-surface-3 p-6">
          <h1 className="text-2xl font-black">Sign in</h1>
          <p className="mt-2 text-sm text-white/50">Use the email and password the gym gave you. Members, desk staff, and vendor each get their own login.</p>
          {authEnabled ? (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <label className="block text-sm text-white/60">
                Email
                <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-surface-1 px-4 py-3 text-white outline-none focus:border-brand/60" />
              </label>
              <label className="block text-sm text-white/60">
                Password
                <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-surface-1 px-4 py-3 text-white outline-none focus:border-brand/60" />
              </label>
              {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</p>}
              <button type="submit" disabled={busy} className="w-full rounded-2xl bg-brand py-3.5 font-black text-on-brand disabled:opacity-50">
                {busy ? "Signing in…" : "Sign in"}
              </button>
              <div className="flex flex-wrap justify-between gap-2 text-sm font-bold text-brand-ink">
                <Link href="/reset-password">Forgot password?</Link>
                <Link href="/signup">New gym? Sign up</Link>
              </div>
            </form>
          ) : (
            <div className="mt-3 space-y-4 text-sm text-white/60">
              <p>{demo ? "Sign-in is off in local demo mode." : "Sign-in is unavailable. The frontend needs the Supabase project URL and publishable key."}</p>
              {demo && <div className="flex gap-3">
                <Link href="/app" className="rounded-xl bg-brand px-4 py-2.5 font-black text-on-brand">Gym app</Link>
                <Link href="/vendor" className="rounded-xl border border-white/15 px-4 py-2.5 font-bold text-white">Vendor console</Link>
              </div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

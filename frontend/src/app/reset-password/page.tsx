"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/ui";
import { authEnabled, supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const [recovery, setRecovery] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    const listener = supabase()?.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) setRecovery(true);
    });
    return () => listener?.data.subscription.unsubscribe();
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center bg-[#0b0d10] px-5">
      <div className="w-full max-w-[380px]">
        <div className="flex justify-center"><Logo /></div>
        <div className="mt-8 rounded-3xl border border-white/10 bg-[#17191f] p-6">
          <h1 className="text-2xl font-black">Reset password</h1>
          {authEnabled && !updated && <form className="mt-5 space-y-4" onSubmit={async (event) => {
            event.preventDefault();
            const client = supabase();
            if (!client) return;
            setBusy(true);
            setNotice("");
            setError("");
            try {
              if (recovery) {
                const { error: failure } = await client.auth.updateUser({ password: value });
                if (failure) throw failure;
                setUpdated(true);
                await client.auth.signOut({ scope: "local" });
                setNotice("Password updated. You can now sign in with your new password.");
              } else {
                const { error: failure } = await client.auth.resetPasswordForEmail(value.trim(), { redirectTo: `${window.location.origin}/reset-password` });
                if (failure && failure.status !== 404) throw failure;
                setNotice("If the account exists, a reset link will be sent. Open it in this same browser.");
              }
            } catch {
              setError("Could not complete the reset. Try again or request a new link.");
            } finally {
              setBusy(false);
            }
          }}>
            <label className="block text-sm text-white/60">
              {recovery ? "New password" : "Email"}
              <input key={String(recovery)} name={recovery ? "password" : "email"} type={recovery ? "password" : "email"} autoComplete={recovery ? "new-password" : "email"} required minLength={recovery ? 8 : undefined} onChange={(event) => setValue(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-[#0f1115] px-4 py-3 text-white" />
            </label>
            <button type="submit" disabled={busy} className="w-full rounded-2xl bg-[#d6ff3f] py-3.5 font-black text-black disabled:opacity-50">{busy ? "Please wait…" : recovery ? "Set password" : "Send reset link"}</button>
          </form>}
          {!authEnabled && <p className="mt-3 text-sm text-white/60">Password recovery is unavailable until Supabase is configured.</p>}
          {notice && <p role="status" className="mt-3 text-sm text-white/70">{notice}</p>}
          {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
          <Link href="/login" className="mt-4 inline-block text-sm font-bold text-[#d6ff3f]">Back to sign in</Link>
        </div>
      </div>
    </main>
  );
}

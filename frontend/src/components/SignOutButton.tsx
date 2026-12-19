"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { authEnabled, loginPath, signOut } from "@/lib/supabase";

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!authEnabled) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} onClick={async () => {
        setBusy(true);
        setError(false);
        try {
          await signOut();
          window.location.replace(loginPath());
        } catch {
          setError(true);
          setBusy(false);
        }
      }} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-2.5 py-2 text-xs font-bold text-white/75 hover:bg-white/10 disabled:opacity-50">
        <LogOut size={14} /> Sign out
      </button>
      {error && <span role="alert" className="text-xs text-rose-300">Sign-out failed. Try again.</span>}
    </span>
  );
}

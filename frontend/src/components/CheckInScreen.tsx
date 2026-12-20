"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useGym } from "@/components/GymProvider";
import { useGymHref } from "@/components/BrandProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, Frame, Logo, Splash } from "@/components/ui";

export function CheckInScreen() {
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  const gymHref = useGymHref();
  const { data, error, memberId, setMemberId, pending, run, isMember } = useGym();
  const [done, setDone] = useState(false);
  if (error && !data) return <Frame>
    <p role="alert" className="pt-6">{error}</p>
    <Link href={gymHref()} className="mt-4 inline-block text-brand-ink">Back to the gym app</Link>
  </Frame>;
  if (!data) return <Splash />;
  const member = data.members.find((item) => item.id === memberId) ?? null;

  return (
    <Frame>
      <header className="flex items-center justify-between gap-3 py-4"><Logo /><ThemeToggle /></header>
      <h1 className="text-3xl font-black">Check in</h1>
      <p className="mt-1 text-sm text-white/50">{code ? "Gate code received." : "This page needs a code from the gate screen."}</p>
      {!code && <Link href={gymHref("/gate")} className="mt-4 inline-block font-bold text-brand-ink">Open the gate screen</Link>}
      {code && (
        <>
          <label className={`mt-5 block text-sm text-white/50 ${isMember ? "hidden" : ""}`}>
            Who is checking in?
            <select value={member?.id ?? ""} onChange={(event) => setMemberId(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-surface-4 px-4 py-3 font-semibold text-white outline-none">
              {data.members.filter((item) => item.status !== "expired").map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
          {member && (
            <div className="mt-4 flex items-center gap-3">
              <Avatar initials={member.initials} color={member.color} />
              <div>
                <p className="font-bold">{member.name}</p>
                <p className="text-sm text-white/45">{member.planLabel}</p>
              </div>
            </div>
          )}
          <button
            type="button"
            disabled={!member || pending || done}
            onClick={async () => {
              if (!member) return;
              const ok = await run(() => api.checkIn(member.id, { source: "qr", code }), `${member.firstName} checked in`);
              if (ok) setDone(true);
            }}
            className="mt-6 w-full rounded-2xl bg-brand py-4 font-black text-on-brand disabled:opacity-40"
          >
            {done ? "You're in" : "Check in now"}
          </button>
          <Link href={gymHref()} className="mt-4 block text-center text-sm text-white/50">Back to the app</Link>
        </>
      )}
    </Frame>
  );
}

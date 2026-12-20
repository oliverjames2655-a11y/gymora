"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { QrCode } from "lucide-react";
import { api } from "@/lib/api";
import { clock, timeOf } from "@/lib/format";
import { useGym } from "@/components/GymProvider";
import { useGymHref } from "@/components/BrandProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, Logo, Splash } from "@/components/ui";

export function GateScreen() {
  const { data, error, isMember, refresh } = useGym();
  const gymHref = useGymHref();
  const canShowGate = Boolean(data) && !isMember && !error;
  const [gate, setGate] = useState<{ code: string; secondsLeft: number; windowSeconds: number } | null>(null);
  const [origin, setOrigin] = useState("");
  const [now, setNow] = useState("");

  useEffect(() => {
    if (!canShowGate) return;
    const pull = () => api.gate().then((next) => {
      setOrigin(window.location.origin);
      setGate(next);
    }).catch(() => setGate(null));
    void pull();
    const timer = window.setInterval(() => {
      setNow(clock());
      setGate((current) => {
        if (!current || current.secondsLeft <= 1) {
          void pull();
          return current;
        }
        return { ...current, secondsLeft: current.secondsLeft - 1 };
      });
    }, 1000);
    const sync = window.setInterval(() => void refresh(), 8000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(sync);
    };
  }, [canShowGate, refresh]);

  if (error || isMember) return <div className="p-6 text-center">
    <p role="alert">{error || "Only gym staff can open the gate screen."}</p>
    <Link href={gymHref()} className="mt-4 inline-block text-brand-ink">Back to the gym app</Link>
  </div>;
  if (!data) return <Splash />;
  const url = gate && origin ? `${origin}${gymHref("/check-in")}?code=${gate.code}` : "";
  const today = data.todayCheckins
    .map((checkin) => ({ checkin, member: data.members.find((member) => member.id === checkin.memberId) }))
    .filter((row) => row.member);

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-surface-0 px-4 pb-10">
      <header className="flex items-center justify-between py-4">
        <Link href={gymHref()} aria-label="Gym app home"><Logo /></Link>
        <div className="flex shrink-0 items-center gap-2"><p className="max-w-[110px] text-right text-xs text-white/50">{now}</p><ThemeToggle /></div>
      </header>
      <div className="mt-4 text-center">
        <h1 className="flex items-center justify-center gap-2 text-3xl font-black"><QrCode className="text-brand-ink" /> Scan to check in</h1>
        <p className="mt-2 text-sm text-white/55">Open your phone camera and point it at the code.</p>
      </div>
      <div className="mt-6 grid place-items-center">
        <div className="rounded-3xl bg-[#fff] p-4">
          {url ? <QRCodeSVG value={url} size={240} /> : <div className="h-[240px] w-[240px] animate-pulse bg-neutral-200" />}
        </div>
      </div>
      {gate && (
        <div className="mt-4 flex items-center justify-center gap-3">
          <div
            className="grid h-12 w-12 place-items-center rounded-full"
            style={{ background: `conic-gradient(var(--brand) ${(gate.secondsLeft / gate.windowSeconds) * 100}%, var(--surface-6) 0)` }}
          >
            <div className="h-9 w-9 rounded-full bg-surface-0" />
          </div>
          <p><span className="text-2xl font-black">{gate.secondsLeft}s</span> <span className="block text-xs text-white/45">until a new code</span></p>
        </div>
      )}
      {url && <p className="mt-3 text-center text-xs text-white/35">On this computer, open the check-in page from the code link.</p>}
      <Link href={gymHref()} className="mt-4 block text-center text-sm font-semibold text-brand-ink">Back to owner dashboard</Link>
      <section className="mt-6 rounded-3xl border border-white/10 bg-surface-3 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold tracking-[0.16em] text-white/45 uppercase">Checked in today</h2>
          <p className="text-3xl font-black">{today.length}</p>
        </div>
        <div className="divide-y divide-white/8">
          {today.length === 0 && <p className="text-sm text-white/40">Waiting for the first check-in.</p>}
          {today.map(({ member, checkin }) => (
            <div key={`${member!.id}-${checkin.at}`} className="flex items-center gap-3 py-2.5">
              <Avatar initials={member!.initials} color={member!.color} size={34} />
              <p className="flex-1 font-semibold">{member!.name}</p>
              <p className="text-sm text-white/45">{timeOf(checkin.at)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

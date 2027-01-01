"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheckBig, MapPin, QrCode } from "lucide-react";
import { api } from "@/lib/api";
import { timeOf } from "@/lib/format";
import { currentPosition, type Position } from "@/lib/location";
import { ApiError } from "@/lib/supabase";
import type { Member } from "@/lib/types";
import { useGym } from "./GymProvider";
import { QrScanner } from "./QrScanner";
import { Sheet } from "./ui";

type Problem = { title: string; detail?: string };
const AWAY = "You are not at the gym";

/** Today's attendance: a button that opens the camera until the member has scanned the entrance QR at the gym. */
export function AttendanceCircle({ member, initialCode }: { member: Member; /** From the phone's own camera, which opened this page. */ initialCode?: string }) {
  const { data, run } = useGym();
  const [scanning, setScanning] = useState(false);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const started = useRef(false);

  const check = async (code: string) => {
    setScanning(false);
    setChecking(true);
    let position: Position;
    try {
      position = await currentPosition();
    } catch (error) {
      setChecking(false);
      setProblem({ title: AWAY, detail: (error as Error).message });
      return;
    }
    await run(async () => {
      try {
        return await api.checkIn(member.id, { code, position });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) throw error;
        const title = error instanceof Error ? error.message : "Something went wrong";
        setProblem({ title, detail: title === AWAY ? "Go to the gym entrance and scan the QR code there." : undefined });
        return data!;
      }
    });
    setChecking(false);
  };

  useEffect(() => {
    if (!initialCode || started.current) return;
    started.current = true;
    const timer = window.setTimeout(() => void check(initialCode), 0);
    return () => {
      window.clearTimeout(timer);
      started.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for the code in the address
  }, [initialCode]);

  if (!data) return null;
  if (member.checkedInToday) {
    return (
      <div className="grid place-items-center py-2">
        <div role="status" className="grid h-56 w-56 place-items-center rounded-full bg-brand text-center text-on-brand">
          <div className="px-6">
            <CircleCheckBig size={36} className="mx-auto mb-2" />
            <p className="text-2xl leading-tight font-black">Attendance marked</p>
            <p className="text-sm font-semibold">at {timeOf(member.lastVisitAt!)}</p>
          </div>
        </div>
      </div>
    );
  }
  if (!data.gym.entranceReady) {
    return (
      <>
        <div className="grid place-items-center py-2">
          <div className="grid h-56 w-56 place-items-center rounded-full border-4 border-white/10 px-6 text-center"><p className="text-2xl leading-tight font-black">Not checked in today</p></div>
        </div>
        <p className="text-center text-sm text-white/50">Your gym has not finished setting up its entrance QR. Check in at the front desk.</p>
      </>
    );
  }
  return (
    <>
      <div className="grid place-items-center py-3">
        <button type="button" disabled={checking} onClick={() => setScanning(true)} className="group relative grid h-56 w-56 place-items-center rounded-full">
          <span aria-hidden className="absolute inset-8 rounded-full bg-brand/40 motion-safe:animate-ping" style={{ animationDuration: "2.4s" }} />
          <span aria-hidden className="absolute inset-0 rounded-full border-4 border-brand bg-surface-3 shadow-[0_0_48px_-8px_var(--brand)] transition-transform group-active:scale-95" />
          <span className="relative grid place-items-center">
            <span className="relative grid h-24 w-24 place-items-center">
              {["top-0 left-0 rounded-tl-xl border-t-4 border-l-4", "top-0 right-0 rounded-tr-xl border-t-4 border-r-4", "bottom-0 left-0 rounded-bl-xl border-b-4 border-l-4", "right-0 bottom-0 rounded-br-xl border-r-4 border-b-4"].map((corner) => (
                <span key={corner} aria-hidden className={`absolute h-6 w-6 border-brand ${corner}`} />
              ))}
              <QrCode size={60} strokeWidth={1.6} className={checking ? "animate-pulse text-white/40" : "text-white/90"} />
            </span>
            <span className="mt-3 text-xl font-black">{checking ? "Checking…" : "Tap to scan"}</span>
            <span className="text-xs text-white/55">{checking ? "Finding your location" : "Mark today's attendance"}</span>
          </span>
        </button>
      </div>
      <p role="status" className="sr-only">{checking ? "Checking your location" : ""}</p>
      <p className="flex items-center justify-center gap-1.5 text-center text-sm text-white/50"><MapPin size={15} className="shrink-0" /> Scan the QR at the gym entrance, with location on</p>

      {scanning && <QrScanner hint="Point the camera at the QR code. It scans by itself." onCode={(code) => void check(code)} onClose={() => setScanning(false)} />}
      {problem && (
        <div className="text-left"><Sheet title={problem.title} onClose={() => setProblem(null)}>
          {problem.detail && <p className="text-white/65">{problem.detail}</p>}
          <button type="button" autoFocus onClick={() => setProblem(null)} className="mt-5 w-full rounded-2xl bg-brand py-3.5 text-on-brand"><span className="font-black">OK</span></button>
        </Sheet></div>
      )}
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, QrCode, ScanLine } from "lucide-react";
import { api } from "@/lib/api";
import { waLink } from "@/lib/format";
import { currentPosition, type Position } from "@/lib/location";
import { ApiError } from "@/lib/supabase";
import { useGym } from "./GymProvider";
import { QrScanner } from "./QrScanner";
import { Sheet } from "./ui";

type Problem = { title: string; detail?: string };
const AWAY = "You are not at the gym";

/** All a member sees until today's check-in: scan the entrance QR at the gym, and the portal opens. */
export function EntranceScan({ initialCode }: { /** From the phone's own camera, which opened this page. */ initialCode?: string }) {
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
        return await api.checkIn(data!.viewer.memberId!, { code, position });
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
  const { firstName } = data.viewer;
  return (
    <div className="mx-auto max-w-[430px] pt-4 text-center lg:pt-16">
      <p className="text-white/55">Assalam o Alaikum{firstName ? "," : ""}</p>
      {firstName && <h1 className="text-4xl font-black">{firstName}</h1>}
      <button type="button" disabled={checking} onClick={() => setScanning(true)} className="group mt-8 block w-full rounded-[2rem] border border-brand/40 bg-surface-3 p-6 disabled:opacity-70">
        <span className="relative mx-auto grid h-48 w-48 place-items-center">
          {["top-0 left-0 rounded-tl-3xl border-t-4 border-l-4", "top-0 right-0 rounded-tr-3xl border-t-4 border-r-4", "bottom-0 left-0 rounded-bl-3xl border-b-4 border-l-4", "right-0 bottom-0 rounded-br-3xl border-r-4 border-b-4"].map((corner) => (
            <span key={corner} aria-hidden className={`absolute h-12 w-12 border-brand ${corner}`} />
          ))}
          <QrCode size={112} strokeWidth={1.4} className={checking ? "animate-pulse text-white/40" : "text-white/85"} />
        </span>
        <span className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-brand py-4 text-on-brand transition-transform group-active:scale-[0.98]">
          <ScanLine size={20} /> <span className="text-lg font-black">{checking ? "Checking your location…" : "Scan entrance QR"}</span>
        </span>
      </button>
      <p role="status" className="sr-only">{checking ? "Checking your location" : ""}</p>
      <p className="mt-5 text-sm text-white/60">Scan the QR code at the gym entrance. Your attendance is marked and the app opens for today.</p>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-white/45"><MapPin size={15} /> Keep your location on. We only check that you are at the gym.</p>
      {data.gym.deskPhone && <a href={waLink(data.gym.deskPhone, "Assalam o Alaikum!")} target="_blank" rel="noreferrer" className="mt-5 inline-block text-sm font-semibold text-brand-ink">Need help? WhatsApp the front desk</a>}

      {scanning && <QrScanner hint="Point the camera at the QR code. It scans by itself." onCode={(code) => void check(code)} onClose={() => setScanning(false)} />}
      {problem && (
        <div className="text-left"><Sheet title={problem.title} onClose={() => setProblem(null)}>
          {problem.detail && <p className="text-white/65">{problem.detail}</p>}
          <button type="button" autoFocus onClick={() => setProblem(null)} className="mt-5 w-full rounded-2xl bg-brand py-3.5 text-on-brand"><span className="font-black">OK</span></button>
        </Sheet></div>
      )}
    </div>
  );
}

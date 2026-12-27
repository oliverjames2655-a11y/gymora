"use client";

import { useRef, useState } from "react";
import { Download, Lock, LockOpen, MapPin, ScanLine } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { api } from "@/lib/api";
import { visitLabel } from "@/lib/format";
import { useGymHref } from "./BrandProvider";
import { useGym } from "./GymProvider";
import { QrScanner } from "./QrScanner";
import { Card } from "./ui";

/** The owner scans the QR stuck at the entrance to make it the active one. It then stays locked until they unlock it. */
export function EntranceView() {
  const { data, pending, run, setTab, can } = useGym();
  const [scanning, setScanning] = useState(false);
  if (!data) return null;
  const { entrance, location } = data.gym;
  const locked = Boolean(entrance?.locked);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-4xl font-black tracking-tight">Entrance QR</h1>
        <p className="text-white/50">Members scan this code at the gym to mark attendance</p>
      </div>
      {!location && (
        <Card className="flex flex-wrap items-center gap-3 border-amber-400/40 p-4">
          <MapPin size={18} className="shrink-0 text-amber-300" />
          <p className="min-w-0 flex-1 text-sm">Set the gym&apos;s location too. Members are asked to scan only after both are done.</p>
          {can("settings") && <button type="button" onClick={() => setTab("settings")} className="rounded-xl bg-surface-6 px-4 py-2"><span className="text-sm font-bold">Open Settings</span></button>}
        </Card>
      )}
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <Card className="p-5 text-center lg:p-8">
          <span className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${locked ? "bg-emerald-400/15 text-emerald-300" : "bg-amber-400/15 text-amber-300"}`}>
            {locked ? <Lock size={34} /> : <LockOpen size={34} />}
          </span>
          <h2 className="mt-4 text-xl font-black">{locked ? "Locked and active" : entrance ? "Unlocked" : "No QR code yet"}</h2>
          <p className="mt-1 text-sm text-white/55">
            {locked
              ? "The same code works every day. No other code can be scanned here until you unlock."
              : entrance
                ? "Scan a new code to replace the old one. The old one keeps working until then."
                : "Stick a printed QR code at the entrance, then scan it here."}
          </p>
          {entrance && <p className="mt-2 text-xs text-white/40">Scanned {visitLabel(entrance.setAt, data.today)}</p>}
          <div className="mt-5 grid gap-2">
            {!locked && <button type="button" disabled={pending} onClick={() => setScanning(true)} className="flex items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-on-brand disabled:opacity-40"><ScanLine size={18} /> <span className="font-black">Scan QR code</span></button>}
            {entrance && (
              <button type="button" disabled={pending} onClick={() => run(() => api.saveEntrance({ locked: !locked }), locked ? "Unlocked. Scan the new code" : "Locked")} className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 py-3.5 disabled:opacity-40">
                {locked ? <LockOpen size={18} /> : <Lock size={18} />} <span className="font-bold">{locked ? "Unlock to scan a new code" : "Keep the old code and lock"}</span>
              </button>
            )}
          </div>
        </Card>
        {!locked && <NewCode />}
      </div>
      {scanning && (
        <QrScanner
          hint="Point the camera at the QR code for your entrance."
          onClose={() => setScanning(false)}
          onCode={(code) => {
            setScanning(false);
            void run(() => api.saveEntrance({ code }), "Entrance QR saved and locked");
          }}
        />
      )}
    </div>
  );
}

/** For a gym without a printed code. It only becomes active when the owner scans it. */
function NewCode() {
  const gymHref = useGymHref();
  const box = useRef<HTMLDivElement>(null);
  const [value] = useState(() => `${window.location.origin}${gymHref("/check-in")}?code=${Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join("")}`);
  const download = () => {
    const link = document.createElement("a");
    link.href = box.current!.querySelector("canvas")!.toDataURL("image/png");
    link.download = "entrance-qr.png";
    link.click();
  };
  return (
    <Card className="p-5 text-center lg:p-8">
      <h2 className="text-lg font-black">Need a QR code to print?</h2>
      <p className="mt-1 text-sm text-white/55">Download this one, print it, stick it at the entrance, then scan the print. You get a different one each time you open this page.</p>
      <div ref={box} className="mx-auto mt-4 w-fit rounded-2xl bg-[#fff] p-3">
        <QRCodeCanvas value={value} size={1024} marginSize={4} style={{ width: 176, height: 176 }} />
      </div>
      <button type="button" onClick={download} className="mx-auto mt-4 flex items-center gap-2 rounded-2xl bg-white/10 px-5 py-3"><Download size={18} /> <span className="font-bold">Download to print</span></button>
    </Card>
  );
}

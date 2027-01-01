"use client";

import { useRef, useState } from "react";
import { Download, MapPin, Printer, QrCode } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { api } from "@/lib/api";
import { visitLabel } from "@/lib/format";
import { useGymHref } from "./BrandProvider";
import { useGym } from "./GymProvider";
import { Card } from "./ui";

/** The owner makes the entrance QR here and prints it. It is active at once and works until they make another one. */
export function EntranceView() {
  const { data, pending, run, setTab, can } = useGym();
  const gymHref = useGymHref();
  const box = useRef<HTMLDivElement>(null);
  const [replacing, setReplacing] = useState(false);
  if (!data) return null;
  const { entrance, location, name } = data.gym;

  const picture = () => box.current!.querySelector("canvas")!.toDataURL("image/png");
  const generate = async () => {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (await run(() => api.saveEntrance({ code: `${window.location.origin}${gymHref("/check-in")}?code=${id}` }), "QR code is active. Print it now")) setReplacing(false);
  };
  const download = () => {
    const link = document.createElement("a");
    link.href = picture();
    link.download = "entrance-qr.png";
    link.click();
  };
  const print = () => {
    const page = window.open("", "_blank");
    if (!page) return download();
    page.document.title = `${name} entrance QR`;
    page.document.body.style.cssText = "margin:0;padding:40px;text-align:center;font-family:sans-serif";
    const title = page.document.createElement("h1");
    title.textContent = name;
    const image = page.document.createElement("img");
    image.style.cssText = "width:min(100%,14cm)";
    image.onload = () => page.print();
    image.src = picture();
    const hint = page.document.createElement("p");
    hint.style.fontSize = "24px";
    hint.textContent = "Scan to mark your attendance";
    page.document.body.append(title, image, hint);
  };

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
      <Card className="mx-auto max-w-xl p-5 text-center lg:p-8">
        {entrance ? (
          <>
            <div ref={box} className="mx-auto w-fit rounded-2xl bg-[#fff] p-3">
              <QRCodeCanvas value={entrance.code} size={1024} marginSize={4} style={{ width: 220, height: 220 }} />
            </div>
            <h2 className="mt-4 text-xl font-black">This QR code is active</h2>
            <p className="mt-1 text-sm text-white/55">Print it and stick it at the entrance. The same code works every day.</p>
            <p className="mt-2 text-xs text-white/40">Made {visitLabel(entrance.setAt, data.today)}</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={print} className="flex items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-on-brand"><Printer size={18} /> <span className="font-black">Print</span></button>
              <button type="button" onClick={download} className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 py-3.5"><Download size={18} /> <span className="font-bold">Download</span></button>
            </div>
            {replacing ? (
              <div role="alert" className="mt-4 rounded-2xl border border-amber-400/40 p-4">
                <p className="text-sm">The printed code at your entrance will stop working. You will have to print the new one.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setReplacing(false)} className="rounded-xl bg-white/10 py-3"><span className="text-sm font-bold">Keep this one</span></button>
                  <button type="button" disabled={pending} onClick={() => void generate()} className="rounded-xl bg-amber-400 py-3 text-[#111] disabled:opacity-40"><span className="text-sm font-black">Yes, make a new one</span></button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setReplacing(true)} className="mt-4 px-4 py-2 text-white/55"><span className="text-sm font-semibold">Generate a new QR code</span></button>
            )}
          </>
        ) : (
          <>
            <QrCode size={56} className="mx-auto text-white/40" />
            <h2 className="mt-4 text-xl font-black">No QR code yet</h2>
            <p className="mt-1 text-sm text-white/55">Generate one, print it and stick it at the entrance.</p>
            <button type="button" disabled={pending} onClick={() => void generate()} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-on-brand disabled:opacity-40"><QrCode size={18} /> <span className="font-black">Generate QR code</span></button>
          </>
        )}
      </Card>
    </div>
  );
}

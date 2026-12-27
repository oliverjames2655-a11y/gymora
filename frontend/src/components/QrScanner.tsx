"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { X } from "lucide-react";

function cameraProblem(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return "The camera is blocked. Allow the camera for this site in your browser settings, then try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera found on this device.";
  if (name === "NotReadableError") return "Another app is using the camera. Close it and try again.";
  return "The camera could not open. Try again in Chrome or Safari.";
}

/** Full-screen camera that reads the first QR code it sees, on its own, and reports it once. */
export function QrScanner({ hint, onCode, onClose }: { hint: string; onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const report = useRef(onCode);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    report.current = onCode;
  }, [onCode]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let closed = false;
    const stop = () => {
      closed = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    const start = async () => {
      try {
        // navigator.mediaDevices is missing on plain http, except on localhost.
        const opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1280 } } });
        stream = opened;
        const view = video.current;
        if (closed || !view) return stop();
        view.srcObject = opened;
        await view.play();
        const canvas = document.createElement("canvas");
        const pen = canvas.getContext("2d", { willReadFrequently: true });
        if (closed || !pen) return;
        timer = window.setInterval(() => {
          if (!view.videoWidth) return;
          const scale = Math.min(1, 720 / Math.max(view.videoWidth, view.videoHeight));
          canvas.width = Math.round(view.videoWidth * scale);
          canvas.height = Math.round(view.videoHeight * scale);
          pen.drawImage(view, 0, 0, canvas.width, canvas.height);
          const text = jsQR(pen.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data.trim();
          if (!text) return;
          stop();
          report.current(text);
        }, 150);
      } catch (error) {
        if (!closed) setProblem(cameraProblem(error));
      }
    };
    void start();
    return stop;
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Scan QR code" className="fixed inset-0 z-50 overflow-hidden bg-[#000] text-[#fff]">
      <video ref={video} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
      <button type="button" autoFocus aria-label="Close camera" onClick={onClose} className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-[#000]/60"><X size={22} /></button>
      {problem ? (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-[#000] px-8 text-center">
          <div>
            <p className="font-semibold">{problem}</p>
            <button type="button" onClick={onClose} className="mt-5 rounded-2xl bg-brand px-6 py-3 text-on-brand"><span className="font-black">Go back</span></button>
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-6 px-6 text-center">
          <div className="relative h-64 w-64 rounded-[2rem] shadow-[0_0_0_100vmax_rgba(0,0,0,0.55)]">
            <span className="absolute inset-0 rounded-[2rem] border-4 border-brand" />
            <span className="absolute inset-x-5 top-1/2 h-0.5 animate-pulse bg-brand" />
          </div>
          <p className="relative max-w-xs font-semibold">{hint}</p>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Download, Rotate3d, Share2, Video, X } from "lucide-react";
import { api } from "@/lib/api";
import { createBodyScene, placeLabels, TURN, type BodyScene, type Spot } from "@/lib/body-scene";
import { PRODUCT } from "@/lib/company";
import { muscleLabel } from "@/lib/muscles";
import { initials, type Brand } from "@/lib/theme";
import type { Member, MuscleId, RoutineDay } from "@/lib/types";
import { useBrand } from "./BrandProvider";

// A story is 9:16. The apps lay their own buttons over the top and bottom, so nothing important goes there.
const WIDTH = 1080;
const HEIGHT = 1920;
const BODY = { top: 470, height: 960 };
const SPIN = 6000; // milliseconds for one full turn in the video

/** WhatsApp and Instagram take H.264 in MP4; browsers that can only record WebM get the photo alone. */
const videoType = () => (typeof MediaRecorder === "undefined" ? undefined : ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1.4D0028", "video/mp4;codecs=avc1.42E028"].find((type) => MediaRecorder.isTypeSupported(type)));

type Stats = { value: string; label: string }[];
type Card = { brand: Brand; logo: HTMLImageElement | null; title: string; kicker: string; parts: MuscleId[]; stats: Stats };

function draw(target: HTMLCanvasElement, body: HTMLCanvasElement, spots: Spot[], { brand, logo, title, kicker, parts, stats }: Card) {
  const ctx = target.getContext("2d")!;
  const page = getComputedStyle(document.body);
  const colour = page.getPropertyValue("--brand").trim();
  const onColour = page.getPropertyValue("--on-brand").trim();
  const middle = WIDTH / 2;
  /** Writes one line, made smaller until it fits. */
  const write = (text: string, x: number, y: number, size: number, weight: number, fill: string, room = WIDTH - 140) => {
    ctx.fillStyle = fill;
    ctx.font = `${weight} ${size}px ${page.fontFamily}`;
    const wide = ctx.measureText(text).width;
    if (wide > room) ctx.font = `${weight} ${Math.floor((size * room) / wide)}px ${page.fontFamily}`;
    ctx.fillText(text, x, y);
  };
  const box = (x: number, y: number, width: number, height: number, radius: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  };
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  ctx.fillStyle = "#0b0d10";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (const [x, y, radius, fill, alpha] of [[150, 60, 900, colour, 0.3], [WIDTH, 300, 800, brand.secondaryColor, 0.22], [middle, 960, 640, "#ffffff", 0.1]] as const) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, fill);
    glow.addColorStop(1, "transparent");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  ctx.globalAlpha = 1;

  // The gym: logo and name as one centred row.
  ctx.font = `900 60px ${page.fontFamily}`;
  const nameWidth = Math.min(ctx.measureText(brand.name).width, 760);
  const left = middle - (nameWidth + 112) / 2;
  ctx.save();
  box(left, 194, 88, 88, 22);
  ctx.clip();
  if (logo) {
    const scale = Math.min(88 / logo.width, 88 / logo.height);
    ctx.drawImage(logo, left + 44 - (logo.width * scale) / 2, 238 - (logo.height * scale) / 2, logo.width * scale, logo.height * scale);
  } else {
    ctx.fillStyle = colour;
    ctx.fillRect(left, 194, 88, 88);
    write(initials(brand.name), left + 44, 240, 38, 900, onColour);
  }
  ctx.restore();
  write(brand.name, left + 112 + nameWidth / 2, 240, 60, 900, "#ffffff", 760);

  write(kicker, middle, 340, 34, 700, colour);
  write(title, middle, 412, 84, 900, "#ffffff");

  ctx.drawImage(body, 0, BODY.top, WIDTH, BODY.height);
  ctx.lineWidth = 4;
  for (const { id, x, y, left: onLeft, top } of placeLabels(spots, WIDTH, BODY.height, 82)) {
    const text = muscleLabel(id);
    ctx.font = `800 34px ${page.fontFamily}`;
    const width = ctx.measureText(text).width + 56;
    const start = onLeft ? 50 : WIDTH - 50 - width;
    const edge = onLeft ? start + width : start;
    ctx.strokeStyle = "#f43f5e";
    ctx.beginPath();
    ctx.moveTo(edge, BODY.top + top);
    ctx.lineTo(edge + (onLeft ? 24 : -24), BODY.top + top);
    ctx.lineTo(x, BODY.top + y);
    ctx.stroke();
    box(start, BODY.top + top - 33, width, 66, 33);
    ctx.fillStyle = "#e11d48";
    ctx.fill();
    write(text, start + width / 2, BODY.top + top + 2, 34, 800, "#ffffff");
  }

  if (parts.length) write(parts.map(muscleLabel).join("  ·  "), middle, 1478, 46, 800, "#ffffff");
  const wide = (WIDTH - 140 - (stats.length - 1) * 24) / stats.length;
  stats.forEach(({ value, label }, index) => {
    const x = 70 + index * (wide + 24);
    box(x, 1524, wide, 148, 32);
    ctx.fillStyle = index ? "rgba(255,255,255,0.09)" : colour;
    ctx.fill();
    write(value, x + wide / 2, 1580, 64, 900, index ? "#ffffff" : onColour, wide - 40);
    write(label, x + wide / 2, 1636, 28, 700, index ? "rgba(255,255,255,0.65)" : onColour, wide - 40);
  });
  write(`Powered by ${PRODUCT}`, middle, 1730, 34, 700, "rgba(255,255,255,0.6)");
  write("3D body: Z-Anatomy, CC BY-SA 4.0", middle, 1782, 20, 500, "rgba(255,255,255,0.4)"); // the model's licence asks for this credit
}

/** Makes a story from a finished workout: turn the body, then share a photo or a turning video through the phone's own share menu. */
export function ShareStory({ member, day, parts, when, week, onClose }: { member: Member; day: RoutineDay; parts: MuscleId[]; when: string; week: { done: number; total: number }; onClose: () => void }) {
  const brand = useBrand();
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useRef<() => void>(() => {});
  const close = useRef<HTMLButtonElement>(null);
  const spinning = useRef<AbortController | null>(null);
  const drag = useRef<number | null>(null);
  const [scene, setScene] = useState<BodyScene | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [video, setVideo] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [type] = useState(videoType);
  const [canShare] = useState(() => Boolean(navigator.canShare?.({ files: [new File(["x"], "story.jpg", { type: "image/jpeg" })] })));
  // The story is one moment: later refreshes of the app must not restart the 3D scene.
  const [workout] = useState({ id: member.id, day, parts, when, week });

  useEffect(() => {
    if (!brand) return;
    const stop = new AbortController();
    const body = document.createElement("canvas");
    (async () => {
      const [streak, logo] = await Promise.all([
        api.workoutStreak(workout.id).then((result) => result.streak, () => 0), // the story is still worth sharing without it
        brand.logo ? new Promise<HTMLImageElement | null>((done) => {
          const image = new Image();
          image.onload = () => done(image);
          image.onerror = () => done(null);
          image.src = brand.logo!;
        }) : null,
        document.fonts.ready,
      ]);
      const sets = workout.day.exercises.reduce((sum, item) => sum + item.sets, 0);
      const card: Card = {
        brand,
        logo,
        parts: workout.parts,
        kicker: `${workout.when.toUpperCase()} · WORKOUT COMPLETE`,
        title: workout.day.title || "Workout",
        stats: [
          streak > 1 ? { value: `${streak} 🔥`, label: "workout streak" } : { value: `${workout.week.done} of ${workout.week.total}`, label: "workouts this week" },
          { value: String(workout.day.exercises.length), label: "exercises" },
          { value: String(sets), label: "sets" },
        ],
      };
      if (stop.signal.aborted) return;
      let last: Spot[] = [];
      paint.current = () => { if (canvas.current) draw(canvas.current, body, last, card); };
      const value = await createBodyScene(body, stop.signal, (spots) => { last = spots; paint.current(); }, 1);
      if (stop.signal.aborted) return;
      value.resize(WIDTH, BODY.height);
      value.show(workout.parts);
      setScene(value);
    })().catch(() => { if (!stop.signal.aborted) setFailed(true); });
    return () => {
      stop.abort();
      spinning.current?.abort();
    };
  }, [brand, workout]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, []);

  const save = (file: File) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    setMessage("Saved. Open your app and add it to your story.");
  };

  const photo = () => new Promise<File>((done, fail) => canvas.current!.toBlob((blob) => (blob ? done(new File([blob], "workout-story.jpg", { type: "image/jpeg" })) : fail(new Error("No image"))), "image/jpeg", 0.93));

  const record = async () => {
    const stop = new AbortController();
    spinning.current = stop;
    setBusy(true);
    setProgress(0);
    setMessage(null);
    const stream = canvas.current!.captureStream(30);
    try {
      const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
      const chunks: Blob[] = [];
      const finished = new Promise<void>((done, fail) => {
        recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        recorder.onstop = () => done();
        recorder.onerror = () => fail(new Error("Recording failed"));
      });
      recorder.start();
      await new Promise<void>((done) => {
        const start = performance.now();
        let before = start;
        const step = (now: number) => {
          if (stop.signal.aborted) return done();
          const end = Math.min(now, start + SPIN);
          scene!.rotate(((end - before) / SPIN) * 2 * Math.PI);
          before = Math.max(before, end);
          setProgress(Math.min(100, Math.round(((now - start) / SPIN) * 100)));
          if (now - start < SPIN + 300) requestAnimationFrame(step); // a short hold on the last frame
          else done();
        };
        requestAnimationFrame(step);
      });
      recorder.stop();
      await finished;
      if (!stop.signal.aborted) setVideo(new File(chunks, "workout-story.mp4", { type: "video/mp4" }));
    } catch {
      if (!stop.signal.aborted) setMessage("This phone could not make the video. Share the photo instead.");
    } finally {
      stream.getTracks().forEach((track) => track.stop());
      if (!stop.signal.aborted) setBusy(false);
    }
  };

  const send = async (toFile: boolean) => {
    setMessage(null);
    try {
      const file = mode === "video" ? video! : await photo();
      if (toFile || !canShare || !navigator.canShare({ files: [file] })) save(file);
      else await navigator.share({ files: [file] });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return; // closed the share menu
      setMessage("The share menu did not open. Tap again, or save it and post from your gallery.");
    }
  };

  const needsVideo = mode === "video" && !video;
  return (
    <div role="dialog" aria-modal="true" aria-label="Share your workout" onKeyDown={(event) => { if (event.key === "Escape") onClose(); }} className="fixed inset-0 z-40 flex flex-col bg-surface-0">
      <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col gap-3 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-black">Share your workout</h2>
          <button ref={close} type="button" aria-label="Close sharing" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/8"><X size={18} /></button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center">
          {failed ? <p role="alert" className="text-center text-sm text-white/60">The 3D body could not load. Check your internet and open this again.</p> : (
            <canvas
              ref={canvas}
              width={WIDTH}
              height={HEIGHT}
              role="img"
              aria-label={`Story preview: ${day.title || "Workout"} complete. ${parts.map(muscleLabel).join(", ")}`}
              className={`max-h-full max-w-full cursor-grab touch-none rounded-3xl border border-white/10 transition-opacity active:cursor-grabbing ${scene ? "" : "opacity-0"}`}
              onPointerDown={(event) => { if (!busy) { event.currentTarget.setPointerCapture(event.pointerId); drag.current = event.clientX; } }}
              onPointerMove={(event) => {
                if (drag.current === null || event.clientX === drag.current) return;
                scene?.rotate((event.clientX - drag.current) * TURN);
                drag.current = event.clientX;
                setVideo(null); // it started from the old angle
              }}
              onPointerUp={() => { drag.current = null; }}
              onPointerCancel={() => { drag.current = null; }}
            />
          )}
          {!scene && !failed && <p role="status" className="absolute animate-pulse text-sm text-white/45">Making your story…</p>}
        </div>

        <p className="flex items-center justify-center gap-1.5 text-xs text-white/50"><Rotate3d size={16} aria-hidden /> Drag the body to pick your angle</p>
        {type && (
          <div role="group" aria-label="Story type" className="grid grid-cols-2 rounded-full bg-surface-5 p-1">
            {([["photo", "Photo", Camera], ["video", "Turning video", Video]] as const).map(([id, label, Icon]) => (
              <button key={id} type="button" aria-pressed={mode === id} disabled={busy} onClick={() => { setMode(id); setMessage(null); }} className={`inline-flex items-center justify-center gap-2 rounded-full py-2 ${mode === id ? "bg-white/15" : "text-white/50"}`}><Icon size={16} /><span className="text-sm font-bold">{label}</span></button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <button type="button" disabled={!scene || busy} onClick={() => void (needsVideo ? record() : send(false))} className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand py-4 text-on-brand disabled:opacity-60">
            {needsVideo ? <Video size={20} /> : canShare ? <Share2 size={20} /> : <Download size={20} />}
            <span className="text-lg font-black">{busy ? `Making video ${progress}%` : needsVideo ? "Make video" : canShare ? "Share to story" : `Save ${mode}`}</span>
          </button>
          {canShare && !needsVideo && <button type="button" aria-label={`Save ${mode}`} disabled={!scene || busy} onClick={() => void send(true)} className="grid w-14 place-items-center rounded-2xl bg-white/10 disabled:opacity-60"><Download size={20} /></button>}
        </div>
        <p role="status" className="min-h-8 text-center text-xs text-white/50">{message ?? (canShare ? "Pick WhatsApp, Instagram, Facebook or Snapchat, then choose Status or Story." : "Post it from your phone's gallery to WhatsApp, Instagram, Facebook or Snapchat.")}</p>
      </div>
    </div>
  );
}

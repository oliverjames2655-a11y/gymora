"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, Rotate3d } from "lucide-react";
import { createBodyScene, placeLabels, TURN, type BodyScene, type Spot } from "@/lib/body-scene";
import { muscleLabel } from "@/lib/muscles";
import type { MuscleId } from "@/lib/types";

const GAP = 36; // pixels between two labels on the same side

/** A 3D body with the worked parts in red. Tap a part, its label or its chip to open it. */
export function BodyMap({ parts, focused, empty, onPick }: { parts: MuscleId[]; focused: MuscleId | null; empty: string; onPick: (id: MuscleId) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef(new Map<MuscleId, HTMLButtonElement>());
  const lines = useRef(new Map<MuscleId, SVGPolylineElement>());
  const press = useRef<{ x: number; y: number; from: number; moved: boolean } | null>(null);
  const [scene, setScene] = useState<BodyScene | null>(null);
  const [failed, setFailed] = useState(false);
  const [back, setBack] = useState(false);
  const key = parts.join();

  useEffect(() => {
    const element = canvas.current!;
    const stop = new AbortController();
    // Moves the labels straight in the page: this runs on every frame while the body turns.
    const place = (spots: Spot[], isBack: boolean) => {
      setBack(isBack);
      const width = element.clientWidth;
      for (const { id, x: tipX, y: tipY, left, top } of placeLabels(spots, width, element.clientHeight, GAP)) {
        const label = labels.current.get(id);
        if (!label) continue;
        const x = left ? 8 : width - label.offsetWidth - 8;
        label.style.transform = `translate(${x}px, ${top - label.offsetHeight / 2}px)`;
        const start = left ? x + label.offsetWidth : x;
        lines.current.get(id)?.setAttribute("points", `${start},${top} ${start + (left ? 10 : -10)},${top} ${tipX},${tipY}`);
      }
      const shown = new Set(spots.filter((spot) => spot.facing).map((spot) => spot.id));
      labels.current.forEach((label, id) => { label.style.visibility = shown.has(id) ? "visible" : "hidden"; });
      lines.current.forEach((line, id) => { line.style.visibility = shown.has(id) ? "visible" : "hidden"; });
    };
    let observer: ResizeObserver | undefined;
    createBodyScene(element, stop.signal, place).then((value) => {
      if (stop.signal.aborted) return;
      observer = new ResizeObserver(() => value.resize(element.clientWidth, element.clientHeight));
      observer.observe(element);
      setScene(value);
    }).catch(() => { if (!stop.signal.aborted) setFailed(true); });
    return () => {
      stop.abort();
      observer?.disconnect();
      setScene(null);
    };
  }, []);

  useEffect(() => { scene?.show(key ? (key.split(",") as MuscleId[]) : []); }, [scene, key]);
  useEffect(() => { scene?.focus(focused); }, [scene, focused]);

  const at = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-surface-3">
      {!failed && (
        <div className="relative h-[58dvh] max-h-[620px] min-h-[380px] select-none bg-[radial-gradient(60%_45%_at_50%_42%,color-mix(in_oklab,var(--ink)_9%,transparent),transparent)]">
          {/* Sideways drags turn the body; up and down still scrolls the page. */}
          <canvas
            ref={canvas}
            aria-hidden
            className="absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
            onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); press.current = { ...at(event), from: event.clientX, moved: false }; }}
            onPointerMove={(event) => {
              const start = press.current;
              if (!start) return;
              if (Math.abs(event.clientX - start.from) > 6) start.moved = true;
              if (!start.moved) return;
              const { x } = at(event);
              scene?.rotate((x - start.x) * TURN);
              start.x = x;
            }}
            onPointerUp={(event) => {
              const tap = press.current && !press.current.moved;
              press.current = null;
              if (!tap) return;
              const { x, y } = at(event);
              const id = scene?.pick(x, y);
              if (id) onPick(id);
            }}
            onPointerCancel={() => { press.current = null; }}
          />
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
            {parts.map((id) => <polyline key={id} ref={(node) => { if (node) lines.current.set(id, node); else lines.current.delete(id); }} fill="none" stroke="#f43f5e" strokeWidth={1.5} style={{ visibility: "hidden" }} />)}
          </svg>
          {/* The chips below do the same for keyboards and screen readers. */}
          <div aria-hidden>
            {parts.map((id) => (
              <button key={id} type="button" tabIndex={-1} ref={(node) => { if (node) labels.current.set(id, node); else labels.current.delete(id); }} onClick={() => onPick(id)} style={{ visibility: "hidden" }} className={`absolute top-0 left-0 flex h-[30px] items-center rounded-full border px-3 shadow-lg backdrop-blur transition-colors ${focused === id ? "border-rose-500 bg-rose-500 text-[#fff]" : "border-rose-500/60 bg-surface-2/85"}`}>
                <span className="text-xs font-black whitespace-nowrap">{muscleLabel(id)}</span>
              </button>
            ))}
          </div>
          {!scene && <p role="status" className="absolute inset-0 grid animate-pulse place-items-center text-sm text-white/45">Loading body…</p>}
        </div>
      )}
      <div className="border-t border-white/10 p-4">
        {!failed && (
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-white/50"><Rotate3d size={16} aria-hidden /> Drag to turn, tap a red part</span>
            <div className="flex shrink-0 rounded-full bg-surface-5 p-1" role="group" aria-label="Side of the body">
              {[false, true].map((side) => (
                <button key={String(side)} type="button" aria-pressed={back === side} onClick={() => scene?.turnTo(side)} className={`rounded-full px-4 py-1.5 ${back === side ? "bg-white/15" : "text-white/50"}`}><span className="text-xs font-bold">{side ? "Back" : "Front"}</span></button>
              ))}
            </div>
          </div>
        )}
        {parts.length ? (
          <div className="flex flex-wrap gap-2">
            {parts.map((id) => (
              <button key={id} type="button" onClick={() => onPick(id)} className="inline-flex items-center gap-1 rounded-full bg-rose-500 py-2 pr-2 pl-3.5 text-[#fff]"><span className="text-sm font-bold">{muscleLabel(id)}</span><ChevronRight size={16} /></button>
            ))}
          </div>
        ) : <p className="text-sm text-white/55">{empty}</p>}
        <p className="mt-3 text-[10px] text-white/35">
          3D anatomy adapted from <a className="underline" href="https://www.z-anatomy.com" target="_blank" rel="noreferrer">Z-Anatomy</a> and BodyParts3D © DBCLS, <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
        </p>
      </div>
    </div>
  );
}

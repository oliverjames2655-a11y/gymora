"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { DeskScreen, MemberScreen, Phone, type DeskState } from "./Phones";

export const START: DeskState = {
  count: 10,
  order: "none",
  visits: [
    { id: 1, name: "Iqra Aziz", color: "#84cc16", time: "6:42 PM" },
    { id: 2, name: "Omar Farooq", color: "#0ea5e9", time: "6:35 PM" },
    { id: 4, name: "Sana Javed", color: "#14b8a6", time: "6:20 PM" },
  ],
};

/** Two phones side by side: what the visitor taps as a member shows up at the owner's desk. */
export function LiveDemo({ name }: { name: string }) {
  const [desk, setDesk] = useState(START);
  const [signal, setSignal] = useState(0);
  const checkedIn = desk.count > START.count;

  // The desk updates when the dot has crossed over (matches .lp-signal).
  const send = (change: (desk: DeskState) => DeskState) => {
    setSignal((n) => n + 1);
    window.setTimeout(() => setDesk(change), 600);
  };
  const [tapped, setTapped] = useState({ visit: false, order: false });

  const status = desk.order === "done" ? "The shake is handed over and the sale is in this month's revenue."
    : desk.order === "requested" ? "The request is on the owner's phone. Tap Done there once Hassan has paid."
      : checkedIn ? "Hassan is on the owner's list. Now request a shake on the member's phone."
        : "Start on the member's phone: tap the big button to check Hassan in.";

  return (
    <div>
      <div className="mt-10 grid items-center justify-items-center gap-6 lg:grid-cols-[310px_minmax(60px,1fr)_310px]">
        <figure className="w-full max-w-[310px]">
          <figcaption className="mb-3 text-center font-bold">Your member&apos;s phone</figcaption>
          <Phone name={name}>
            <MemberScreen
              checkedIn={tapped.visit}
              ordered={tapped.order}
              onCheckIn={() => {
                setTapped((t) => ({ ...t, visit: true }));
                send((d) => ({ ...d, count: d.count + 1, visits: [{ id: 3, name: "Hassan Jamil", color: "#8b5cf6", time: "Just now" }, ...d.visits] }));
              }}
              onOrder={() => {
                setTapped((t) => ({ ...t, order: true }));
                send((d) => ({ ...d, order: "requested" }));
              }}
            />
          </Phone>
        </figure>
        <div className="w-full max-w-sm text-center">
          <div aria-hidden className="relative mx-6 mb-6 hidden h-0.5 bg-white/15 lg:block">
            {signal > 0 && <span key={signal} className="lp-signal absolute top-1/2 h-4 w-4 -translate-1/2 rounded-full bg-brand" />}
          </div>
          <p key={status} aria-live="polite" className="lp-pop text-lg leading-snug font-bold">{status}</p>
          {(tapped.visit || tapped.order) && (
            <button type="button" onClick={() => { setDesk(START); setTapped({ visit: false, order: false }); setSignal(0); }} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold text-white/70 hover:bg-white/10 hover:text-white">
              <RotateCcw size={15} /> <span className="text-sm font-bold">Start again</span>
            </button>
          )}
        </div>
        <figure className="w-full max-w-[310px]">
          <figcaption className="mb-3 text-center font-bold">Your phone</figcaption>
          <Phone name={name}><DeskScreen desk={desk} onDone={() => setDesk((d) => ({ ...d, order: "done" }))} /></Phone>
        </figure>
      </div>
      <p className="mt-6 text-center text-sm text-white/60">Sample members and numbers.</p>
    </div>
  );
}

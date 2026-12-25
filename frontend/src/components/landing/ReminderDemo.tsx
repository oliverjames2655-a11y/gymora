"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "../ui";
import { WhatsAppButton } from "./Phones";

/** Plays once when scrolled into view: absent member, then the ready-made message. */
export function ReminderDemo({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers: number[] = [];
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      timers.push(window.setTimeout(() => setStep(1), 700), window.setTimeout(() => setStep(2), 2200));
    }, { threshold: 0.5 });
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return (
    <div ref={ref} className="mx-auto w-full max-w-md">
      <div className="rounded-2xl border border-rose-400/50 bg-surface-3 p-5">
        <div className="flex items-center gap-3">
          <Avatar initials="AC" color="#65a30d" />
          <div className="flex-1"><p className="font-bold">Asad Chaudhry</p><p className="text-sm text-white/60">Membership still active</p></div>
          <div className="text-right text-rose-300"><p className="text-4xl leading-none font-black">14</p><p className="text-xs">days absent</p></div>
        </div>
        <div className={`mt-4 w-fit rounded-xl transition duration-300 ${step === 1 ? "scale-95 ring-4 ring-white/20" : ""}`}><WhatsAppButton /></div>
      </div>
      <div className="mt-4 ml-auto min-h-44 max-w-[88%]">
        {step === 1 && <div role="presentation" className="lp-typing lp-pop ml-auto flex w-fit gap-1.5 rounded-2xl rounded-tr-sm bg-[#0b5c4b] px-4 py-4">{[0, 1, 2].map((i) => <i key={i} className="h-2 w-2 rounded-full bg-[#fff]" />)}</div>}
        {step === 2 && (
          <p lang="ur-Latn" className="lp-pop rounded-2xl rounded-tr-sm bg-[#0b5c4b] px-4 py-3 text-[15px] leading-relaxed text-[#fff]">
            Assalam o Alaikum Asad! {name} se baat ho rahi hai. Aap ko 14 din se gym mein nahi dekha, sab khairiyat hai? Hum aap ko miss kar rahe hain.
          </p>
        )}
      </div>
    </div>
  );
}

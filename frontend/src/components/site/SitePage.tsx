import type { ReactNode } from "react";
import { Detail } from "./Detail";

/** A public text page: title, short intro, then its sections. */
export function SitePage({ title, intro, policy, children }: { title: string; intro: ReactNode; policy?: boolean; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 pt-14 pb-24 sm:pt-20">
      <h1 className="text-4xl leading-[1.05] font-black tracking-tight text-balance sm:text-6xl">{title}</h1>
      <p className="mt-5 text-lg leading-relaxed text-white/75">{intro}</p>
      {policy && <p className="mt-4 text-sm text-white/65">In effect from <Detail of="policyDate" /></p>}
      <div className="mt-12 space-y-10">{children}</div>
    </main>
  );
}

export function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 [&_a]:font-bold [&_a]:underline [&_a]:underline-offset-4">
      <h2 className="text-2xl font-black tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-white/80 [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

export function ContactList() {
  return (
    <dl className="grid gap-x-8 gap-y-5 rounded-3xl border border-white/12 bg-surface-3 p-6 sm:grid-cols-2">
      {([["Business name", "legalName"], ["Phone", "phone"], ["Email", "email"], ["Support hours", "hours"], ["Address", "address"]] as const).map(([label, of]) => (
        <div key={of} className={of === "address" ? "sm:col-span-2" : ""}>
          <dt className="text-sm text-white/65">{label}</dt>
          <dd className="mt-1 text-white"><Detail of={of} /></dd>
        </div>
      ))}
    </dl>
  );
}

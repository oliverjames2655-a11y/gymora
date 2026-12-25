"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { rs } from "@/lib/format";
import type { Billing, PublicPlan } from "@/lib/signup";
import type { usePlans } from "./usePlans";

export function BillingSwitch({ value, onChange }: { value: Billing; onChange: (value: Billing) => void }) {
  return (
    <div className="relative inline-grid grid-cols-2 rounded-full border border-white/10 bg-surface-3 p-1 text-sm font-bold">
      <span aria-hidden className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-brand transition-transform duration-300 ease-out ${value === "annual" ? "translate-x-full" : ""}`} />
      {(["monthly", "annual"] as const).map((id) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`relative min-h-11 rounded-full px-6 transition-colors ${value === id ? "text-on-brand" : "text-white/70 hover:text-white"}`}>
          {id === "monthly" ? "Monthly" : "Yearly"}
        </button>
      ))}
    </div>
  );
}

/** The plans on sale, straight from the vendor console, so prices never go stale here. */
export function PlanCards({ source: { plans, failed, retry }, billing, selected, action }: { source: ReturnType<typeof usePlans>; billing: Billing; selected?: string; action: (plan: PublicPlan) => ReactNode }) {
  if (failed) {
    return (
      <div className="rounded-3xl border border-white/10 bg-surface-3 p-8 text-center">
        <p className="text-white/70">The plans could not be loaded. Check your internet connection.</p>
        <button type="button" onClick={retry} className="mt-4 min-h-11 rounded-xl bg-brand px-5 font-bold text-on-brand">Try again</button>
      </div>
    );
  }
  if (!plans) {
    return (
      <div className="grid gap-4 md:grid-cols-3" role="status" aria-label="Loading plans">
        {[0, 1, 2].map((i) => <div key={i} className="h-96 animate-pulse rounded-3xl bg-surface-3" />)}
      </div>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(250px,1fr))]">
      {plans.map((plan) => {
        const yearly = billing === "annual";
        const saving = plan.monthlyPrice * 12 - plan.annualPrice;
        const on = selected === plan.id;
        return (
          <div key={plan.id} className={`flex flex-col rounded-3xl border p-6 transition duration-300 hover:-translate-y-1 ${on ? "border-brand bg-brand/10" : "border-white/10 bg-surface-3 hover:border-white/30"}`}>
            <h3 className="text-xl font-black">{plan.name}</h3>
            <p className="mt-4 text-4xl font-black tracking-tight tabular-nums">
              <span key={billing} className="lp-pop inline-block">{rs(yearly ? plan.annualPrice : plan.monthlyPrice)}</span>
            </p>
            <p className="mt-1 text-sm text-white/60">{yearly ? `a year${saving > 0 ? `, you save ${rs(saving)}` : ""}` : "a month"}</p>
            <ul className="mt-6 flex-1 space-y-2.5 text-[15px] text-white/80">
              {[
                plan.memberLimit ? `Up to ${plan.memberLimit.toLocaleString("en-PK")} members` : "Unlimited members",
                plan.branchLimit > 1 ? `Up to ${plan.branchLimit} branches` : "1 branch",
                ...plan.features,
              ].map((feature) => (
                <li key={feature} className="flex gap-2.5"><Check size={18} strokeWidth={3} className="mt-0.5 shrink-0 text-brand-ink" /> {feature}</li>
              ))}
            </ul>
            <div className="mt-7">{action(plan)}</div>
          </div>
        );
      })}
    </div>
  );
}

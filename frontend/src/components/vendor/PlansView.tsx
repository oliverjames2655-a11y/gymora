"use client";

import { Check, Pencil } from "lucide-react";
import { useState } from "react";
import { rs } from "@/lib/format";
import { vendorApi } from "@/lib/vendor-api";
import type { Plan } from "@/lib/vendor-types";
import { Button, Field, Input, Label, Modal, PageHead, Textarea, rsShort } from "./kit";
import { useVendor } from "./VendorProvider";

function EditPlanModal({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const { run, pending } = useVendor();
  const [form, setForm] = useState({
    monthlyPrice: String(plan.monthlyPrice),
    annualPrice: String(plan.annualPrice),
    memberLimit: plan.memberLimit == null ? "" : String(plan.memberLimit),
    branchLimit: String(plan.branchLimit),
    features: plan.features.join("\n"),
    active: plan.active,
  });
  const set = (key: "monthlyPrice" | "annualPrice" | "memberLimit" | "branchLimit" | "features") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      monthlyPrice: Number(form.monthlyPrice),
      annualPrice: Number(form.annualPrice),
      memberLimit: form.memberLimit.trim() === "" ? null : Number(form.memberLimit),
      branchLimit: Number(form.branchLimit),
      features: form.features.split("\n"),
      active: form.active,
    };
    if (await run(() => vendorApi.updatePlan(plan.id, body), `${plan.name} saved`)) onClose();
  };
  return (
    <Modal title={`Edit ${plan.name}`} hint="New prices apply to new terms and renewals. Running terms keep the price they were sold at." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Monthly price (Rs)"><Input type="number" min={0} value={form.monthlyPrice} onChange={set("monthlyPrice")} /></Field>
          <Field label="Annual price (Rs)" hint={Number(form.monthlyPrice) ? `${Math.round((1 - Number(form.annualPrice) / (Number(form.monthlyPrice) * 12)) * 100)}% off monthly` : undefined}><Input type="number" min={0} value={form.annualPrice} onChange={set("annualPrice")} /></Field>
          <Field label="Member limit" hint="Leave empty for unlimited"><Input type="number" min={0} value={form.memberLimit} onChange={set("memberLimit")} /></Field>
          <Field label="Branch limit"><Input type="number" min={1} value={form.branchLimit} onChange={set("branchLimit")} /></Field>
        </div>
        <Field label="Features (one per line)"><Textarea rows={4} value={form.features} onChange={set("features")} /></Field>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))} className="h-4 w-4 accent-[#d6ff3f]" />
          On sale (new gyms can pick this plan)
        </label>
        <div className="flex justify-end gap-2">
          <Button tone="quiet" onClick={onClose}>Cancel</Button>
          <Button tone="primary" type="submit" disabled={pending}>Save plan</Button>
        </div>
      </form>
    </Modal>
  );
}

export function PlansView() {
  const { data, can } = useVendor();
  const [editing, setEditing] = useState<Plan | null>(null);
  if (!data) return null;
  return (
    <div>
      <PageHead title="Plans" hint="What we sell to gyms, and how many are on each" />
      <div className="grid gap-5 lg:grid-cols-3">
        {data.plans.map((plan) => {
          const featured = plan.id === "pro";
          return (
            <div key={plan.id} className={`flex flex-col rounded-2xl border p-6 ${featured ? "border-[#d6ff3f]/40 bg-[#d6ff3f]/[0.04]" : "border-white/10 bg-[#17191f]"}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className={`text-2xl font-black ${featured ? "text-[#d6ff3f]" : ""}`}>{plan.name}</p>
                  {!plan.active && <span className="mt-1 inline-block rounded-full bg-white/8 px-2 py-0.5 text-[11px] font-bold text-white/55">Off sale</span>}
                </div>
                {can("plans") && <Button tone="quiet" className="!px-2.5 !py-1.5 text-xs" onClick={() => setEditing(plan)}><Pencil size={14} />Edit</Button>}
              </div>
              <p className="mt-4"><span className="text-3xl font-black">{rs(plan.monthlyPrice)}</span><span className="text-white/45"> /month</span></p>
              <p className="mt-1 text-sm text-white/50">or {rs(plan.annualPrice)} /year</p>
              <ul className="mt-5 space-y-2 text-sm">
                <li className="flex items-center gap-2"><Check size={15} className="text-[#d6ff3f]" />{plan.memberLimit ? `Up to ${plan.memberLimit} members` : "Unlimited members"}</li>
                <li className="flex items-center gap-2"><Check size={15} className="text-[#d6ff3f]" />{plan.branchLimit} branch{plan.branchLimit === 1 ? "" : "es"}</li>
                {plan.features.map((f) => <li key={f} className="flex items-center gap-2 text-white/75"><Check size={15} className="text-[#d6ff3f]" />{f}</li>)}
              </ul>
              <div className="mt-auto grid grid-cols-2 gap-3 border-t border-white/10 pt-5 mt-6">
                <div><Label>Gyms</Label><p className="mt-1 text-2xl font-black">{plan.gymCount}</p></div>
                <div><Label>MRR</Label><p className="mt-1 text-2xl font-black">{rsShort(plan.mrr)}</p></div>
              </div>
              {plan.gymNames.length > 0 && <p className="mt-3 text-xs leading-relaxed text-white/40">{plan.gymNames.join(", ")}</p>}
            </div>
          );
        })}
      </div>
      {editing && <EditPlanModal plan={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

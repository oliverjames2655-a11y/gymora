"use client";

import { useState } from "react";
import { addDays, rs } from "@/lib/format";
import { INVOICE_METHODS, vendorApi } from "@/lib/vendor-api";
import type { Gym, Invoice } from "@/lib/vendor-types";
import { Button, Choice, Field, Input, Modal, Select, Textarea, fullDate } from "./kit";
import { AppPasswordField } from "./AppPasswordField";
import { BrandingFields, emptyBranding, type BrandingForm } from "./BrandingFields";
import { useVendor } from "./VendorProvider";

function MethodPicker({ value, onChange, allowLater }: { value: string; onChange: (v: string) => void; allowLater?: boolean }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      {allowLater && <option value="">Not paid yet — send invoice</option>}
      {INVOICE_METHODS.map((m) => (
        <option key={m} value={m}>Paid now · {m}</option>
      ))}
    </Select>
  );
}

export function OnboardGymModal({ onClose, onDone }: { onClose: () => void; onDone?: (id: string) => void }) {
  const { data, run, pending } = useVendor();
  const [form, setForm] = useState({ name: "", city: "", ownerName: "", phone: "", email: "", appPassword: "", branches: "1", plan: "growth", cycle: "trial", method: "", accountManagerId: data?.me.id ?? "" });
  const [branding, setBranding] = useState<BrandingForm>(emptyBranding);
  const [slugTouched, setSlugTouched] = useState(false);
  if (!data) return null;
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const plan = data.plans.find((p) => p.id === form.plan);
  const price = !plan ? 0 : form.cycle === "monthly" ? plan.monthlyPrice : form.cycle === "annual" ? plan.annualPrice : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const before = new Set(data.gyms.map((g) => g.id));
    let created: string | undefined;
    const ok = await run(async () => {
      const next = await vendorApi.onboardGym({ ...form, ...branding, slug: slugTouched ? branding.slug : "", branches: Number(form.branches), method: form.cycle === "trial" ? "" : form.method });
      created = next.gyms.find((g) => !before.has(g.id))?.id;
      return next;
    }, `${form.name.trim()} onboarded. Login emailed to ${form.email.trim()}`);
    if (ok) {
      onClose();
      if (created) onDone?.(created);
    }
  };

  return (
    <Modal title="Onboard a gym" hint="Creates the gym, starts its first term and assigns an account manager." onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Gym name"><Input value={form.name} onChange={(e) => set("name")(e.target.value)} placeholder="Iron Republic" autoFocus /></Field>
          <Field label="City"><Input value={form.city} onChange={(e) => set("city")(e.target.value)} placeholder="Karachi" /></Field>
          <Field label="Owner name"><Input value={form.ownerName} onChange={(e) => set("ownerName")(e.target.value)} placeholder="Faraz Siddiqui" /></Field>
          <Field label="Owner mobile"><Input value={form.phone} onChange={(e) => set("phone")(e.target.value)} placeholder="0300-1234567" inputMode="tel" /></Field>
          <Field label="Owner email" hint="Required. A super admin login is created and its password is emailed here."><Input value={form.email} onChange={(e) => set("email")(e.target.value)} placeholder="owner@gym.pk" type="email" required /></Field>
          <Field label="Branches"><Input value={form.branches} onChange={(e) => set("branches")(e.target.value)} type="number" min={1} max={50} /></Field>
        </div>
        <AppPasswordField value={form.appPassword} onValue={set("appPassword")} email={form.email} />
        <Field label="Plan">
          <Choice value={form.plan} onChange={set("plan")} options={data.plans.filter((p) => p.active).map((p) => ({ id: p.id, label: p.name, sub: `${rs(p.monthlyPrice)}/mo` }))} />
        </Field>
        <Field label="Start with">
          <Choice value={form.cycle} onChange={set("cycle")} options={[{ id: "trial", label: "Free trial", sub: `${data.cycles.trial.days} days` }, { id: "monthly", label: "Monthly", sub: plan ? rs(plan.monthlyPrice) : "" }, { id: "annual", label: "Annual", sub: plan ? rs(plan.annualPrice) : "" }]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {form.cycle !== "trial" && (
            <Field label={`First invoice · ${rs(price)}`}><MethodPicker value={form.method} onChange={set("method")} allowLater /></Field>
          )}
          <Field label="Account manager">
            <Select value={form.accountManagerId} onChange={(e) => set("accountManagerId")(e.target.value)}>
              {data.users.filter((u) => u.status === "active").map((u) => <option key={u.id} value={u.id}>{u.name} · {u.roleLabel}</option>)}
            </Select>
          </Field>
        </div>
        <BrandingFields value={branding} name={form.name} onChange={(patch) => setBranding((b) => ({ ...b, ...patch }))} slugTouched={slugTouched} onSlugTouched={() => setSlugTouched(true)} />
        <div className="flex justify-end gap-2 pt-2">
          <Button tone="quiet" onClick={onClose}>Cancel</Button>
          <Button tone="primary" type="submit" disabled={pending}>Onboard gym</Button>
        </div>
      </form>
    </Modal>
  );
}

export function ChangePlanModal({ gym, onClose }: { gym: Gym; onClose: () => void }) {
  const { data, run, pending } = useVendor();
  const [plan, setPlan] = useState(gym.plan ?? "growth");
  const [cycle, setCycle] = useState<string>(gym.cycle === "annual" ? "annual" : "monthly");
  const [method, setMethod] = useState("");
  if (!data) return null;
  const chosen = data.plans.find((p) => p.id === plan);
  const price = chosen ? (cycle === "annual" ? chosen.annualPrice : chosen.monthlyPrice) : 0;
  const tooManyBranches = chosen && gym.branches > chosen.branchLimit;
  const title = gym.status === "cancelled" ? "Restart license" : gym.cycle === "trial" ? "Convert trial" : "Change plan";

  const submit = async () => {
    if (await run(() => vendorApi.changePlan(gym.id, { plan, cycle, method }), `${gym.name} is now on ${chosen?.name} ${cycle}`)) onClose();
  };

  return (
    <Modal title={title} hint={gym.term ? `Current: ${gym.planName} ${gym.cycleLabel?.toLowerCase()} until ${fullDate(gym.term.endsOn)}. The new term starts today.` : "The new term starts today."} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Plan">
          <Choice value={plan} onChange={setPlan} options={data.plans.filter((p) => p.active).map((p) => ({ id: p.id, label: p.name, sub: p.memberLimit ? `${p.memberLimit} members` : "Unlimited" }))} />
        </Field>
        <Field label="Billing">
          <Choice value={cycle} onChange={setCycle} options={[{ id: "monthly", label: "Monthly", sub: chosen ? rs(chosen.monthlyPrice) : "" }, { id: "annual", label: "Annual", sub: chosen ? rs(chosen.annualPrice) : "" }]} />
        </Field>
        <Field label={`Invoice · ${rs(price)}`}><MethodPicker value={method} onChange={setMethod} allowLater /></Field>
        {tooManyBranches && <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{gym.name} has {gym.branches} branches; {chosen?.name} allows {chosen?.branchLimit}.</p>}
        {chosen?.memberLimit != null && gym.now.members > chosen.memberLimit && <p className="rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-200">{gym.now.members} members is over the {chosen.name} limit of {chosen.memberLimit}.</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button tone="quiet" onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={submit} disabled={pending || Boolean(tooManyBranches)}>{title}</Button>
        </div>
      </div>
    </Modal>
  );
}

export function RenewModal({ gym, onClose }: { gym: Gym; onClose: () => void }) {
  const { data, run, pending } = useVendor();
  const [cycle, setCycle] = useState<string>(gym.cycle === "annual" ? "annual" : "monthly");
  const [method, setMethod] = useState("");
  if (!data) return null;
  const plan = data.plans.find((p) => p.id === gym.plan);
  const price = plan ? (cycle === "annual" ? plan.annualPrice : plan.monthlyPrice) : 0;
  const submit = async () => {
    if (await run(() => vendorApi.renew(gym.id, { cycle, method }), `${gym.name} renewed`)) onClose();
  };
  return (
    <Modal title={`Renew ${gym.planName}`} hint={gym.term ? `The next term starts ${fullDate(addDays(gym.term.endsOn, 1))}, right after the current one.` : "The license has no active term, so the new one starts today."} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Billing">
          <Choice value={cycle} onChange={setCycle} options={[{ id: "monthly", label: "Monthly", sub: plan ? rs(plan.monthlyPrice) : "" }, { id: "annual", label: "Annual", sub: plan ? rs(plan.annualPrice) : "" }]} />
        </Field>
        <Field label={`Invoice · ${rs(price)}`}><MethodPicker value={method} onChange={setMethod} allowLater /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button tone="quiet" onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={submit} disabled={pending}>Renew</Button>
        </div>
      </div>
    </Modal>
  );
}

export function SuspendModal({ gym, onClose }: { gym: Gym; onClose: () => void }) {
  const { run, pending } = useVendor();
  const [reason, setReason] = useState(gym.overdue ? "Invoice overdue" : "");
  const submit = async () => {
    if (await run(() => vendorApi.suspend(gym.id, { reason }), `${gym.name} suspended`)) onClose();
  };
  return (
    <Modal title={`Suspend ${gym.name}?`} hint="Staff and members can still open the app, but nothing can be saved until you reactivate. Billing history is kept." onClose={onClose}>
      <div className="space-y-4">
        <Field label="Reason (optional)"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Invoice overdue" /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button tone="quiet" onClick={onClose}>Keep active</Button>
          <Button tone="danger" onClick={submit} disabled={pending}>Suspend license</Button>
        </div>
      </div>
    </Modal>
  );
}

export function CancelModal({ gym, onClose }: { gym: Gym; onClose: () => void }) {
  const { run, pending } = useVendor();
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState("");
  const submit = async () => {
    if (await run(() => vendorApi.cancel(gym.id, { reason }), `${gym.name}'s license cancelled`)) onClose();
  };
  return (
    <Modal title={`Cancel ${gym.name}'s license`} hint="The current term ends today, booked future terms and their unpaid invoices are voided, and the gym is blocked. You can restart it later with a new plan." onClose={onClose}>
      <div className="space-y-4">
        <Field label="Reason"><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Gym closed down, moved to another software…" /></Field>
        <Field label={`Type "${gym.name}" to confirm`}><Input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button tone="quiet" onClick={onClose}>Keep license</Button>
          <Button tone="danger" className="!bg-rose-500 !text-[#fff]" onClick={submit} disabled={pending || confirm.trim() !== gym.name || reason.trim().length < 3}>Cancel license</Button>
        </div>
      </div>
    </Modal>
  );
}

export function PayInvoiceModal({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const { run, pending } = useVendor();
  const [method, setMethod] = useState(INVOICE_METHODS[0]);
  const submit = async () => {
    if (await run(() => vendorApi.payInvoice(invoice.id, method), `${invoice.number} marked paid`)) onClose();
  };
  return (
    <Modal title={`Record payment · ${invoice.number}`} hint={`${invoice.gymName} · ${invoice.planName} ${invoice.cycle ?? ""} · ${rs(invoice.amount)}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Received by"><MethodPicker value={method} onChange={setMethod} /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button tone="quiet" onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={submit} disabled={pending}>Mark paid</Button>
        </div>
      </div>
    </Modal>
  );
}

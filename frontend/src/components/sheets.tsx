"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { rs } from "@/lib/format";
import { generateAppPassword } from "@/lib/password";
import type { Member, Product } from "@/lib/types";
import { levelOf, LEVELS } from "@/lib/routines";
import { useGym } from "./GymProvider";
import { ProductPhoto, Sheet } from "./ui";

export function AppPasswordField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <button
        type="button"
        onClick={() => onChange(generateAppPassword())}
        className="mb-2 rounded-full border border-brand/40 px-3 py-1.5 text-xs font-bold text-brand-ink"
      >
        Generate password
      </button>
      <label className="block text-sm text-white/55">
        App password
        <input type="text" autoComplete="off" minLength={8} required value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white outline-none" />
        <span className="mt-1 block text-xs text-white/40">They get this by email, and can change it after signing in. Share it at the desk if mail is not set up.</span>
      </label>
    </div>
  );
}

export function PlanFields({
  plan,
  method,
  onPlan,
  onMethod,
}: {
  plan: string;
  method: string;
  onPlan: (id: string) => void;
  onMethod: (id: string) => void;
}) {
  const { data } = useGym();
  if (!data) return null;
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm text-white/55">Plan</legend>
        <div className="grid gap-2">
          {data.plans.map((item) => (
            <label key={item.id} className={`flex cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 ${plan === item.id ? "border-brand bg-brand/10" : "border-white/10 bg-black/20"}`}>
              <span className="font-semibold">{item.label}</span>
              <span className="flex items-center gap-3 text-white/70">
                {rs(item.price)}
                <input type="radio" name="plan" checked={plan === item.id} onChange={() => onPlan(item.id)} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm text-white/55">Payment</legend>
        <div className="grid grid-cols-2 gap-2">
          {data.methods.map((item) => (
            <label key={item.id} className={`flex cursor-pointer items-center justify-between rounded-2xl border px-3 py-3 text-sm font-semibold ${method === item.id ? "border-brand bg-brand/10" : "border-white/10 bg-black/20"}`}>
              {item.label}
              <input type="radio" name="method" checked={method === item.id} onChange={() => onMethod(item.id)} />
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

function RoutineSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useGym();
  if (!data) return null;
  const picked = data.routines.find((routine) => routine.id === value);
  return (
    <label className="block text-sm text-white/55">
      Exercise routine
      <select value={picked ? value : ""} disabled={!data.routines.length} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-surface-4 px-4 py-3 text-base text-white outline-none focus:border-brand/60 disabled:opacity-50">
        <option value="">No routine</option>
        {LEVELS.map(({ id, label }) => {
          const list = data.routines.filter((routine) => routine.level === id);
          return list.length > 0 && <optgroup key={id} label={label}>{list.map((routine) => <option key={routine.id} value={routine.id}>{routine.name}</option>)}</optgroup>;
        })}
      </select>
      <span className="mt-1 block text-xs text-white/40">
        {!data.routines.length ? "Make a routine in the Routines tab first, then assign it here." : picked ? `${levelOf(picked.level).label} · ${picked.days.filter((day) => !day.off).length} workout days a week` : "You can also assign one later."}
      </span>
    </label>
  );
}

/** New member; with a member given, the same form edits their details. */
export function MemberFormSheet({ member, onClose }: { member?: Member; onClose: () => void }) {
  const { data, pending, run } = useGym();
  const [name, setName] = useState(member?.name ?? "");
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [routineId, setRoutineId] = useState(member?.routineId ?? "");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState<string>(member?.gender ?? "male");
  const [plan, setPlan] = useState("monthly");
  const [method, setMethod] = useState("cash");
  const needsLogin = Boolean(!member && data && !data.viewer.demo);
  const price = data?.plans.find((item) => item.id === plan)?.price ?? 0;
  const ready = name.trim().length > 1 && /^03\d{2}-?\d{7}$/.test(phone.trim()) && (!needsLogin || (Boolean(email.trim()) && password.length >= 8));

  return (
    <Sheet title={member ? `Edit ${member.firstName}` : "New member"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const person = { name, phone, email, gender, routineId: routineId || null };
          const ok = member
            ? await run(() => api.updateMember(member.id, person), `${name.trim()} updated`)
            : await run(() => api.addMember({ ...person, password, plan, method }), `${name.trim()} added`);
          if (ok) onClose();
        }}
      >
        <label className="block text-sm text-white/55">
          Full name
          <input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white outline-none" />
        </label>
        <label className="block text-sm text-white/55">
          Mobile (03xx-xxxxxxx)
          <input required inputMode="tel" placeholder="0300-1234567" value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white outline-none" />
        </label>
        <label className="block text-sm text-white/55">
          {needsLogin ? "Email (for app login)" : "Email (optional)"}
          <input type="email" required={needsLogin} disabled={member?.loginLinked} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white outline-none disabled:opacity-50" />
          {member?.loginLinked && <span className="mt-1 block text-xs text-white/40">They sign in with this email, so it cannot be changed here.</span>}
        </label>
        {needsLogin && <AppPasswordField value={password} onChange={setPassword} />}
        <div className="grid grid-cols-2 gap-2">
          {["male", "female"].map((item) => (
            <label key={item} className={`rounded-2xl border px-3 py-3 text-center text-sm font-semibold capitalize ${gender === item ? "border-brand bg-brand/10" : "border-white/10"}`}>
              <input className="mr-2" type="radio" name="gender" checked={gender === item} onChange={() => setGender(item)} />
              {item}
            </label>
          ))}
        </div>
        <RoutineSelect value={routineId} onChange={setRoutineId} />
        {member
          ? <p className="text-xs text-white/40">To change the plan or dates, use Renew membership.</p>
          : <PlanFields plan={plan} method={method} onPlan={setPlan} onMethod={setMethod} />}
        <button type="submit" disabled={!ready || pending} className="w-full rounded-2xl bg-brand py-3.5 text-base font-black text-on-brand disabled:opacity-40">
          {member ? "Save changes" : `Add member · ${rs(price)}`}
        </button>
      </form>
    </Sheet>
  );
}

export function RenewSheet({ member, onClose }: { member: Member; onClose: () => void }) {
  const { pending, run } = useGym();
  const [plan, setPlan] = useState<string>(member.plan);
  const [method, setMethod] = useState("cash");
  const { data } = useGym();
  const price = data?.plans.find((item) => item.id === plan)?.price ?? 0;

  return (
    <Sheet title={`Renew ${member.firstName}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const ok = await run(() => api.renew(member.id, { plan, method }), `${member.firstName} renewed`);
          if (ok) onClose();
        }}
      >
        <p className="text-sm text-white/55">Current plan ends {member.daysLeft < 0 ? "already" : "on"} the date below. A new term is added from the later of today and that date.</p>
        <PlanFields plan={plan} method={method} onPlan={setPlan} onMethod={setMethod} />
        <button type="submit" disabled={pending} className="w-full rounded-2xl bg-brand py-3.5 font-black text-on-brand disabled:opacity-40">
          Renew · {rs(price)}
        </button>
      </form>
    </Sheet>
  );
}

export function GrantLoginSheet({ member, onClose }: { member: Member; onClose: () => void }) {
  const { pending, run } = useGym();
  const [email, setEmail] = useState(member.email ?? "");
  const [password, setPassword] = useState("");

  return (
    <Sheet title={`App login for ${member.firstName}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const ok = await run(() => api.grantLogin(member.id, { email, password }), `Login created for ${member.firstName}`);
          if (ok) onClose();
        }}
      >
        <p className="text-sm text-white/55">They get an email with the portal link and this password, then sign in at /login.</p>
        <label className="block text-sm text-white/55">
          Email
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white outline-none" />
        </label>
        <AppPasswordField value={password} onChange={setPassword} />
        <button type="submit" disabled={pending || email.trim().length < 3 || password.length < 8} className="w-full rounded-2xl bg-brand py-3.5 font-black text-on-brand disabled:opacity-40">
          Create app login
        </button>
      </form>
    </Sheet>
  );
}

export function RequestSheet({ product, memberId, onClose }: { product: Product; memberId: string; onClose: () => void }) {
  const max = Math.min(20, product.left ?? 12);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const { pending, run } = useGym();
  const label = product.category === "pt" ? "Sessions" : "Quantity";

  return (
    <Sheet title={product.name} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const ok = await run(() => api.createOrder({ memberId, productId: product.id, quantity, note }), "Order placed. Pay at the front desk");
          if (ok) onClose();
        }}
      >
        <ProductPhoto product={product} size={product.imageVersion ? 160 : 64} />
        <p className="text-sm text-white/55">{product.description}</p>
        <p className="text-lg font-black">{rs(product.price)} <span className="text-sm font-medium text-white/45">{product.unit}</span></p>
        {product.availability === "low" && <p className="text-sm font-bold text-amber-300">{product.left === null ? "Low stock" : `Only ${product.left} left`}</p>}
        <div className="flex items-center justify-between">
          <span className="font-semibold">{label}</span>
          <div className="flex items-center gap-3">
            <button type="button" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xl" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>–</button>
            <span className="w-6 text-center font-black">{quantity}</span>
            <button type="button" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xl" onClick={() => setQuantity((value) => Math.min(max, value + 1))}>+</button>
          </div>
        </div>
        <label className="block text-sm text-white/55">
          Note for the gym (optional)
          <textarea maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} className="mt-1 h-24 w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none" />
          <span className="mt-1 block text-right text-xs">{note.length}/200</span>
        </label>
        <button type="submit" disabled={pending || max < 1} className="w-full rounded-2xl bg-brand py-3.5 font-black text-on-brand disabled:opacity-40">
          Buy · {rs(product.price * quantity)}
        </button>
        <p className="text-center text-xs text-white/40">No payment in the app. Pay cash, card, JazzCash or Easypaisa at the front desk.</p>
      </form>
    </Sheet>
  );
}

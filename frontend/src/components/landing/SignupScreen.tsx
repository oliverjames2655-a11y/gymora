"use client";

import { ArrowLeft, Check, Copy, MailCheck, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PRODUCT } from "@/lib/company";
import { api } from "@/lib/api";
import { rs } from "@/lib/format";
import { LOOKS, TRIAL_DAYS, type Billing, type SignupResult } from "@/lib/signup";
import { ApiError } from "@/lib/supabase";
import { DEFAULT_COLORS, initials, themeCss } from "@/lib/theme";
import { ThemeToggle } from "../ThemeToggle";
import { Logo } from "../ui";
import { BrandingFields, slugify, type BrandingForm } from "../vendor/BrandingFields";
import { AppPasswordField } from "../vendor/AppPasswordField";
import { Button, Field, Input } from "../vendor/kit";
import { BillingSwitch, PlanCards } from "./PlanPicker";
import { usePlans } from "./usePlans";
import "./landing.css";

const STEPS = ["Plan", "Your gym", "Look"];
const TITLES = ["Pick your plan", "Tell us about your gym", "Make it look like yours"];

export function SignupScreen() {
  const params = useSearchParams();
  const source = usePlans();
  const [picked, setPicked] = useState(params.get("plan") ?? "");
  const [billing, setBilling] = useState<Billing>(params.get("billing") === "annual" ? "annual" : "monthly");
  const [step, setStep] = useState(picked ? 1 : 0);
  const [form, setForm] = useState({ name: (params.get("name") ?? "").slice(0, 60), city: "", ownerName: "", phone: "", email: "", appPassword: "", branches: "1" });
  const [branding, setBranding] = useState<BrandingForm>(() => {
    const { primaryColor, secondaryColor, surface } = LOOKS.find((look) => look.id === params.get("look")) ?? DEFAULT_COLORS;
    return { slug: "", logo: null, primaryColor, secondaryColor, surface };
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<SignupResult | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const plan = source.plans?.find((item) => item.id === picked);
  // A link to a plan that is no longer on sale goes back to the choice.
  const current = step > 0 && source.plans && !plan ? 0 : step;
  const slug = slugTouched ? branding.slug : slugify(form.name);
  const taken = useTaken(current === 2 ? slug : "");
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const go = (next: number) => {
    setStep(next);
    setError(null);
    window.scrollTo({ top: 0 });
    window.requestAnimationFrame(() => heading.current?.focus());
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (current === 1) return go(2);
    setBusy(true);
    setError(null);
    try {
      setDone(await api.signup({ ...form, ...branding, slug, plan: picked, cycle: billing, branches: plan && plan.branchLimit > 1 ? Number(form.branches) : 1 }));
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lp min-h-dvh bg-surface-0 pb-16">
      <style>{themeCss(branding)}</style>
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <Link href="/" aria-label={`${PRODUCT} home`}><Logo /></Link>
        <div className="flex items-center gap-3 text-sm"><Link href="/login" className="py-3 font-bold text-white/70 whitespace-nowrap hover:text-white">Log in</Link><ThemeToggle className="max-sm:hidden" /></div>
      </header>
      {done ? <Done result={done} logo={branding.logo} /> : (
        <main className="mx-auto max-w-5xl px-5 pt-6">
          <ol className="flex gap-2" aria-label="Steps">
            {STEPS.map((label, i) => (
              <li key={label} aria-current={i === current ? "step" : undefined} className="flex-1">
                <span className="block h-1.5 overflow-hidden rounded-full bg-white/10"><span className={`block h-full rounded-full bg-brand transition-[width] duration-500 ease-out ${i <= current ? "w-full" : "w-0"}`} /></span>
                <span className={`mt-2 block text-sm font-bold ${i <= current ? "" : "text-white/55"}`}>{label}</span>
              </li>
            ))}
          </ol>
          <div key={current} className="lp-pop">
            <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
              <h1 ref={heading} tabIndex={-1} className="text-4xl leading-tight font-black tracking-tight outline-none">{TITLES[current]}</h1>
              {current === 0 && <BillingSwitch value={billing} onChange={setBilling} />}
            </div>
            {current === 0 ? (
              <>
                <p className="mt-2 text-white/70">Free for {TRIAL_DAYS} days on any plan. You pay nothing now.</p>
                <div className="mt-8">
                  <PlanCards source={source} billing={billing} selected={picked} action={(item) => (
                    <Button tone="primary" className="min-h-12 w-full" onClick={() => { setPicked(item.id); go(1); }}><span className="font-black">{picked === item.id ? `Continue with ${item.name}` : `Choose ${item.name}`}</span></Button>
                  )} />
                </div>
              </>
            ) : (
              <form onSubmit={submit} className="mt-3">
                <p className="text-white/70">
                  {plan ? <><b className="text-white">{plan.name}</b>: {TRIAL_DAYS} days free, then {rs(billing === "annual" ? plan.annualPrice : plan.monthlyPrice)} a {billing === "annual" ? "year" : "month"}. </> : "Loading your plan… "}
                  <button type="button" onClick={() => go(0)} className="font-bold text-brand-ink underline underline-offset-4">Change</button>
                </p>
                {current === 1 ? (
                  <div className="mt-7 grid max-w-3xl gap-5 rounded-3xl border border-white/10 bg-surface-3 p-6 sm:grid-cols-2 [&_input]:text-base">
                    <Field label="Gym name"><Input required minLength={2} maxLength={60} value={form.name} onChange={set("name")} placeholder="Lahore Barbell" autoComplete="organization" /></Field>
                    <Field label="City"><Input required maxLength={40} value={form.city} onChange={set("city")} placeholder="Karachi" autoComplete="address-level2" /></Field>
                    <Field label="Your name"><Input required minLength={2} maxLength={60} value={form.ownerName} onChange={set("ownerName")} placeholder="Faraz Siddiqui" autoComplete="name" /></Field>
                    <Field label="Mobile"><Input required type="tel" inputMode="tel" pattern="(\+?92|0)[\s\-]?3[\d\s\-]{9,12}" title="A mobile like 0300-1234567" value={form.phone} onChange={set("phone")} placeholder="0300-1234567" autoComplete="tel" /></Field>
                    <div className="sm:col-span-2"><Field label="Email" hint="Your login and password are sent here, so check the spelling."><Input required type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" autoComplete="email" /></Field></div>
                    <div className="sm:col-span-2"><AppPasswordField value={form.appPassword} onValue={(appPassword) => setForm((f) => ({ ...f, appPassword }))} email={form.email} /></div>
                    {plan && plan.branchLimit > 1 && <Field label="Branches"><Input required type="number" min={1} max={plan.branchLimit} value={form.branches} onChange={set("branches")} /></Field>}
                  </div>
                ) : (
                  <div className="mt-7">
                    <BrandingFields value={branding} name={form.name} onChange={(patch) => setBranding((b) => ({ ...b, ...patch }))} slugTouched={slugTouched} onSlugTouched={() => setSlugTouched(true)} />
                    <p aria-live="polite" className={`mt-3 text-sm font-bold ${taken ? "text-rose-300" : "text-emerald-300"}`}>
                      {taken === null ? "" : taken ? `/${slug} is already used by another gym. Change the web address above.` : `/${slug} is free.`}
                    </p>
                  </div>
                )}
                {error && <p role="alert" className="mt-5 rounded-xl bg-rose-500/10 px-4 py-3 text-rose-300">{error}</p>}
                <div className="mt-7 flex flex-wrap gap-3">
                  <Button className="min-h-12" onClick={() => go(current - 1)}><ArrowLeft size={16} /> Back</Button>
                  <Button tone="primary" type="submit" disabled={busy || !plan || (current === 2 && taken === true)} className="min-h-12 px-7">
                    <span className="font-black">{current === 1 ? "Next: logo and colours" : busy ? "Creating your gym…" : "Create my gym"}</span>
                  </Button>
                </div>
              </form>
            )}
          </div>
        </main>
      )}
    </div>
  );
}

/** Whether another gym uses this address; null while unknown. The API checks again on submit. */
function useTaken(slug: string) {
  const [answer, setAnswer] = useState<{ slug: string; taken: boolean } | null>(null);
  useEffect(() => {
    if (slug.length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      api.brand(slug).then(
        () => active && setAnswer({ slug, taken: true }),
        (err) => active && err instanceof ApiError && err.status === 404 && setAnswer({ slug, taken: false }),
      );
    }, 400);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [slug]);
  return answer?.slug === slug ? answer.taken : null;
}

function Done({ result, logo }: { result: SignupResult; logo: string | null }) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/${result.slug}`;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {} // the link is on screen to select by hand
  };
  return (
    <main className="mx-auto max-w-xl px-5 pt-10">
      <span className="lp-pop grid h-24 w-24 place-items-center overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--brand),var(--brand-2))] text-3xl font-black text-on-brand">
        {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
        {logo ? <img src={logo} alt="" className="h-full w-full object-contain" /> : initials(result.name)}
      </span>
      <h1 ref={heading} tabIndex={-1} className="mt-6 text-4xl leading-tight font-black tracking-tight break-words outline-none">{result.name} is live</h1>
      <div className="mt-6 flex gap-3 rounded-2xl border border-brand/50 bg-brand/10 p-5">
        <MailCheck className="mt-0.5 shrink-0 text-brand-ink" />
        <p className="leading-relaxed">
          {result.demo ? "This is demo mode, so no login was made. Open your gym directly."
            : result.mailed ? <>We sent your password to <b className="break-all">{result.email}</b>. If you don&apos;t see it, look in Spam.</>
              : <>Your login is <b className="break-all">{result.email}</b>, but the password email did not go out. <Link href="/reset-password" className="font-bold underline underline-offset-4">Set your password here</Link>.</>}
        </p>
      </div>
      <h2 className="mt-9 text-xl font-black">Your gym&apos;s link</h2>
      <p className="mt-1 text-white/70">You and your members both sign in here.</p>
      <p className="mt-3 rounded-xl border border-white/15 bg-surface-1 px-4 py-3.5 font-bold break-all select-all">{url}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className="min-h-11" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy link"}</Button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${result.name} app: ${url}`)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#157f43] px-4 text-sm font-bold text-[#fff]"><MessageCircle size={16} /> Share on WhatsApp</a>
      </div>
      <h2 className="mt-9 text-xl font-black">Give your members access</h2>
      <p className="mt-1 leading-relaxed text-white/70">Sign in, open Members and add each person with their email. Their own login is emailed to them, and they see only their own membership.</p>
      <Link href={`/${result.slug}`} className="mt-7 inline-flex min-h-12 items-center rounded-2xl bg-brand px-7 font-black text-on-brand">Open {result.name}</Link>
    </main>
  );
}

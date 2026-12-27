"use client";

import { ArrowRight, Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PRODUCT } from "@/lib/company";
import { LOOKS, TRIAL_DAYS, signupHref, type Billing } from "@/lib/signup";
import { themeCss } from "@/lib/theme";
import { SiteFooter } from "../site/SiteFooter";
import { ThemeToggle } from "../ThemeToggle";
import { Logo } from "../ui";
import { LiveDemo, START } from "./LiveDemo";
import { DeskScreen, Phone } from "./Phones";
import { BillingSwitch, PlanCards } from "./PlanPicker";
import { ReminderDemo } from "./ReminderDemo";
import { usePlans } from "./usePlans";
import "./landing.css";

const WRAP = "mx-auto w-full max-w-6xl px-5";
const H2 = "max-w-2xl text-4xl leading-[1.05] font-black tracking-tight text-balance sm:text-5xl";
const CTA = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-black text-on-brand transition hover:brightness-110 active:scale-[0.98]";

const TOOLS = [
  ["Entrance QR", "Stick one code at the door. A scan counts only at the gym's location, so nobody checks in from home."],
  ["Renewals", "See who expires this week and renew them in a tap: cash, card, JazzCash or Easypaisa."],
  ["Store and stock", "PT sessions, diet plans and protein. Members request, you hand over, the stock count follows."],
  ["Payments", "Every membership and sale in one list, with this month's total on your home screen."],
  ["Busy hours", "Charts of the last 14 days and your fullest hours, so you know when to add a trainer."],
  ["Phone and computer", "Opens in the browser, dark or light. Nobody has to install anything."],
];

const STEPS = [
  ["Pick a plan", `Every plan starts with ${TRIAL_DAYS} free days. You pay nothing today.`],
  ["Add your gym", "Your name, mobile and email, then your logo and colours. We email your login."],
  ["Invite your members", "Add a member with their email and their own login goes to them. Share your gym's link and they are in."],
];

const FAQ = [
  ["How do I pay?", `Your first ${TRIAL_DAYS} days are free and need no card. After you sign up, our team contacts you on the mobile number you gave to arrange the plan.`],
  ["How do my members get in?", "You add a member at the front desk with their email. They receive a login and open your gym's own link, where they see their membership, visits and your store."],
  ["Do my members pay inside the app?", "No. They pay you at the desk as they do now, and you record it. The app never holds your members' money."],
  ["Can other gyms see my members?", "No. Every gym has its own members, payments and visits, and only your gym's logins can open them."],
  ["Can I change my plan or colours later?", "Yes. Tell us and we change it for you; your members and history stay as they are."],
];

export function Landing() {
  const [typed, setTyped] = useState("");
  const [look, setLook] = useState(LOOKS[0]);
  const [billing, setBilling] = useState<Billing>("monthly");
  const plans = usePlans();
  const name = typed.trim() || "Your Gym";
  const choice = { name: typed.trim(), look: look === LOOKS[0] ? undefined : look.id };

  return (
    <div className="lp overflow-x-clip bg-surface-0">
      {look !== LOOKS[0] && <style>{themeCss(look)}</style>}

      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-surface-0/90 backdrop-blur">
        <div className={`${WRAP} flex h-16 items-center gap-3`}>
          <Link href="/" aria-label={`${PRODUCT} home`}><Logo /></Link>
          <nav aria-label="Main" className="ml-auto flex items-center gap-1 text-sm font-bold">
            <a href="#how" className="hidden rounded-xl px-3 py-3 text-white/70 hover:text-white md:block">How it works</a>
            <a href="#pricing" className="hidden rounded-xl px-3 py-3 text-white/70 hover:text-white sm:block">Pricing</a>
            <Link href="/login" className="rounded-xl px-3 py-3 whitespace-nowrap hover:bg-white/10">Log in</Link>
          </nav>
          <ThemeToggle className="max-sm:hidden" />
          <Link href={signupHref(choice)} className="hidden min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-black text-on-brand sm:inline-flex">Start free</Link>
        </div>
      </header>

      <main>
        <section className="relative">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(50%_70%_at_85%_30%,color-mix(in_oklab,var(--brand)_22%,transparent),transparent),radial-gradient(45%_60%_at_55%_100%,color-mix(in_oklab,var(--brand-2)_16%,transparent),transparent)]" />
          <div className={`${WRAP} relative grid items-center gap-12 pt-14 pb-20 lg:grid-cols-[1.15fr_1fr] lg:pt-16`}>
            <div>
              <h1 className="text-5xl leading-[0.98] font-black tracking-tighter text-balance sm:text-6xl lg:text-7xl">Your gym&apos;s own app, with your name on it</h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/75">Memberships, QR check-ins, reminders and a small store. You run it from your phone, and your members get their own login.</p>
              <div className="mt-8 max-w-lg rounded-3xl border border-white/12 bg-surface-3 p-5">
                <label htmlFor="gym-name" className="font-bold">Try it with your gym&apos;s name</label>
                <input id="gym-name" value={typed} maxLength={24} onChange={(e) => setTyped(e.target.value)} placeholder="Lahore Barbell" autoComplete="organization" className="mt-2 w-full rounded-2xl border border-white/15 bg-surface-1 px-4 py-3.5 text-lg font-bold outline-none placeholder:font-semibold placeholder:text-white/40 focus:border-brand" />
                <div role="radiogroup" aria-label="Colour" className="mt-4 flex flex-wrap gap-1">
                  {LOOKS.map((item) => (
                    <button key={item.id} type="button" role="radio" aria-checked={look === item} aria-label={item.name} title={item.name} onClick={() => setLook(item)} className="group grid h-11 w-11 place-items-center rounded-full">
                      <span className={`h-8 w-8 rounded-full ring-offset-3 ring-offset-surface-3 transition group-hover:scale-110 ${look === item ? "ring-2 ring-white" : ""}`} style={{ background: `linear-gradient(135deg, ${item.primaryColor} 55%, ${item.secondaryColor} 55%)` }} />
                    </button>
                  ))}
                </div>
                <Link href={signupHref(choice)} className={`${CTA} mt-5 w-full`}>Create {typed.trim() || "my gym"} <ArrowRight size={18} className="shrink-0" /></Link>
                <p className="mt-3 text-center text-sm text-white/60">Free for {TRIAL_DAYS} days. No card needed.</p>
              </div>
            </div>
            <div aria-hidden inert className="lp-float mx-auto flex w-full max-w-[310px] justify-center lg:rotate-3">
              <Phone name={name}><DeskScreen desk={START} /></Phone>
            </div>
          </div>
        </section>

        <section id="demo" className="border-y border-white/[0.07] bg-surface-1 py-20 sm:py-24">
          <div className={WRAP}>
            <h2 className={H2}>They tap, you see it</h2>
            <p className="mt-4 max-w-xl text-lg text-white/70">This is the whole idea. Use both phones and follow one member through the door.</p>
            <LiveDemo name={name} />
          </div>
        </section>

        <section className="py-20 sm:py-28">
          <div className={`${WRAP} grid items-center gap-12 lg:grid-cols-2`}>
            <div>
              <h2 className={H2}>Know who stopped coming before they quit</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/70">When a paid-up member stays away for 10 days, they move to the top of your screen. One tap opens WhatsApp with the message already written.</p>
            </div>
            <ReminderDemo name={name} />
          </div>
          <dl className={`${WRAP} mt-20 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3`}>
            {TOOLS.map(([title, text]) => (
              <div key={title} className="border-t border-white/15 pt-5">
                <dt className="text-xl font-black">{title}</dt>
                <dd className="mt-2 leading-relaxed text-white/70">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="how" className="bg-brand py-20 text-on-brand sm:py-24">
          <div className={WRAP}>
            <h2 className={H2}>Running in three steps</h2>
            <div className="relative mt-14">
              <div aria-hidden className="lp-line absolute top-6 right-[calc(33.33%-14px)] left-0 hidden h-1 bg-current md:block" />
              <ol className="grid gap-10 md:grid-cols-3">
                {STEPS.map(([title, text], i) => (
                  <li key={title} className="lp-step relative">
                    <span aria-hidden className="grid h-13 w-13 place-items-center rounded-full border-4 border-current bg-brand text-xl font-black">{i + 1}</span>
                    <h3 className="mt-5 text-2xl font-black">{title}</h3>
                    <p className="mt-2 max-w-xs text-[17px] leading-relaxed font-medium">{text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="pricing" className="py-20 sm:py-28">
          <div className={WRAP}>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <h2 className={H2}>Pick your plan</h2>
                <p className="mt-4 text-lg text-white/70">Choose by the size of your gym. All of them start with {TRIAL_DAYS} free days.</p>
              </div>
              <BillingSwitch value={billing} onChange={setBilling} />
            </div>
            <div className="mt-10">
              <PlanCards source={plans} billing={billing} action={(plan) => <Link href={signupHref({ ...choice, plan: plan.id, billing })} className={`${CTA} w-full`}>Start with {plan.name}</Link>} />
            </div>
          </div>
        </section>

        <section className="border-t border-white/[0.07] py-20 sm:py-24">
          <div className={`${WRAP} grid gap-10 lg:grid-cols-[1fr_1.6fr]`}>
            <h2 className={H2}>Good questions</h2>
            <div>
              {FAQ.map(([question, answer]) => (
                <details key={question} name="faq" className="lp-faq group border-b border-white/12">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-bold [&::-webkit-details-marker]:hidden">
                    {question} <ChevronDown size={20} className="shrink-0 transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <p className="max-w-prose pb-6 leading-relaxed text-white/70">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-white/[0.07] py-20 sm:py-28">
          <div className={WRAP}>
            <div className="relative grid overflow-hidden rounded-[2rem] border border-white/12 bg-surface-3 lg:grid-cols-[1.35fr_1fr]">
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(55%_90%_at_85%_100%,color-mix(in_oklab,var(--brand)_30%,transparent),transparent),radial-gradient(45%_70%_at_0%_0%,color-mix(in_oklab,var(--brand-2)_14%,transparent),transparent)]" />
              <div className="relative min-w-0 px-6 py-12 sm:p-14 lg:py-20">
                <h2 className="text-4xl leading-[1.02] font-black tracking-tight text-balance break-words sm:text-6xl">{typed.trim() ? `${typed.trim()} is ready when you are` : "Your gym is ready when you are"}</h2>
                <p className="mt-5 max-w-md text-lg leading-relaxed text-white/75">Pick a plan, add your logo and send your members the link.</p>
                <Link href={signupHref(choice)} className={`${CTA} mt-8 min-h-14 text-lg max-sm:w-full`}>Start your {TRIAL_DAYS} free days <ArrowRight size={18} className="shrink-0" /></Link>
                <p className="mt-4 flex items-center gap-2 text-sm text-white/70 max-sm:justify-center"><Check size={15} /> No card needed to start</p>
              </div>
              <div aria-hidden inert className="relative h-72 px-6 lg:h-auto">
                <Phone name={name} className="absolute top-0 left-1/2 w-[calc(100%-3rem)] -translate-x-1/2 lg:top-14 lg:rotate-3"><DeskScreen desk={START} /></Phone>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

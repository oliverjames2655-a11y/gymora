"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Building2, CalendarClock, Plus, TrendingUp, Wallet } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { rs } from "@/lib/format";
import { Bars, Button, Empty, GymMark, HealthBadge, Kpi, Label, Panel, PanelHead, PlanChip, StatusBadge, ago, change, fullDate, monthShort, rsShort } from "./kit";
import { OnboardGymModal } from "./modals";
import { useVendor } from "./VendorProvider";

const PLAN_COLORS: Record<string, string> = { starter: "#8b93a1", growth: "#7dd3fc", pro: "var(--brand)" };

export function OverviewView() {
  const { data, can } = useVendor();
  const router = useRouter();
  const [onboarding, setOnboarding] = useState(false);
  if (!data) return null;
  const { totals, series, gyms } = data;
  const attention = gyms.filter((g) => g.health === "risk" || g.health === "watch").sort((a, b) => (a.health === b.health ? b.overdue - a.overdue : a.health === "risk" ? -1 : 1));
  const top = gyms.filter((g) => g.status !== "cancelled").sort((a, b) => b.salesThisMonth - a.salesThisMonth).slice(0, 6);
  const topMax = Math.max(1, ...top.map((g) => g.salesThisMonth));
  const renewals = gyms
    .filter((g) => g.term && !g.upcoming && g.term.endsOn <= data.renewalWindow && g.status !== "cancelled")
    .sort((a, b) => a.term!.endsOn.localeCompare(b.term!.endsOn));
  const planTotal = Math.max(1, data.plans.reduce((s, p) => s + p.gymCount, 0));
  const firstName = data.me.name.split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-white/45">{fullDate(data.today)}</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">Assalam o Alaikum, {firstName}</h1>
          <p className="mt-1 text-white/50">
            {totals.live} gyms running, {totals.usingActively} using the app daily{totals.atRisk ? <>, <span className="text-rose-300">{totals.atRisk} need attention</span></> : null}.
          </p>
        </div>
        {can("gyms") && (
          <Button tone="primary" onClick={() => setOnboarding(true)}><Plus size={16} /> Onboard gym</Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi tone="accent" label="Monthly recurring revenue" value={rs(totals.mrr)} delta={change(totals.mrr, totals.mrrLastMonth)} sub={<>ARR {rsShort(totals.arr)}</>} icon={<TrendingUp size={18} />} />
        <Kpi label="Gyms running" value={`${totals.live}`} sub={<>{totals.active} paid · {totals.trial} trial · {totals.suspended} suspended</>} icon={<Building2 size={18} />} />
        <Kpi label="Collected this month" value={rs(totals.collectedThisMonth)} sub={<>{rsShort(totals.collectedLastMonth)} last month · {rsShort(totals.collectedAll)} all time</>} icon={<Wallet size={18} />} />
        <Kpi tone={totals.overdue ? "bad" : "default"} label="Outstanding" value={rs(totals.outstanding)} sub={totals.overdue ? <>{rs(totals.overdue)} overdue · {totals.overdueCount} invoice{totals.overdueCount === 1 ? "" : "s"}</> : "Nothing overdue"} icon={<AlertTriangle size={18} />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHead title="Our revenue" hint="MRR at month end and cash collected from gyms" action={<Link href="/vendor/billing" className="text-sm font-bold text-brand-ink">Billing →</Link>} />
          <div className="grid gap-6 px-5 pt-4 pb-5 md:grid-cols-2">
            <div>
              <Label>MRR</Label>
              <div className="mt-3"><Bars height={170} points={series.map((p) => ({ label: monthShort(p.month), values: [{ name: "MRR", value: p.mrr, color: "var(--brand)" }] }))} /></div>
            </div>
            <div>
              <Label>Collected</Label>
              <div className="mt-3"><Bars height={170} points={series.map((p) => ({ label: monthShort(p.month), values: [{ name: "Collected", value: p.collected, color: "#7dd3fc" }] }))} /></div>
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHead title="Plan mix" hint={`${planTotal} gyms on a plan`} action={<Link href="/vendor/plans" className="text-sm font-bold text-brand-ink">Plans →</Link>} />
          <div className="px-5 pt-5 pb-5">
            <div className="flex h-3 overflow-hidden rounded-full bg-white/8">
              {data.plans.map((p) => <div key={p.id} style={{ width: `${(p.gymCount / planTotal) * 100}%`, background: PLAN_COLORS[p.id] ?? "#888" }} />)}
            </div>
            <ul className="mt-5 space-y-4">
              {data.plans.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="h-3 w-3 rounded-sm" style={{ background: PLAN_COLORS[p.id] ?? "#888" }} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{p.name}</p>
                    <p className="text-xs text-white/45">{p.gymCount} gyms · {rs(p.monthlyPrice)}/mo</p>
                  </div>
                  <div className="text-right">
                    <p className="font-black">{rsShort(p.mrr)}</p>
                    <p className="text-xs text-white/45">MRR</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 text-sm">
              <div><p className="text-white/45">New gyms (6 mo)</p><p className="mt-1 text-xl font-black text-emerald-300">+{series.reduce((s, p) => s + p.newGyms, 0)}</p></div>
              <div><p className="text-white/45">Churned (6 mo)</p><p className="mt-1 text-xl font-black text-rose-300">−{series.reduce((s, p) => s + p.churned, 0)}</p></div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHead
          title="Sales across all gyms"
          hint="What our gyms earned from memberships and their store, by month"
          action={
            <div className="flex gap-4 text-xs text-white/55">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand" />Memberships</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-violet-400" />Store</span>
            </div>
          }
        />
        <div className="grid gap-6 px-5 pt-4 pb-5 lg:grid-cols-[1fr_280px]">
          <Bars height={200} points={series.map((p) => ({ label: monthShort(p.month), values: [{ name: "Memberships", value: p.membership, color: "var(--brand)" }, { name: "Store", value: p.store, color: "#a78bfa" }] }))} />
          <div className="grid content-start gap-3">
            <div className="rounded-xl bg-white/[0.04] p-4"><Label>This month</Label><p className="mt-2 text-2xl font-black">{rs(totals.gymSalesThisMonth)}</p><p className="mt-1 text-xs text-white/45">Month to date · last month {rsShort(totals.gymSalesLastMonth)}</p></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/[0.04] p-4"><Label>Members</Label><p className="mt-2 text-xl font-black">{totals.members.toLocaleString()}</p></div>
              <div className="rounded-xl bg-white/[0.04] p-4"><Label>Check-ins</Label><p className="mt-2 text-xl font-black">{totals.checkinsThisMonth.toLocaleString()}</p></div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-4"><Label>Store share</Label><p className="mt-2 text-xl font-black">{totals.gymSalesThisMonth ? Math.round((totals.gymStoreThisMonth / totals.gymSalesThisMonth) * 100) : 0}%</p></div>
          </div>
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHead title="Needs attention" hint="Overdue, inactive, lapsed or about to renew" action={<Link href="/vendor/gyms?health=attention" className="text-sm font-bold text-brand-ink">All →</Link>} />
          {attention.length === 0 ? (
            <Empty>Every gym looks healthy.</Empty>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {attention.slice(0, 7).map((g) => (
                <li key={g.id}>
                  <Link href={`/vendor/gyms/${g.id}`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-white/[0.03]">
                    <GymMark name={g.name} logo={g.brand.logo} size={38} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2"><p className="truncate font-bold">{g.name}</p><StatusBadge status={g.displayStatus} /></div>
                      <p className="truncate text-sm text-white/50">{g.reasons.join(" · ")}</p>
                    </div>
                    <HealthBadge health={g.health} />
                    <ArrowRight size={16} className="text-white/30" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHead title="Renewals" hint="Terms ending in the next 14 days" />
          {renewals.length === 0 ? (
            <Empty>No renewals coming up.</Empty>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {renewals.map((g) => (
                <li key={g.id}>
                  <Link href={`/vendor/gyms/${g.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-white/[0.03]">
                    <CalendarClock size={18} className={g.term!.daysLeft <= 3 ? "text-rose-300" : "text-amber-300"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{g.name}</p>
                      <p className="text-xs text-white/45">{g.planName} {g.cycleLabel?.toLowerCase()} · {fullDate(g.term!.endsOn)}</p>
                    </div>
                    <span className="text-sm font-black">{g.term!.daysLeft === 0 ? "Today" : `${g.term!.daysLeft}d`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHead title="Top gyms this month" hint="By membership and store sales" />
          <ul className="mt-3 space-y-1 px-2 pb-3">
            {top.map((g, i) => (
              <li key={g.id}>
                <Link href={`/vendor/gyms/${g.id}`} className="grid grid-cols-[24px_1fr_auto] items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/[0.04]">
                  <span className="text-sm font-black text-white/35">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2"><p className="truncate font-bold">{g.name}</p><PlanChip name={g.planName} /><span className="text-xs text-white/40">{g.city}</span></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/8"><div className="h-full rounded-full bg-brand" style={{ width: `${(g.salesThisMonth / topMax) * 100}%` }} /></div>
                  </div>
                  <span className="text-right font-black">{rsShort(g.salesThisMonth)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <PanelHead title="Recent activity" action={<Link href="/vendor/activity" className="text-sm font-bold text-brand-ink">All →</Link>} />
          <ul className="mt-3 space-y-4 px-5 pb-5">
            {data.activity.slice(0, 6).map((a) => (
              <li key={a.id} className="text-sm">
                <p><b>{a.actorName}</b> <span className="text-white/60">{a.detail}</span></p>
                <p className="mt-0.5 text-xs text-white/40">{a.gymName ? <button type="button" className="hover:text-white" onClick={() => router.push(`/vendor/gyms/${a.gymId}`)}>{a.gymName}</button> : "Team"} · {ago(a.createdAt)}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {onboarding && <OnboardGymModal onClose={() => setOnboarding(false)} onDone={(id) => router.push(`/vendor/gyms/${id}`)} />}
    </div>
  );
}

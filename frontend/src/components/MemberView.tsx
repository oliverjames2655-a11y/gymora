"use client";

import { useState, type ReactNode } from "react";
import { CircleCheckBig } from "lucide-react";
import { api } from "@/lib/api";
import { addDays, CATEGORY, daysLabel, longDate, rs, SOURCE, timeOf, visitLabel, waLink } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useGym } from "./GymProvider";
import { PurchaseHistory } from "./PurchaseHistory";
import { RequestSheet } from "./sheets";
import { TodayWorkout, WorkoutView } from "./WorkoutView";
import { Avatar, Card, ProductPhoto, SectionLabel, StatusPill } from "./ui";

export function MemberView() {
  const { data, tab, memberId, setMemberId, pending, run, isMember } = useGym();
  const [product, setProduct] = useState<Product | null>(null);
  if (!data || !memberId) return null;
  const member = data.members.find((item) => item.id === memberId) ?? data.members[0];
  const planDays = data.plans.find((plan) => plan.id === member.plan)?.days ?? 30;
  const progress = Math.max(0, Math.min(100, (member.daysLeft / planDays) * 100));
  const mine = data.orders.filter((order) => order.memberId === member.id);
  const payments = data.payments.filter((payment) => payment.memberId === member.id);
  const remaining = Math.max(0, 4 - member.streakThisWeek);

  return (
    <div className="space-y-4">
      {!isMember && (
        <label className="block lg:max-w-md">
          <span className="sr-only">Member</span>
          <select value={member.id} onChange={(event) => setMemberId(event.target.value)} className="w-full rounded-2xl border border-white/10 bg-surface-4 px-4 py-3 font-semibold outline-none">
            {data.members.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.status === "expired" ? "expired" : item.status === "active" ? "active" : `${item.daysLeft}d left`}
              </option>
            ))}
          </select>
        </label>
      )}

      {tab === "home" && (
        <>
          <p className="text-white/55">Assalam o Alaikum,</p>
          <h1 className="-mt-3 text-4xl font-black">{member.firstName}</h1>
          <TodayWorkout member={member} />
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-white/55">{member.planLabel} membership</p>
              <StatusPill status={member.status} />
            </div>
            <p className="mt-2 text-4xl font-black tracking-tight">{Math.max(member.daysLeft, 0)} <span className="text-lg font-semibold text-white/50">days left</span></p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-emerald-400" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-sm text-white/50">Valid until <span className="font-semibold text-white">{longDate(member.endsOn)}</span></p>
          </Card>
          <div className="space-y-4 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:rounded-2xl lg:border lg:border-white/10 lg:bg-surface-3 lg:p-8">
          <div className="grid place-items-center py-2">
            <div className={`grid h-52 w-52 place-items-center rounded-full text-center ${member.checkedInToday ? "bg-brand text-on-brand" : "border-4 border-white/10"}`}>
              <div className="px-6">
                <CircleCheckBig className="mx-auto mb-1" />
                <p className="text-2xl leading-tight font-black">{member.checkedInToday ? "Attendance marked" : "Not checked in today"}</p>
                {member.checkedInToday && <p className="text-sm font-semibold">at {timeOf(member.lastVisitAt!)}</p>}
              </div>
            </div>
          </div>
          {!member.checkedInToday && <p className="text-center text-sm text-white/50">Your gym has not set up its entrance QR yet. Check in at the front desk.</p>}
          <p className="text-center text-sm font-semibold text-white/70">{data.gymQuiet ? "Gym is quiet right now" : "Gym is busy right now"}</p>
          </div>
          <Card className="p-4">
            <p className="text-sm text-white/45">Weekly streak</p>
            <p className="text-4xl font-black">{member.streakWeeks} <span className="text-base font-semibold text-white/45">weeks</span></p>
            <p className="text-sm text-white/50">in a row with 4+ visits</p>
            <p className="mt-3 text-sm">This week <span className="font-bold">{member.streakThisWeek} of 4</span> visits</p>
            <p className="text-sm text-white/55">
            {remaining === 0
              ? "This week is already in the streak."
              : member.streakWeeks === 0
                ? `${remaining} more visit${remaining === 1 ? "" : "s"} this week starts a streak.`
                : `${remaining} more visit${remaining === 1 ? "" : "s"} by Sunday to keep your streak.`}
          </p>
          </Card>
          <div className="grid grid-cols-2 gap-2">
            <Card className="p-4"><p className="text-3xl font-black">{member.visitsThisMonth}</p><p className="text-sm text-white/45">visits this month</p></Card>
            <Card className="p-4"><p className="text-3xl font-black">{member.visits30}</p><p className="text-sm text-white/45">last 30 days</p></Card>
          </div>
          </div>
        </>
      )}

      {tab === "workout" && <WorkoutView member={member} />}

      {tab === "visits" && (
        <>
          <h1 className="text-4xl font-black">My visits</h1>
          <p className="text-white/50">{member.visitsThisMonth} this month · {member.streakWeeks}-week streak</p>
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
          <div className="space-y-4">
          <SectionLabel>Last 6 weeks</SectionLabel>
          <Calendar today={data.today} dates={member.visitDates} />
          </div>
          <div className="space-y-4">
          <SectionLabel>Check-ins</SectionLabel>
          <Card className="divide-y divide-white/8">
            {member.recentVisits.length === 0 && <p className="p-4 text-sm text-white/40">No check-ins yet.</p>}
            {member.recentVisits.map((visit) => (
              <div key={visit.at} className="flex items-center justify-between px-4 py-3 text-sm">
                <span>{visitLabel(visit.at, data.today)}</span>
                <span className="text-white/45">{SOURCE[visit.source]}</span>
              </div>
            ))}
          </Card>
          </div>
          </div>
        </>
      )}

      {tab === "store" && (
        <>
          <h1 className="text-4xl font-black">Store</h1>
          <p className="text-sm text-white/50">Buy PT sessions, diet plans, protein and gear. Pay at the front desk; nothing is charged in the app.</p>
          {!data.gym.storeOpen && <Card className="border-amber-400/40 p-4 text-sm font-semibold text-amber-300">Ordering in the app is closed right now. Ask at the front desk.</Card>}
          {(["pt", "diet", "protein", "gear"] as const).filter((category) => data.products.some((item) => item.category === category)).map((category) => (
            <section key={category} className="space-y-2">
              <SectionLabel>{CATEGORY[category]}</SectionLabel>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {data.products.filter((item) => item.category === category).map((item) => {
                const soldOut = item.availability === "out";
                return (
                  <button type="button" key={item.id} disabled={soldOut || !data.gym.storeOpen} onClick={() => setProduct(item)} className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-surface-3 p-3 text-left disabled:opacity-50">
                    <ProductPhoto product={item} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{item.name}</span>
                      <span className="block text-sm text-white/45">{item.description}</span>
                      {soldOut && <span className="text-xs font-bold text-rose-300">Out of stock</span>}
                      {item.availability === "low" && <span className="text-xs font-bold text-amber-300">{item.left === null ? "Low stock" : `Only ${item.left} left`}</span>}
                    </span>
                    <span className="text-right">
                      <span className="block font-black">{rs(item.price)}</span>
                      <span className="text-xs text-white/40">{item.unit}</span>
                    </span>
                  </button>
                );
              })}
              </div>
            </section>
          ))}
          <section className="space-y-2">
            <h2 className="text-lg font-black">My purchases</h2>
            <PurchaseHistory orders={mine} today={data.today} wide />
          </section>
          {product && <RequestSheet product={product} memberId={member.id} onClose={() => setProduct(null)} />}
        </>
      )}

      {tab === "account" && (
        <>
          <div className="flex items-center gap-3">
            <Avatar initials={member.initials} color={member.color} size={56} />
            <div>
              <h1 className="text-2xl font-black">{member.name}</h1>
              <StatusPill status={member.status} />
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
          <div className="space-y-4">
          <Card className="divide-y divide-white/8 text-sm">
            <Line label="Plan" value={member.planLabel} />
            <Line label="Valid until" value={longDate(member.endsOn)} />
            <Line label="Member since" value={longDate(member.joinedOn)} />
            <Line label="Phone" value={member.phone} />
            <Line label="Email" value={member.email || "—"} />
          </Card>
          {(data.gym.address || data.gym.hours || data.gym.deskPhone) && (
            <>
              <SectionLabel>{data.gym.name}</SectionLabel>
              <Card className="divide-y divide-white/8 text-sm">
                {data.gym.hours && <Line label="Timings" value={data.gym.hours} />}
                {data.gym.address && <Line label="Address" value={data.gym.address} />}
                {data.gym.deskPhone && <Line label="Front desk" value={<a href={waLink(data.gym.deskPhone, "Assalam o Alaikum!")} target="_blank" rel="noreferrer" className="text-brand-ink">{data.gym.deskPhone} · WhatsApp</a>} />}
              </Card>
            </>
          )}
          {data.viewer.demo && <><button
            type="button"
            disabled={pending}
            onClick={() => run(() => api.demoPay(member.id), "30 days added. No real charge.")}
            className="w-full rounded-2xl bg-brand py-4 font-black text-on-brand disabled:opacity-40"
          >
            Pay Now · add 30 days
          </button>
          <p className="text-center text-xs text-white/40">Demo mock: no real money is charged. {daysLabel(member.daysLeft)}</p></>}
          </div>
          <div className="space-y-4">
          <SectionLabel>Payment history</SectionLabel>
          <div className="space-y-2">
            {payments.map((payment) => (
              <Card key={payment.id} className="flex items-center justify-between p-4 text-sm">
                <span>
                  <span className="block font-bold">{payment.planLabel} · {payment.methodLabel}</span>
                  <span className="text-white/40">{longDate(payment.periodStart)} → {longDate(payment.periodEnd)}</span>
                </span>
                <span className="font-black">{rs(payment.amount)}</span>
              </Card>
            ))}
          </div>
          </div>
          </div>
        </>
      )}
    </div>
  );
}

function Calendar({ today, dates }: { today: string; dates: string[] }) {
  const set = new Set(dates);
  const [y, m, d] = today.split("-").map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  const weekday = cursor.getUTCDay();
  cursor.setUTCDate(cursor.getUTCDate() + (weekday === 0 ? -6 : 1 - weekday) - 35);
  const start = cursor.toISOString().slice(0, 10);
  const cells = Array.from({ length: 42 }, (_, index) => addDays(start, index));
  return (
    <Card className="p-3">
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-white/40">
        {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => <span key={`${label}-${index}`}>{label}</span>)}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1">
        {cells.map((date) => {
          const future = date > today;
          const visited = set.has(date);
          const isToday = date === today;
          return (
            <span key={date} className={`grid h-9 place-items-center rounded-xl text-xs font-bold ${visited ? "bg-brand-2 text-on-brand-2" : "bg-white/5 text-white/35"} ${isToday ? "ring-2 ring-brand" : ""} ${future && !visited ? "opacity-40" : ""}`}>
              {Number(date.slice(-2))}
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-white/50">
        <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-brand-2" /> Visited</span>
        <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm ring-2 ring-brand" /> Today</span>
      </div>
    </Card>
  );
}

function Line({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <span className="text-white/45">{label}</span>
      <span className="min-w-0 text-right font-semibold break-words">{value}</span>
    </div>
  );
}

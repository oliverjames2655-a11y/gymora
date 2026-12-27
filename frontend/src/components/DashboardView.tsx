"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle, Phone, QrCode, TriangleAlert } from "lucide-react";
import { clock, endsLabel, hourLabel, lastSeen, renewMessage, riskMessage, rs, shortDate, timeOf, waLink, weekday } from "@/lib/format";
import type { Member } from "@/lib/types";
import { useGymHref } from "./BrandProvider";
import { useGym } from "./GymProvider";
import { RenewSheet } from "./sheets";
import { Avatar, Card } from "./ui";

export function DashboardView() {
  const { data, setTab, setFilter, can, isTrainer, refresh } = useGym();
  const gymHref = useGymHref();
  const [renewing, setRenewing] = useState<Member | null>(null);
  const [now, setNow] = useState("");
  useEffect(() => {
    const tick = () => setNow(clock());
    tick();
    const id = window.setInterval(() => {
      tick();
      if (document.visibilityState === "visible") void refresh(); // new check-ins appear by themselves
    }, 30000);
    return () => window.clearInterval(id);
  }, [refresh]);
  if (!data) return null;

  const paid = data.members.filter((member) => member.status !== "expired");
  const atRisk = data.members.filter((member) => member.atRisk).sort((a, b) => (b.daysAbsent ?? 0) - (a.daysAbsent ?? 0));
  const expiring = data.members.filter((member) => member.status === "expiring").sort((a, b) => a.daysLeft - b.daysLeft);
  const todayMembers = data.todayCheckins.map((checkin) => ({
    checkin,
    member: data.members.find((member) => member.id === checkin.memberId),
  })).filter((row) => row.member);

  const open = (filter: "active" | "expiring") => {
    setFilter(filter === "active" ? "active" : "expiring");
    setTab("members");
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-white/50">{now}</p>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-4xl font-black tracking-tight">Front desk</h1>
        <Link href={gymHref("/gate")} className="inline-flex shrink-0 items-center gap-2 rounded-2xl border border-white/10 bg-surface-4 px-4 py-3 text-sm font-bold whitespace-nowrap">
          <QrCode size={16} /> Gate screen
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2 lg:gap-4">
        <Stat icon="✓" label="Active" value={paid.length} hint="paid-up members" tone="text-emerald-300" onClick={() => open("active")} />
        <Stat icon="◌" label="At risk" value={atRisk.length} hint="no visit 10+ days" tone="text-rose-300" onClick={() => open("active")} danger />
        <Stat icon="!" label="Expiring" value={expiring.length} hint="in the next 7 days" tone="text-amber-300" onClick={() => open("expiring")} />
      </div>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="contents lg:block lg:space-y-5">
      <section className="order-1">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-black tracking-wide text-rose-300 uppercase"><TriangleAlert size={14} /> At risk · {atRisk.length}</h2>
          <span className="text-xs text-white/40">Active, no visit 10+ days</span>
        </div>
        <div className="space-y-3">
          {atRisk.length === 0 && <Card className="p-4 text-sm text-white/50">Nobody active has been away for 10 days.</Card>}
          {atRisk.map((member) => (
            <Card key={member.id} className="border-rose-500/40 bg-rose-500/10 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar initials={member.initials} color={member.color} />
                  <div>
                    <p className="font-bold">{member.name}</p>
                    <p className="text-sm text-white/50">Last visit {lastSeen(member.lastVisitAt, data.today)}</p>
                  </div>
                </div>
                <div className="text-right text-rose-300">
                  <p className="text-3xl font-black leading-none">{member.daysAbsent}</p>
                  <p className="text-xs">days absent</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a href={`tel:${member.phone}`} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-surface-6 py-3 font-bold"><Phone size={16} /> Call</a>
                <a href={waLink(member.phone, riskMessage(member))} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1faa59] py-3 font-bold text-[#fff]"><MessageCircle size={16} /> WhatsApp</a>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="order-5 space-y-3">
        <h2 className="text-sm font-black tracking-wide text-white/70 uppercase">Expiring this week</h2>
        {expiring.map((member) => (
          <Card key={member.id} className="flex items-center gap-3 p-3">
            <Avatar initials={member.initials} color={member.color} size={42} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{member.name}</p>
              <p className="text-sm text-amber-300">{endsLabel(member.daysLeft)}</p>
            </div>
            <a aria-label={`Remind ${member.name} on WhatsApp`} href={waLink(member.phone, renewMessage(member))} target="_blank" rel="noreferrer" className="grid h-10 w-10 place-items-center rounded-full bg-[#1faa59] text-[#fff]"><MessageCircle size={16} /></a>
            {!isTrainer && <button type="button" onClick={() => setRenewing(member)} className="rounded-full bg-brand px-3 py-2 text-sm font-black text-on-brand">Renew</button>}
          </Card>
        ))}
      </section>

      <section className="order-6">
        <h2 className="mb-2 text-sm font-black tracking-wide text-white/70 uppercase">Checked in today · {todayMembers.length}</h2>
        <Card className="divide-y divide-white/8">
          {todayMembers.length === 0 && <p className="p-4 text-sm text-white/45">No check-ins yet today.</p>}
          {todayMembers.map(({ member, checkin }) => (
            <div key={`${member!.id}-${checkin.at}`} className="flex items-center gap-3 px-4 py-3">
              <Avatar initials={member!.initials} color={member!.color} size={36} />
              <p className="flex-1 font-semibold">{member!.name}</p>
              <p className="text-sm text-white/50">{timeOf(checkin.at)}</p>
            </div>
          ))}
        </Card>
      </section>
      </div>

      <div className="contents lg:block lg:space-y-5">
      {can("payments") && !isTrainer && <Card className="order-2 p-4">
        <p className="text-sm text-white/50">Revenue in {data.monthLabel}</p>
        <p className="text-4xl font-black tracking-tight">{rs(data.revenue.total)}</p>
        <p className="text-sm text-white/55">Memberships {rs(data.revenue.memberships)} · Add-ons {rs(data.revenue.addons)}</p>
      </Card>}

      <Chart className="order-3" title="Check-ins · last 14 days" items={data.checkins14.map((day) => ({
        key: day.date,
        value: day.count,
        axis: day.date === data.today ? "Today" : weekday(day.date),
        detail: `${weekday(day.date)} ${shortDate(day.date)}${day.date === data.today ? " (today)" : ""}: ${day.count} check-ins`,
      }))} />

      <Chart className="order-4" title="Busiest hours · last 30 days" items={data.hours.map((hour) => ({
        key: String(hour.hour),
        value: hour.count,
        axis: [6, 9, 12, 15, 18, 21].includes(hour.hour) ? hourLabel(hour.hour) : "",
        detail: `${hourLabel(hour.hour)}–${hourLabel(hour.hour + 1)}: ${hour.count} check-ins`,
      }))} />

      </div>
      </div>

      {renewing && <RenewSheet member={renewing} onClose={() => setRenewing(null)} />}
    </div>
  );
}

function Stat({ icon, label, value, hint, tone, onClick, danger = false }: { icon: string; label: string; value: number; hint: string; tone: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-2xl border bg-surface-3 p-3 text-left lg:p-5 ${danger ? "border-rose-400/50" : "border-white/10"}`}>
      <p className={`text-sm font-bold ${tone}`}>{icon} {label}</p>
      <p className="mt-2 text-4xl font-black tracking-tight lg:text-5xl">{value}</p>
      <p className="text-[11px] leading-4 text-white/40">{hint}</p>
    </button>
  );
}

function Chart({ title, items, className = "" }: { title: string; className?: string; items: { key: string; value: number; axis: string; detail: string }[] }) {
  const [table, setTable] = useState(false);
  const [selected, setSelected] = useState(items.length - 1);
  const max = Math.max(...items.map((item) => item.value), 1);
  const current = items[selected];

  return (
    <section className={className}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-black tracking-wide text-white/70 uppercase">{title}</h2>
        <button type="button" onClick={() => setTable((value) => !value)} className="rounded-full bg-white/8 px-3 py-1 text-xs font-bold">{table ? "Chart" : "Table"}</button>
      </div>
      <Card className="p-4">
        {table ? (
          <div className="max-h-64 space-y-1 overflow-auto text-sm">
            {items.map((item, index) => (
              <button type="button" key={item.key} onClick={() => setSelected(index)} className={`flex w-full justify-between rounded-xl px-2 py-1.5 text-left ${index === selected ? "bg-white/8" : ""}`}>
                <span>{item.detail.split(":")[0]}</span>
                <span className="font-bold">{item.value}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="flex h-36 items-end gap-1">
              {items.map((item, index) => (
                <button
                  type="button"
                  key={item.key}
                  aria-label={item.detail}
                  onClick={() => setSelected(index)}
                  className={`flex-1 rounded-t-md ${index === selected ? "bg-brand" : "bg-brand-2/60"}`}
                  style={{ height: `${Math.max(4, (item.value / max) * 100)}%` }}
                />
              ))}
            </div>
            <div className="mt-2 flex gap-1">
              {items.map((item) => (
                <span key={item.key} className="flex-1 truncate text-center text-[9px] text-white/40">{item.axis}</span>
              ))}
            </div>
          </>
        )}
        {current && <p className="mt-3 text-sm text-white/70">{current.detail}</p>}
      </Card>
    </section>
  );
}

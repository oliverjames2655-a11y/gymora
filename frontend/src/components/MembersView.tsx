"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Pencil, Phone, Plus, Search } from "lucide-react";
import { api } from "@/lib/api";
import { daysLabel, lastSeen, longDate, rs, SOURCE, visitLabel, waLink } from "@/lib/format";
import type { Member, Order } from "@/lib/types";
import { useGym } from "./GymProvider";
import { PurchaseHistory } from "./PurchaseHistory";
import { MemberRoutine } from "./RoutinesView";
import { GrantLoginSheet, MemberFormSheet, RenewSheet } from "./sheets";
import { Avatar, Card, StatusPill } from "./ui";

export function MembersView() {
  const { data, filter, setFilter, pending, run, isTrainer } = useGym();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [granting, setGranting] = useState(false);
  if (!data) return null;

  const counts = {
    all: data.members.length,
    active: data.members.filter((member) => member.status !== "expired").length,
    expiring: data.members.filter((member) => member.status === "expiring").length,
    expired: data.members.filter((member) => member.status === "expired").length,
  };
  const needle = query.trim().toLowerCase();
  const members = data.members.filter((member) => {
    const statusOk = filter === "all" || (filter === "active" ? member.status !== "expired" : member.status === filter);
    const textOk = !needle || member.name.toLowerCase().includes(needle) || member.phone.includes(needle);
    return statusOk && textOk;
  });
  const selected = data.members.find((member) => member.id === openId) ?? null;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-4xl font-black tracking-tight">Members</h1>
        {!isTrainer && <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-full bg-brand px-4 py-2.5 font-black text-on-brand"><Plus size={16} /> Add</button>}
      </div>
      <div className="lg:mb-4 lg:flex lg:items-center lg:gap-4">
      <label className="mb-3 flex items-center gap-2 rounded-2xl bg-surface-4 px-4 py-3 text-white/40 lg:mb-0 lg:w-96">
        <Search size={18} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or phone" aria-label="Search members" className="w-full bg-transparent text-white outline-none placeholder:text-white/35" />
      </label>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 lg:mb-0 lg:pb-0">
        {(["all", "active", "expiring", "expired"] as const).map((item) => (
          <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={`rounded-full px-3 py-2 text-sm font-bold capitalize ${filter === item ? "bg-brand text-on-brand" : "bg-surface-5 text-white/75"}`}>
            {item} {counts[item]}
          </button>
        ))}
      </div>
      </div>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3 lg:gap-3">
        {members.length === 0 && <p className="col-span-full py-8 text-center text-sm text-white/40">{isTrainer && data.members.length === 0 ? "No members are assigned to you yet. The gym owner assigns them." : "No members match."}</p>}
        {members.map((member) => (
          <button type="button" key={member.id} onClick={() => { setOpenId(member.id); setRenewing(false); }} className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-surface-3 px-3 py-3 text-left">
            <Avatar initials={member.initials} color={member.color} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{member.name}</span>
              <span className="block truncate text-sm text-white/45">{member.planLabel} · Last in {lastSeen(member.lastVisitAt, data.today)}</span>
            </span>
            <span className="text-right">
              <StatusPill status={member.status} />
              <span className="mt-1 block text-xs text-white/45">{daysLabel(member.daysLeft)}</span>
            </span>
          </button>
        ))}
      </div>
      {adding && <MemberFormSheet onClose={() => setAdding(false)} />}
      {selected && (
        <MemberSheet
          member={selected}
          today={data.today}
          payments={data.payments.filter((payment) => payment.memberId === selected.id)}
          orders={data.orders.filter((order) => order.memberId === selected.id)}
          pending={pending}
          onClose={() => setOpenId(null)}
          onCheckIn={() => run(() => api.checkIn(selected.id, { source: "desk" }), `${selected.firstName} checked in`)}
          onEdit={() => setEditing(true)}
          onRenew={isTrainer ? undefined : () => setRenewing(true)}
          onGrantLogin={!data.viewer.demo && !isTrainer && !selected.loginLinked ? () => setGranting(true) : undefined}
        />
      )}
      {selected && editing && <MemberFormSheet member={selected} onClose={() => setEditing(false)} />}
      {selected && renewing && <RenewSheet member={selected} onClose={() => setRenewing(false)} />}
      {selected && granting && <GrantLoginSheet member={selected} onClose={() => setGranting(false)} />}
    </div>
  );
}

function MemberSheet({
  member,
  today,
  payments,
  orders,
  pending,
  onClose,
  onCheckIn,
  onEdit,
  onRenew,
  onGrantLogin,
}: {
  member: Member;
  today: string;
  payments: { id: string; planLabel: string; methodLabel: string; periodStart: string; periodEnd: string; amount: number }[];
  orders: Order[];
  pending: boolean;
  onClose: () => void;
  onCheckIn: () => void;
  onEdit: () => void;
  onRenew?: () => void;
  onGrantLogin?: () => void;
}) {
  const { data, can } = useGym();
  const trainer = data?.users?.find((user) => user.id === member.trainerId);
  const visits = useMemo(() => member.recentVisits.slice(0, 8), [member]);
  return (
    <div className="fixed inset-0 z-40">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Member" className="absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl lg:top-0 lg:my-auto lg:h-fit lg:max-w-lg lg:rounded-3xl border border-white/10 bg-surface-2 px-5 pt-4 pb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-black">Member</h2>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onEdit} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-on-brand"><Pencil size={14} /><span className="text-sm font-black">Edit</span></button>
            <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/8">×</button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Avatar initials={member.initials} color={member.color} size={56} />
          <div>
            <p className="text-2xl font-black">{member.name}</p>
            <StatusPill status={member.status} />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Card className="p-3"><p className="text-2xl font-black">{Math.max(member.daysLeft, 0)}</p><p className="text-[11px] text-white/45">days left</p></Card>
          <Card className="p-3"><p className="text-2xl font-black">{member.visitsThisMonth}</p><p className="text-[11px] text-white/45">this month</p></Card>
          <Card className="p-3"><p className="text-2xl font-black">{member.visits90}</p><p className="text-[11px] text-white/45">in 90 days</p></Card>
        </div>
        <Card className="mt-3 divide-y divide-white/8 text-sm">
          <Row label="Plan" value={member.planLabel} />
          <Row label="Valid until" value={longDate(member.endsOn)} />
          <Row label="Member since" value={longDate(member.joinedOn)} />
          <Row label="Phone" value={member.phone} />
          <Row label="Email" value={member.email || "—"} />
          {data?.users && <Row label="Trainer" value={trainer?.name ?? "Not assigned"} />}
        </Card>
        <MemberRoutine member={member} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${member.phone}`} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-surface-6 py-3 font-bold"><Phone size={16} /> Call</a>
          <a href={waLink(member.phone, `Assalam o Alaikum ${member.firstName}!`)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1faa59] py-3 font-bold text-[#fff]"><MessageCircle size={16} /> WhatsApp</a>
        </div>
        <button type="button" disabled={pending || member.checkedInToday || member.status === "expired"} onClick={onCheckIn} className="mt-2 w-full rounded-2xl bg-white/10 py-3 font-bold disabled:opacity-40">
          {member.checkedInToday ? "Already checked in today" : "Check in at desk"}
        </button>
        {onRenew && <button type="button" onClick={onRenew} className="mt-2 w-full rounded-2xl bg-brand py-3 font-black text-on-brand">Renew membership</button>}
        {member.loginLinked && <p className="mt-2 text-center text-xs text-white/45">App login is ready. They sign in at /login.</p>}
        {onGrantLogin && (
          <button type="button" onClick={onGrantLogin} className="mt-2 w-full rounded-2xl border border-white/10 py-3 font-bold">Create app login</button>
        )}
        <h3 className="mt-5 text-xs font-bold tracking-[0.16em] text-white/40 uppercase">Recent visits</h3>
        <div className="mt-2 space-y-2">
          {visits.length === 0 && <p className="text-sm text-white/40">No visits yet.</p>}
          {visits.map((visit) => (
            <div key={visit.at} className="flex items-center justify-between text-sm">
              <span>{visitLabel(visit.at, today)}</span>
              <span className="text-white/45">{SOURCE[visit.source]}</span>
            </div>
          ))}
        </div>
        {can("store") && <>
        <h3 className="mt-5 mb-2 text-xs font-bold tracking-[0.16em] text-white/40 uppercase">Store purchases</h3>
        <PurchaseHistory orders={orders} today={today} />
        </>}
        {can("payments") && <>
        <h3 className="mt-5 text-xs font-bold tracking-[0.16em] text-white/40 uppercase">Payments</h3>
        <div className="mt-2 space-y-2">
          {payments.map((payment) => (
            <Card key={payment.id} className="flex items-center justify-between p-3 text-sm">
              <span>
                <span className="block font-bold">{payment.planLabel} · {payment.methodLabel}</span>
                <span className="text-white/45">{longDate(payment.periodStart)} → {longDate(payment.periodEnd)}</span>
              </span>
              <span className="font-black">{rs(payment.amount)}</span>
            </Card>
          ))}
        </div>
        </>}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <span className="text-white/45">{label}</span>
      <span className="truncate font-semibold">{value}</span>
    </div>
  );
}

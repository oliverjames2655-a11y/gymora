"use client";

import { useState } from "react";
import { karachiKey, monthKey, rs, shiftMonth, visitLabel } from "@/lib/format";
import { useGym } from "./GymProvider";
import { Avatar, Card, SectionLabel } from "./ui";

const METHOD_COLOR: Record<string, string> = {
  cash: "#60a5fa",
  card: "#c4b5fd",
  jazzcash: "#fb7185",
  easypaisa: "#4ade80",
  demo: "var(--brand)",
};

export function PaymentsView() {
  const { data } = useGym();
  const [more, setMore] = useState(false);
  if (!data) return null;

  const thisMonth = shiftMonth(data.today, 0);
  const lastMonth = shiftMonth(data.today, -1);
  const inMonth = (at: string, key: string) => monthKey(karachiKey(at)) === key;
  const current = data.payments.filter((payment) => inMonth(payment.createdAt, thisMonth));
  const previous = data.payments.filter((payment) => inMonth(payment.createdAt, lastMonth));
  const currentTotal = current.reduce((sum, payment) => sum + payment.amount, 0);
  const previousTotal = previous.reduce((sum, payment) => sum + payment.amount, 0);
  const byMethod = new Map<string, { label: string; amount: number }>();
  for (const payment of current) {
    const row = byMethod.get(payment.method) ?? { label: payment.methodLabel, amount: 0 };
    row.amount += payment.amount;
    byMethod.set(payment.method, row);
  }
  const methods = [...byMethod.entries()].sort((a, b) => b[1].amount - a[1].amount);
  const max = Math.max(...methods.map((row) => row[1].amount), 1);
  const visible = more ? data.payments : data.payments.slice(0, 8);

  return (
    <div className="space-y-5">
      <h1 className="text-4xl font-black tracking-tight">Payments</h1>
      <div className="grid grid-cols-2 gap-2 lg:gap-4">
        <Card className="p-4">
          <p className="text-sm text-white/45">This month</p>
          <p className="text-2xl font-black">{rs(currentTotal)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-white/45">Last month</p>
          <p className="text-2xl font-black">{rs(previousTotal)}</p>
        </Card>
      </div>
      <div className="space-y-5 lg:grid lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-6 lg:space-y-0">
      <section className="space-y-2">
        <SectionLabel>This month by method</SectionLabel>
        <Card className="space-y-3 p-4">
          {methods.length === 0 && <p className="text-sm text-white/40">No membership payments yet this month.</p>}
          {methods.map(([id, row]) => (
            <div key={id}>
              <div className="mb-1 flex justify-between text-sm">
                <span>{row.label}</span>
                <span className="font-bold">{rs(row.amount)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full" style={{ width: `${(row.amount / max) * 100}%`, background: METHOD_COLOR[id] ?? "var(--brand)" }} />
              </div>
            </div>
          ))}
        </Card>
      </section>
      <section className="space-y-2">
        <SectionLabel>All payments</SectionLabel>
        <Card className="divide-y divide-white/8">
          {visible.map((payment) => (
            <div key={payment.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar initials={payment.memberInitials} color={payment.memberColor} size={38} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{payment.memberName}</p>
                <p className="truncate text-xs text-white/40">{payment.planLabel} · {payment.methodLabel} · {visitLabel(payment.createdAt, data.today)}</p>
              </div>
              <p className="font-black">{rs(payment.amount)}</p>
            </div>
          ))}
        </Card>
        {data.payments.length > 8 && (
          <button type="button" onClick={() => setMore((value) => !value)} className="w-full rounded-2xl bg-white/8 py-3 text-sm font-bold">
            {more ? "Show less" : "Show more"}
          </button>
        )}
      </section>
      </div>
    </div>
  );
}

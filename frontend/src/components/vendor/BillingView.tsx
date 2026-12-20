"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { rs } from "@/lib/format";
import { vendorApi } from "@/lib/vendor-api";
import type { Invoice } from "@/lib/vendor-types";
import { Bars, Button, Empty, Input, InvoiceBadge, Kpi, PageHead, Panel, PanelHead, Segmented, Table, fullDate, monthShort, rsShort } from "./kit";
import { PayInvoiceModal } from "./modals";
import { useVendor } from "./VendorProvider";

type Filter = "open" | "overdue" | "paid" | "void" | "all";

export function BillingView() {
  const { data, can, run, pending } = useVendor();
  const [filter, setFilter] = useState<Filter>("open");
  const [query, setQuery] = useState("");
  const [paying, setPaying] = useState<Invoice | null>(null);

  const list = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.invoices
      .filter((i) => (filter === "all" ? true : filter === "open" ? i.status === "due" : i.state === filter))
      .filter((i) => !q || `${i.number} ${i.gymName}`.toLowerCase().includes(q));
  }, [data, filter, query]);

  if (!data) return null;
  const { totals, series } = data;
  const methods = data.invoices
    .filter((i) => i.status === "paid" && i.method)
    .reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.method!]: (acc[i.method!] ?? 0) + i.amount }), {});
  const methodTotal = Math.max(1, Object.values(methods).reduce((s, n) => s + n, 0));

  return (
    <div>
      <PageHead title="Billing" hint="Invoices we send to gyms and the money collected" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi tone="accent" label="Collected this month" value={rs(totals.collectedThisMonth)} sub={`So far · ${rsShort(totals.collectedLastMonth)} last month`} />
        <Kpi label="Billed this month" value={rs(series[series.length - 1].billed)} sub={`${rsShort(totals.collectedAll)} collected all time`} />
        <Kpi label="Outstanding" value={rs(totals.outstanding)} sub={`${data.invoices.filter((i) => i.status === "due").length} unpaid invoices`} />
        <Kpi tone={totals.overdue ? "bad" : "default"} label="Overdue" value={rs(totals.overdue)} sub={`${totals.overdueCount} past the due date`} />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHead title="Billed vs collected" hint="Last 6 months" action={<div className="flex gap-4 text-xs text-white/55"><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand" />Collected</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-white/25" />Still open</span></div>} />
          <div className="px-5 pt-4 pb-5">
            <Bars height={190} points={series.map((p) => ({ label: monthShort(p.month), values: [{ name: "Collected", value: Math.min(p.collected, p.billed || p.collected), color: "var(--brand)" }, { name: "Still open", value: Math.max(0, p.billed - p.collected), color: "rgba(255,255,255,0.22)" }] }))} />
          </div>
        </Panel>
        <Panel>
          <PanelHead title="How gyms pay" hint="Share of everything collected" />
          <ul className="space-y-4 px-5 pt-5 pb-5">
            {Object.entries(methods).sort((a, b) => b[1] - a[1]).map(([method, amount]) => (
              <li key={method}>
                <div className="flex justify-between text-sm"><span className="font-bold">{method}</span><span className="text-white/60">{rsShort(amount)} · {Math.round((amount / methodTotal) * 100)}%</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/8"><div className="h-full rounded-full bg-sky-300" style={{ width: `${(amount / methodTotal) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { id: "open", label: "Unpaid", count: data.invoices.filter((i) => i.status === "due").length },
            { id: "overdue", label: "Overdue", count: totals.overdueCount },
            { id: "paid", label: "Paid", count: data.invoices.filter((i) => i.status === "paid").length },
            { id: "void", label: "Void", count: data.invoices.filter((i) => i.status === "void").length },
            { id: "all", label: "All", count: data.invoices.length },
          ]}
        />
        <div className="relative w-full max-w-xs">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-white/35" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Invoice # or gym" className="pl-9" aria-label="Search invoices" />
        </div>
      </div>

      <Panel>
        {list.length === 0 ? <Empty>{filter === "open" ? "Nothing unpaid. Every gym is settled." : "No invoices match."}</Empty> : (
          <Table head={["Invoice", "Gym", "Plan", "Issued", "Due", "Amount", "Status", "Paid", ""]}>
            {list.map((inv) => (
              <tr key={inv.id} className="hover:bg-white/[0.03]">
                <td className="px-5 py-3 font-bold">{inv.number}</td>
                <td className="px-5 py-3"><Link href={`/vendor/gyms/${inv.gymId}`} className="font-bold hover:text-brand-ink">{inv.gymName}</Link></td>
                <td className="px-5 py-3 text-white/70">{inv.planName} <span className="text-white/40">{inv.cycle}</span></td>
                <td className="px-5 py-3 whitespace-nowrap text-white/70">{fullDate(inv.issuedOn)}</td>
                <td className="px-5 py-3 whitespace-nowrap text-white/70">{fullDate(inv.dueOn)}{inv.daysOverdue > 0 && <p className="text-xs text-rose-300">{inv.daysOverdue}d late</p>}</td>
                <td className="px-5 py-3 font-bold">{rs(inv.amount)}</td>
                <td className="px-5 py-3"><InvoiceBadge state={inv.state} /></td>
                <td className="px-5 py-3 text-xs text-white/55">{inv.paidOn ? <>{fullDate(inv.paidOn)}<br />{inv.method}</> : "—"}</td>
                <td className="px-5 py-3 text-right whitespace-nowrap">
                  {inv.status === "due" && can("billing") && (
                    <div className="flex justify-end gap-1">
                      <Button className="!px-3 !py-1.5 text-xs" onClick={() => setPaying(inv)}>Record payment</Button>
                      <Button tone="quiet" className="!px-3 !py-1.5 text-xs" disabled={pending} onClick={() => run(() => vendorApi.voidInvoice(inv.id), `${inv.number} voided`)}>Void</Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {paying && <PayInvoiceModal invoice={paying} onClose={() => setPaying(null)} />}
    </div>
  );
}

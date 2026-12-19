"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { rs } from "@/lib/format";
import type { SubState } from "@/lib/vendor-types";
import { Empty, Input, Kpi, PageHead, Panel, PlanChip, Segmented, Select, SubBadge, Table, dateOf, fullDate } from "./kit";
import { useVendor } from "./VendorProvider";

type Filter = "all" | SubState;

export function SubscriptionsView() {
  const { data } = useVendor();
  const [filter, setFilter] = useState<Filter>("current");
  const [plan, setPlan] = useState("all");
  const [cycle, setCycle] = useState("all");
  const [query, setQuery] = useState("");

  const list = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.subscriptions
      .filter((s) => filter === "all" || s.state === filter)
      .filter((s) => plan === "all" || s.plan === plan)
      .filter((s) => cycle === "all" || s.cycle === cycle)
      .filter((s) => !q || s.gymName.toLowerCase().includes(q));
  }, [data, filter, plan, cycle, query]);

  if (!data) return null;
  const current = data.subscriptions.filter((s) => s.state === "current");
  const count = (state: SubState) => data.subscriptions.filter((s) => s.state === state).length;
  const annual = current.filter((s) => s.cycle === "annual").length;

  return (
    <div>
      <PageHead title="Subscriptions" hint="Who subscribed to which plan, when, and for how long" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi tone="accent" label="Current terms" value={`${current.length}`} sub={`${current.filter((s) => s.cycle === "trial").length} on trial`} />
        <Kpi label="Annual vs monthly" value={`${annual} / ${current.filter((s) => s.cycle === "monthly").length}`} sub="paid terms running now" />
        <Kpi label="Booked ahead" value={`${count("upcoming")}`} sub="renewals already scheduled" />
        <Kpi label="Plan changes" value={`${count("changed")}`} sub={`${count("cancelled")} cancelled terms`} />
      </div>

      <div className="mb-4 space-y-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { id: "current", label: "Current", count: current.length },
            { id: "upcoming", label: "Upcoming", count: count("upcoming") },
            { id: "ended", label: "Ended", count: count("ended") },
            { id: "changed", label: "Changed", count: count("changed") },
            { id: "cancelled", label: "Cancelled", count: count("cancelled") },
            { id: "all", label: "All", count: data.subscriptions.length },
          ]}
        />
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-white/35" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search gym" className="pl-9" aria-label="Search subscriptions" />
          </div>
          <Select value={plan} onChange={(e) => setPlan(e.target.value)} className="!w-auto" aria-label="Plan">
            <option value="all">All plans</option>
            {data.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Select value={cycle} onChange={(e) => setCycle(e.target.value)} className="!w-auto" aria-label="Cycle">
            <option value="all">Any cycle</option>
            <option value="trial">Trial</option>
            <option value="monthly">Monthly</option>
            <option value="annual">Annual</option>
          </Select>
        </div>
      </div>

      <Panel>
        {list.length === 0 ? <Empty>No subscriptions match.</Empty> : (
          <Table head={["Gym", "Plan", "Cycle", "Started", "Ends", "Price", "Monthly value", "State", "Set up by"]}>
            {list.map((s) => (
              <tr key={s.id} className="hover:bg-white/[0.03]">
                <td className="px-5 py-3"><Link href={`/vendor/gyms/${s.gymId}`} className="font-bold hover:text-[#d6ff3f]">{s.gymName}</Link></td>
                <td className="px-5 py-3"><PlanChip name={s.planName} /></td>
                <td className="px-5 py-3 text-white/70">{s.cycleLabel}</td>
                <td className="px-5 py-3 whitespace-nowrap text-white/70">{fullDate(s.startsOn)}</td>
                <td className="px-5 py-3 whitespace-nowrap text-white/70">{fullDate(s.endsOn)}</td>
                <td className="px-5 py-3 font-bold">{s.price ? rs(s.price) : "Free"}</td>
                <td className="px-5 py-3 text-white/70">{s.monthlyValue ? rs(s.monthlyValue) : "—"}</td>
                <td className="px-5 py-3"><SubBadge state={s.state} /></td>
                <td className="px-5 py-3 text-white/55">{s.createdByName}<p className="text-xs text-white/35">{dateOf(s.createdAt)}</p></td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

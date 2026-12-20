"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, List, MapPin, Plus, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { rs } from "@/lib/format";
import type { Gym } from "@/lib/vendor-types";
import { Button, Empty, GymMark, HealthBadge, Input, Meter, PageHead, Panel, PlanChip, Segmented, Select, Sparkline, StatusBadge, Table, UsageTag, ago, fullDate, rsShort } from "./kit";
import { OnboardGymModal } from "./modals";
import { useVendor } from "./VendorProvider";

type Filter = "all" | "active" | "trial" | "past_due" | "suspended" | "cancelled" | "attention";
const FILTERS: { id: Filter; label: string; test: (g: Gym) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "active", label: "Active", test: (g) => g.status === "active" },
  { id: "trial", label: "Trial", test: (g) => g.status === "trial" },
  { id: "past_due", label: "Past due", test: (g) => g.displayStatus === "past_due" },
  { id: "suspended", label: "Suspended", test: (g) => g.status === "suspended" },
  { id: "cancelled", label: "Cancelled", test: (g) => g.status === "cancelled" },
  { id: "attention", label: "Needs attention", test: (g) => g.health === "risk" || g.health === "watch" },
];

const SORTS = {
  name: { label: "Name", fn: (a: Gym, b: Gym) => a.name.localeCompare(b.name) },
  mrr: { label: "MRR", fn: (a: Gym, b: Gym) => b.mrr - a.mrr },
  sales: { label: "Gym sales", fn: (a: Gym, b: Gym) => b.salesThisMonth - a.salesThisMonth },
  members: { label: "Members", fn: (a: Gym, b: Gym) => b.now.members - a.now.members },
  renewal: { label: "Renewal date", fn: (a: Gym, b: Gym) => (a.term?.endsOn ?? "9999").localeCompare(b.term?.endsOn ?? "9999") },
  newest: { label: "Newest", fn: (a: Gym, b: Gym) => b.createdAt.localeCompare(a.createdAt) },
};
type SortId = keyof typeof SORTS;

function termLine(gym: Gym) {
  if (gym.status === "cancelled") return `Cancelled ${gym.cancelledAt ? fullDate(gym.cancelledAt.slice(0, 10)) : ""}`;
  if (!gym.term) return "No active term";
  const d = gym.term.daysLeft;
  const when = d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`;
  return `${gym.cycle === "trial" ? "Trial ends" : gym.upcoming ? "Renewed · next term" : "Renews"} ${gym.upcoming ? fullDate(gym.upcoming.startsOn) : when}`;
}

export function GymCard({ gym }: { gym: Gym }) {
  const muted = gym.status === "cancelled";
  return (
    <Link
      href={`/vendor/gyms/${gym.id}`}
      className={`group flex flex-col rounded-2xl border bg-surface-3 p-5 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_12px_40px_-20px_rgba(214,255,63,0.35)] ${gym.health === "risk" ? "border-rose-400/25" : "border-white/10"} ${muted ? "opacity-60 hover:opacity-100" : ""}`}
    >
      <div className="flex items-start gap-3">
        <GymMark name={gym.name} logo={gym.brand.logo} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[1.05rem] font-black group-hover:text-brand-ink">{gym.name}</p>
          <p className="flex items-center gap-1 text-xs text-white/45"><MapPin size={12} />{gym.city}{gym.branches > 1 && ` · ${gym.branches} branches`}{gym.live && " · this demo"}</p>
        </div>
        <StatusBadge status={gym.displayStatus} />
      </div>

      <div className="mt-4 flex items-center gap-2">
        <PlanChip name={gym.planName} />
        <span className="text-xs text-white/45">{gym.cycleLabel}</span>
        <span className="ml-auto text-right">
          <span className="text-lg font-black">{gym.mrr ? rs(gym.mrr) : "—"}</span>
          <span className="text-xs text-white/40"> /mo</span>
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-white/[0.035] p-3">
        <div>
          <p className="text-[11px] text-white/45">Gym sales · this month</p>
          <p className="mt-0.5 font-black">{rsShort(gym.salesThisMonth)}</p>
        </div>
        <div className="flex items-end justify-end">
          <Sparkline values={gym.stats.map((s) => s.membershipRevenue + s.storeRevenue)} color={muted ? "#6b7280" : "var(--brand)"} />
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="flex items-center gap-1 text-white/55"><Users size={12} />{gym.now.members.toLocaleString()} members</span>
          <span className={gym.overLimit ? "font-bold text-rose-300" : "text-white/40"}>{gym.memberLimit ? `of ${gym.memberLimit}` : "Unlimited"}</span>
        </div>
        <Meter value={gym.now.members} max={gym.memberLimit} />
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-xs">
        <span className="flex items-center gap-1.5"><UsageTag usage={gym.usage} /><span className="text-white/35">· {ago(gym.lastActiveAt)}</span></span>
        <HealthBadge health={gym.health} />
      </div>
      <p className={`mt-1.5 truncate text-xs ${gym.health === "risk" ? "text-rose-300/90" : gym.health === "watch" ? "text-amber-200/80" : "text-white/40"}`}>
        {gym.reasons.length ? gym.reasons.join(" · ") : termLine(gym)}
      </p>
    </Link>
  );
}

export function GymsView() {
  const { data, can } = useVendor();
  const router = useRouter();
  const params = useSearchParams();
  const [filter, setFilter] = useState<Filter>(params.get("health") === "attention" ? "attention" : "all");
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState("all");
  const [manager, setManager] = useState("all");
  const [sort, setSort] = useState<SortId>("name");
  const [layout, setLayout] = useState<"grid" | "table">("grid");
  const [onboarding, setOnboarding] = useState(false);

  const list = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const test = FILTERS.find((f) => f.id === filter)!.test;
    return data.gyms
      .filter(test)
      .filter((g) => plan === "all" || g.plan === plan)
      .filter((g) => manager === "all" || (manager === "none" ? !g.accountManagerId : g.accountManagerId === manager))
      .filter((g) => !q || `${g.name} ${g.city} ${g.ownerName} ${g.phone}`.toLowerCase().includes(q))
      .sort(SORTS[sort].fn);
  }, [data, filter, query, plan, manager, sort]);

  if (!data) return null;

  return (
    <div>
      <PageHead
        title="Gyms"
        hint={`${data.totals.gyms} customers · ${data.totals.live} running · ${data.totals.usingActively} using the app daily`}
        action={can("gyms") && <Button tone="primary" onClick={() => setOnboarding(true)}><Plus size={16} /> Onboard gym</Button>}
      />

      <div className="mb-5 space-y-3">
        <Segmented value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ id: f.id, label: f.label, count: data.gyms.filter(f.test).length }))} />
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-white/35" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search gym, city, owner or phone" className="pl-9" aria-label="Search gyms" />
          </div>
          <Select value={plan} onChange={(e) => setPlan(e.target.value)} className="!w-auto" aria-label="Plan">
            <option value="all">All plans</option>
            {data.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Select value={manager} onChange={(e) => setManager(e.target.value)} className="!w-auto" aria-label="Account manager">
            <option value="all">Any manager</option>
            {data.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            <option value="none">Unassigned</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortId)} className="!w-auto" aria-label="Sort">
            {Object.entries(SORTS).map(([id, s]) => <option key={id} value={id}>Sort: {s.label}</option>)}
          </Select>
          <div className="flex rounded-xl border border-white/10 p-1">
            <button type="button" aria-label="Card view" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")} className={`rounded-lg p-1.5 ${layout === "grid" ? "bg-white/12 text-white" : "text-white/45"}`}><LayoutGrid size={16} /></button>
            <button type="button" aria-label="Table view" aria-pressed={layout === "table"} onClick={() => setLayout("table")} className={`rounded-lg p-1.5 ${layout === "table" ? "bg-white/12 text-white" : "text-white/45"}`}><List size={16} /></button>
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <Panel><Empty>No gyms match these filters.</Empty></Panel>
      ) : layout === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((g) => <GymCard key={g.id} gym={g} />)}
        </div>
      ) : (
        <Panel>
          <Table head={["Gym", "Status", "Plan", "MRR", "Members", "Gym sales", "Usage", "Term", "Manager"]}>
            {list.map((g) => (
              <tr key={g.id} onClick={() => router.push(`/vendor/gyms/${g.id}`)} className="cursor-pointer hover:bg-white/[0.03]">
                <td className="px-5 py-3"><div className="flex items-center gap-3"><GymMark name={g.name} logo={g.brand.logo} size={32} /><div><p className="font-bold">{g.name}</p><p className="text-xs text-white/45">{g.city}</p></div></div></td>
                <td className="px-5 py-3"><StatusBadge status={g.displayStatus} /></td>
                <td className="px-5 py-3"><PlanChip name={g.planName} /> <span className="text-xs text-white/45">{g.cycleLabel}</span></td>
                <td className="px-5 py-3 font-bold">{g.mrr ? rs(g.mrr) : "—"}</td>
                <td className={`px-5 py-3 ${g.overLimit ? "text-rose-300" : ""}`}>{g.now.members}{g.memberLimit ? <span className="text-white/35"> / {g.memberLimit}</span> : null}</td>
                <td className="px-5 py-3">{rsShort(g.salesThisMonth)}</td>
                <td className="px-5 py-3"><UsageTag usage={g.usage} /><p className="text-xs text-white/35">{ago(g.lastActiveAt)}</p></td>
                <td className="px-5 py-3 text-xs text-white/60">{g.term ? fullDate(g.term.endsOn) : "—"}</td>
                <td className="px-5 py-3 text-xs text-white/60">{g.accountManagerName ?? "Unassigned"}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}

      {onboarding && <OnboardGymModal onClose={() => setOnboarding(false)} onDone={(id) => router.push(`/vendor/gyms/${id}`)} />}
    </div>
  );
}

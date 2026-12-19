"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { karachiKey } from "@/lib/format";
import { Empty, PageHead, Panel, Segmented, Select, dateOf } from "./kit";
import { useVendor } from "./VendorProvider";

type Kind = "all" | "gym" | "plan" | "license" | "invoice" | "note" | "user";
const KINDS: { id: Kind; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "gym", label: "Gyms" },
  { id: "plan", label: "Plans" },
  { id: "license", label: "Licenses" },
  { id: "invoice", label: "Payments" },
  { id: "note", label: "Notes" },
  { id: "user", label: "Team" },
];
const DOT: Record<string, string> = { gym: "bg-sky-300", plan: "bg-[#d6ff3f]", license: "bg-rose-400", invoice: "bg-emerald-400", note: "bg-violet-300", user: "bg-amber-300" };
const kindOf = (action: string) => action.split(".")[0];
const timeOf = (at: string) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" }).format(new Date(at));

export function ActivityView() {
  const { data } = useVendor();
  const [kind, setKind] = useState<Kind>("all");
  const [actor, setActor] = useState("all");

  const groups = useMemo(() => {
    if (!data) return [];
    const list = data.activity.filter((a) => (kind === "all" || kindOf(a.action) === kind) && (actor === "all" || a.actorId === actor));
    const map = new Map<string, typeof list>();
    for (const a of list) {
      const key = karachiKey(a.createdAt);
      map.set(key, [...(map.get(key) ?? []), a]);
    }
    return [...map.entries()];
  }, [data, kind, actor]);

  if (!data) return null;
  const actors = [...new Map(data.activity.filter((a) => a.actorId).map((a) => [a.actorId!, a.actorName])).entries()];

  return (
    <div>
      <PageHead title="Activity" hint="Every change the team makes, newest first" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={kind} onChange={setKind} options={KINDS} />
        <Select value={actor} onChange={(e) => setActor(e.target.value)} className="!w-auto" aria-label="Team member">
          <option value="all">Anyone</option>
          {actors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </Select>
      </div>
      <Panel className="p-5">
        {groups.length === 0 ? <Empty>No activity matches.</Empty> : (
          <div className="space-y-6">
            {groups.map(([day, items]) => (
              <section key={day}>
                <p className="mb-3 text-xs font-bold tracking-[0.14em] text-white/40 uppercase">{dateOf(items[0].createdAt)}</p>
                <ul className="space-y-1">
                  {items.map((a) => (
                    <li key={a.id} className="grid grid-cols-[72px_12px_1fr] items-start gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.03]">
                      <span className="pt-0.5 text-xs text-white/40">{timeOf(a.createdAt)}</span>
                      <span className={`mt-1.5 h-2.5 w-2.5 rounded-full ${DOT[kindOf(a.action)] ?? "bg-white/40"}`} />
                      <div className="min-w-0 text-sm">
                        <p><b>{a.actorName}</b> <span className="text-white/65">{a.detail}</span></p>
                        {a.gymName && a.gymId && <Link href={`/vendor/gyms/${a.gymId}`} className="text-xs font-bold text-white/45 hover:text-[#d6ff3f]">{a.gymName}</Link>}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

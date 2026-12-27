"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Building2, CreditCard, Dumbbell, ExternalLink, Layers, LayoutDashboard, Repeat, Users } from "lucide-react";
import type { ReactNode } from "react";
import { PRODUCT } from "@/lib/company";
import { SignOutButton } from "../SignOutButton";
import { ThemeToggle } from "../ThemeToggle";
import { Button } from "./kit";
import { useVendor } from "./VendorProvider";

const NAV = [
  { href: "/vendor", label: "Overview", icon: LayoutDashboard },
  { href: "/vendor/gyms", label: "Gyms", icon: Building2 },
  { href: "/vendor/subscriptions", label: "Subscriptions", icon: Repeat },
  { href: "/vendor/billing", label: "Billing", icon: CreditCard },
  { href: "/vendor/plans", label: "Plans", icon: Layers },
  { href: "/vendor/team", label: "Team", icon: Users },
  { href: "/vendor/activity", label: "Activity", icon: Activity },
];

function Brand() {
  return (
    <Link href="/vendor" className="flex items-center gap-2.5">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-on-brand">
        <Dumbbell size={20} strokeWidth={2.5} />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-black tracking-tight">
          {PRODUCT.slice(0, 3)}<span className="text-brand-ink">{PRODUCT.slice(3)}</span>
        </span>
        <span className="block text-[10px] font-bold tracking-[0.2em] text-white/40 uppercase">Vendor console</span>
      </span>
    </Link>
  );
}

export function VendorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data, error, userId, setUserId, refresh } = useVendor();
  const active = (href: string) => (href === "/vendor" ? pathname === "/vendor" : pathname.startsWith(href));
  const counts: Record<string, number | undefined> = {
    "/vendor/gyms": data?.totals.atRisk || undefined,
    "/vendor/billing": data?.totals.overdueCount || undefined,
  };

  return (
    <div className="min-h-dvh bg-surface-0 lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-white/[0.07] bg-surface-1 px-4 py-6 lg:flex">
        <div className="px-2"><Brand /></div>
        <nav className="mt-8 flex-1 space-y-1" aria-label="Vendor">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition ${active(href) ? "bg-brand text-on-brand" : "text-white/60 hover:bg-white/[0.06] hover:text-white"}`}
            >
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              {counts[href] && <span className={`rounded-full px-2 py-0.5 text-[11px] ${active(href) ? "bg-black/15" : "bg-rose-500/20 text-rose-300"}`}>{counts[href]}</span>}
            </Link>
          ))}
        </nav>
        <Link href="/app" className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-bold text-white/60 hover:bg-white/[0.06] hover:text-white">
          <ExternalLink size={16} /> Open gym app
        </Link>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-surface-0/90 backdrop-blur">
          <div className="flex items-center justify-between gap-4 px-5 py-3 lg:px-8">
            <div className="lg:hidden"><Brand /></div>
            <p className="hidden text-sm text-white/45 lg:block">
              {data ? <>Managing <b className="text-white">{data.totals.gyms} gyms</b> · {data.totals.live} running</> : "Loading…"}
            </p>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              {data && (
                <span className={`hidden rounded-full px-2.5 py-1 text-[11px] font-bold sm:inline ${data.mode === "supabase" ? "bg-emerald-400/15 text-emerald-300" : "bg-white/8 text-white/55"}`}>
                  {data.mode === "supabase" ? "Supabase" : "Local data"}
                </span>
              )}
              {data?.auth && <span className="hidden text-sm font-bold sm:inline">{data.me.name} · {data.me.roleLabel}</span>}
              {data?.auth && <SignOutButton />}
              {data && !data.auth && (
                <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-surface-3 py-1 pr-1 pl-3">
                  <span className="hidden text-xs text-white/45 sm:inline">Signed in as</span>
                  <select
                    aria-label="Signed in as"
                    value={userId ?? ""}
                    onChange={(e) => setUserId(e.target.value)}
                    className="rounded-lg bg-surface-1 px-2 py-1.5 text-sm font-bold text-white outline-none"
                  >
                    {data.users.filter((u) => u.status === "active").map((u) => (
                      <option key={u.id} value={u.id}>{u.name} · {u.roleLabel}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-4 pb-3 lg:hidden" aria-label="Vendor sections">
            {NAV.map(({ href, label }) => (
              <Link key={href} href={href} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold ${active(href) ? "bg-brand text-on-brand" : "bg-white/[0.06] text-white/65"}`}>
                {label}
              </Link>
            ))}
          </nav>
        </header>

        <main className="px-5 py-6 lg:px-8 lg:py-8">
          {data ? (
            children
          ) : error ? (
            <div className="mx-auto mt-20 max-w-md rounded-2xl border border-rose-400/30 bg-rose-400/[0.06] p-6 text-center">
              <p className="font-bold text-rose-200">{error}</p>
              <Button tone="primary" className="mt-4" onClick={() => void refresh()}>Try again</Button>
              <div className="mt-3"><SignOutButton /></div>
            </div>
          ) : (
            <p className="mt-20 animate-pulse text-center text-sm text-white/45">Loading vendor data…</p>
          )}
        </main>
      </div>
    </div>
  );
}

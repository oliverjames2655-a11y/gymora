"use client";

import { useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import { api } from "@/lib/api";
import { CATEGORY, karachiKey, monthKey, rs, visitLabel } from "@/lib/format";
import type { Order } from "@/lib/types";
import { useGym } from "./GymProvider";
import { Avatar, Card } from "./ui";

export function StoreView() {
  const { data, pending, run } = useGym();
  const [tab, setTab] = useState<"requests" | "history" | "stock">("requests");
  if (!data) return null;

  const done = data.orders.filter((order) => order.status === "done");
  const open = data.orders.filter((order) => order.status === "requested");
  const month = monthKey(data.today);
  const monthDone = done.filter((order) => monthKey(karachiKey(order.createdAt)) === month);
  const total = done.reduce((sum, order) => sum + order.amount, 0);
  const monthTotal = monthDone.reduce((sum, order) => sum + order.amount, 0);
  const openTotal = open.reduce((sum, order) => sum + order.amount, 0);
  const categories = (["pt", "diet", "protein"] as const).map((category) => ({
    category,
    count: done.filter((order) => order.category === category).length,
    amount: done.filter((order) => order.category === category).reduce((sum, order) => sum + order.amount, 0),
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-4xl font-black tracking-tight">Store</h1>
        <p className="text-white/50">PT sessions, diet plans and protein</p>
      </div>
      <Card className="p-4 lg:p-6">
        <p className="text-sm text-white/50">Total add-on earnings</p>
        <p className="text-4xl font-black tracking-tight">{rs(total)}</p>
        <p className="text-sm text-white/50">{done.length} done orders · {data.monthLabel} {rs(monthTotal)}</p>
        <div className="mt-3 divide-y divide-white/8 border-t border-white/8">
          {categories.map((row) => (
            <div key={row.category} className="flex items-center justify-between py-2.5 text-sm">
              <span>{CATEGORY[row.category]} · {row.count}</span>
              <span className="font-bold">{rs(row.amount)}</span>
            </div>
          ))}
        </div>
        <p className="text-sm text-white/70">Not counted yet: <span className="font-bold text-amber-300">{rs(openTotal)}</span> in {open.length} open requests. Mark them done once delivered and paid.</p>
      </Card>
      <div className="flex gap-2">
        {([
          ["requests", `Requests ${open.length ? `${open.length} open` : ""}`.trim()],
          ["history", "History"],
          ["stock", "Stock"],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`rounded-2xl px-4 py-3 text-sm font-bold ${tab === id ? "bg-brand text-on-brand" : "bg-surface-5 text-white/75"}`}>{label}</button>
        ))}
      </div>
      {tab === "requests" && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {open.length === 0 && <p className="text-sm text-white/40">No open requests.</p>}
          {open.map((order) => <OrderCard key={order.id} order={order} today={data.today} pending={pending} onDone={() => run(() => api.doneOrder(order.id), "Marked done")} onCancel={() => run(() => api.cancelOrder(order.id), "Request cancelled")} />)}
        </div>
      )}
      {tab === "history" && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.orders.filter((order) => order.status !== "requested").map((order) => <OrderCard key={order.id} order={order} today={data.today} />)}
        </div>
      )}
      {tab === "stock" && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <p className="col-span-full text-sm text-white/45">PT sessions and diet plans are services, so only protein has stock.</p>
          {data.products.filter((product) => product.trackStock).map((product) => {
            const stock = product.stock ?? 0;
            return (
              <Card key={product.id} className="flex items-center gap-3 p-3">
                <span className="text-2xl">{product.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{product.name}</p>
                  <p className="text-sm text-white/45">{rs(product.price)}</p>
                  {stock === 0 && <p className="text-xs font-bold text-rose-300">Out of stock</p>}
                  {stock > 0 && stock <= 3 && <p className="text-xs font-bold text-amber-300">Low stock</p>}
                </div>
                <button type="button" aria-label={`Remove one ${product.name}`} disabled={pending || stock === 0} onClick={() => run(() => api.stock(product.id, -1))} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 disabled:opacity-30"><Minus size={16} /></button>
                <span className="w-6 text-center font-black">{stock}</span>
                <button type="button" aria-label={`Add one ${product.name}`} disabled={pending} onClick={() => run(() => api.stock(product.id, 1))} className="grid h-9 w-9 place-items-center rounded-full bg-white/10"><Plus size={16} /></button>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, today, pending = false, onDone, onCancel }: { order: Order; today: string; pending?: boolean; onDone?: () => void; onCancel?: () => void }) {
  const title = order.quantity > 1 ? `${order.quantity} × ${order.productName}` : order.productName;
  const tone = order.status === "done" ? "text-emerald-300" : order.status === "cancelled" ? "text-rose-300" : "text-amber-300";
  return (
    <Card className="p-4">
      <div className="flex gap-3">
        <span className="text-2xl">{order.emoji}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold">{title}</p>
            <p className="font-black">{rs(order.amount)}</p>
          </div>
          <p className="text-xs text-white/40">{CATEGORY[order.category]}</p>
          <div className="mt-2 flex items-center gap-2">
            <Avatar initials={order.memberInitials} color={order.memberColor} size={28} />
            <div>
              <p className="text-sm font-semibold">{order.memberName}</p>
              <p className="text-xs text-white/40">{order.status === "requested" ? "Requested" : order.status === "done" ? "Done" : "Cancelled"} {visitLabel(order.createdAt, today)}</p>
            </div>
            <span className={`ml-auto text-xs font-bold ${tone}`}>{order.status === "requested" ? "Requested" : order.status === "done" ? "Done" : "Cancelled"}</span>
          </div>
          {order.note && <p className="mt-2 text-sm text-white/55">{order.note}</p>}
        </div>
      </div>
      {onDone && onCancel && (
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <button type="button" disabled={pending} onClick={onDone} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-brand py-3 font-black text-on-brand disabled:opacity-40"><Check size={16} /> Mark done</button>
          <button type="button" aria-label={`Cancel request: ${title} for ${order.memberName}`} disabled={pending} onClick={onCancel} className="inline-flex items-center gap-1 rounded-2xl border border-rose-400/40 px-4 py-3 font-bold text-rose-300"><X size={16} /> Cancel</button>
        </div>
      )}
    </Card>
  );
}

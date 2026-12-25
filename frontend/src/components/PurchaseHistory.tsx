import { rs, visitLabel } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Card } from "./ui";

const STATUS = {
  requested: ["Waiting at the desk", "text-amber-300"],
  done: ["Received", "text-emerald-300"],
  cancelled: ["Cancelled", "text-rose-300"],
} as const;

export function PurchaseSummary({ orders }: { orders: Order[] }) {
  const done = orders.filter((order) => order.status === "done");
  return (
    <Card className="flex items-center justify-between p-4 text-sm">
      <span className="text-white/55">{done.length} purchase{done.length === 1 ? "" : "s"} received</span>
      <span className="text-lg font-black">{rs(done.reduce((sum, order) => sum + order.amount, 0))}</span>
    </Card>
  );
}

/** One member's store orders, newest first. The API sends a member only their own. */
export function PurchaseHistory({ orders, today, wide = false }: { orders: Order[]; today: string; wide?: boolean }) {
  if (orders.length === 0) return <p className="text-sm text-white/40">No purchases yet.</p>;
  return (
    <div className="space-y-2">
      <PurchaseSummary orders={orders} />
      <div className={`grid gap-2 ${wide ? "md:grid-cols-2 xl:grid-cols-3" : ""}`}>
        {orders.map((order) => {
          const [label, tone] = STATUS[order.status];
          return (
            <Card key={order.id} className="flex items-center gap-3 p-3 text-sm">
              <span className="text-xl">{order.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{order.quantity > 1 ? `${order.quantity} × ` : ""}{order.productName}</span>
                <span className="block text-xs text-white/45">{visitLabel(order.createdAt, today)}</span>
                <span className={`text-xs font-bold ${tone}`}>{label}</span>
              </span>
              <span className="font-black">{rs(order.amount)}</span>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

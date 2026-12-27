"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Ban, CalendarClock, Mail, MapPin, Pause, Pencil, Phone, Play, RefreshCw, Repeat, Send, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { rs, waLink } from "@/lib/format";
import { vendorApi } from "@/lib/vendor-api";
import type { Gym, Invoice } from "@/lib/vendor-types";
import { Bars, Button, Empty, Field, GymMark, HealthBadge, Input, InvoiceBadge, Kpi, Label, Meter, Modal, Panel, PanelHead, PlanChip, Select, StatusBadge, SubBadge, Table, Textarea, UsageTag, ago, dateOf, fullDate, monthShort, rsShort } from "./kit";
import { AppPasswordField } from "./AppPasswordField";
import { BrandingFields, type BrandingForm } from "./BrandingFields";
import { CancelModal, ChangePlanModal, PayInvoiceModal, RenewModal, SuspendModal } from "./modals";
import { useVendor } from "./VendorProvider";

type Dialog = "plan" | "renew" | "suspend" | "cancel" | "edit" | "user" | null;

function AddGymUserModal({ gym, onClose }: { gym: Gym; onClose: () => void }) {
  const { run, pending } = useVendor();
  const [form, setForm] = useState({ name: "", email: "", role: "desk" });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => vendorApi.addGymUser(gym.id, form), `${form.name.trim()} added. Login emailed to ${form.email.trim()}`)) onClose();
  };
  return (
    <Modal title={`Add a user to ${gym.name}`} hint="A password is generated and emailed to them from GymManagement's mailbox." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name"><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoFocus placeholder="Ali Raza" required /></Field>
        <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="ali@gym.pk" required /></Field>
        <Field label="Role">
          <Select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
            <option value="owner">Owner</option>
            <option value="desk">Manager</option>
            <option value="trainer">Trainer</option>
          </Select>
        </Field>
        <div className="flex justify-end gap-2">
          <Button tone="quiet" onClick={onClose}>Cancel</Button>
          <Button tone="primary" type="submit" disabled={pending}>Add user</Button>
        </div>
      </form>
    </Modal>
  );
}

function EditGymModal({ gym, onClose }: { gym: Gym; onClose: () => void }) {
  const { run, pending } = useVendor();
  const [form, setForm] = useState({ name: gym.name, city: gym.city, ownerName: gym.ownerName, phone: gym.phone, email: gym.email ?? "", branches: String(gym.branches) });
  const [branding, setBranding] = useState<BrandingForm>({ slug: gym.brand.slug, logo: gym.brand.logo, primaryColor: gym.brand.primaryColor, secondaryColor: gym.brand.secondaryColor, surface: gym.brand.surface });
  const [appPassword, setAppPassword] = useState("");
  const [disconnect, setDisconnect] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => vendorApi.updateGym(gym.id, { ...form, ...branding, branches: Number(form.branches), appPassword: disconnect ? null : appPassword }), "Gym details saved")) onClose();
  };
  return (
    <Modal title="Edit gym details & branding" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Gym name"><Input value={form.name} onChange={set("name")} /></Field>
          <Field label="City"><Input value={form.city} onChange={set("city")} /></Field>
          <Field label="Owner name"><Input value={form.ownerName} onChange={set("ownerName")} /></Field>
          <Field label="Owner mobile"><Input value={form.phone} onChange={set("phone")} /></Field>
          <Field label="Email"><Input value={form.email} onChange={set("email")} type="email" required /></Field>
          <Field label="Branches"><Input value={form.branches} onChange={set("branches")} type="number" min={1} /></Field>
        </div>
        {gym.mailFrom && (
          <div className="rounded-xl bg-white/[0.04] p-4 text-sm">
            <p>Member emails go directly from <b className="break-all">{gym.mailFrom}</b>.</p>
            <label className="mt-2 flex items-center gap-2 text-white/70"><input type="checkbox" checked={disconnect} onChange={(e) => setDisconnect(e.target.checked)} /> Stop this and delete the saved app password</label>
          </div>
        )}
        {!disconnect && <AppPasswordField value={appPassword} onValue={setAppPassword} email={form.email} label={gym.mailFrom ? "New app password (leave empty to keep the saved one)" : undefined} />}
        <BrandingFields value={branding} name={form.name} onChange={(patch) => setBranding((b) => ({ ...b, ...patch }))} />
        <div className="flex justify-end gap-2">
          <Button tone="quiet" onClick={onClose}>Cancel</Button>
          <Button tone="primary" type="submit" disabled={pending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <span className="text-white/45">{label}</span>
      <span className="text-right font-bold">{children}</span>
    </div>
  );
}

export function GymDetailView() {
  const { id } = useParams<{ id: string }>();
  const { data, can, run, pending } = useVendor();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [note, setNote] = useState("");
  if (!data) return null;
  const gym = data.gyms.find((g) => g.id === id);
  if (!gym) {
    return (
      <Panel className="mx-auto max-w-lg p-8 text-center">
        <p className="font-bold">This gym does not exist.</p>
        <Link href="/vendor/gyms" className="mt-3 inline-block text-sm font-bold text-brand-ink">Back to gyms</Link>
      </Panel>
    );
  }

  const subs = data.subscriptions.filter((s) => s.gymId === gym.id);
  const invoices = data.invoices.filter((i) => i.gymId === gym.id);
  const timeline = data.activity.filter((a) => a.gymId === gym.id);
  const gymUsers = data.gymUsers.filter((u) => u.gymId === gym.id);
  const prev = gym.stats[gym.stats.length - 2];
  const firstName = gym.ownerName.split(" ")[0];
  const reminder = gym.overdue
    ? `Assalam o Alaikum ${firstName}! GymManagement se baat ho rahi hai. ${gym.name} ki ${rs(gym.overdue)} ki invoice overdue hai. Meherbani kar ke jaldi clear kar dein taa ke service chalti rahe. Shukriya!`
    : `Assalam o Alaikum ${firstName}! GymManagement se baat ho rahi hai. ${gym.name} ke account ke hawale se rabta kar rahe hain.`;

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => vendorApi.addNote(gym.id, note), "Note added")) setNote("");
  };

  return (
    <div>
      <Link href="/vendor/gyms" className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-white/50 hover:text-white"><ArrowLeft size={16} /> All gyms</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <GymMark name={gym.name} logo={gym.brand.logo} size={56} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-black tracking-tight">{gym.name}</h1>
              <StatusBadge status={gym.displayStatus} />
              <HealthBadge health={gym.health} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/50">
              <span className="flex items-center gap-1"><MapPin size={14} />{gym.city}</span>
              <span>{gym.branches} branch{gym.branches === 1 ? "" : "es"}</span>
              <span>Customer since {dateOf(gym.createdAt)}</span>
              <Link href={`/${gym.brand.slug}`} target="_blank" className="font-bold text-brand-ink">/{gym.brand.slug} ↗</Link>
              {gym.live && <span className="font-bold text-white/60">Connected to the demo gym app</span>}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("subs") && gym.status !== "suspended" && (
            <Button tone="primary" onClick={() => setDialog("plan")}><Repeat size={16} />{gym.status === "cancelled" ? "Restart license" : gym.status === "trial" ? "Convert trial" : "Change plan"}</Button>
          )}
          {can("subs") && gym.status === "active" && !gym.upcoming && gym.cycle !== "trial" && (
            <Button onClick={() => setDialog("renew")}><RefreshCw size={16} />Renew</Button>
          )}
          {can("license") && gym.status === "suspended" && (
            <Button tone="primary" disabled={pending} onClick={() => run(() => vendorApi.reactivate(gym.id), `${gym.name} reactivated`)}><Play size={16} />Reactivate</Button>
          )}
          {can("license") && (gym.status === "active" || gym.status === "trial") && (
            <Button onClick={() => setDialog("suspend")}><Pause size={16} />Suspend</Button>
          )}
          {can("license") && gym.status !== "cancelled" && (
            <Button tone="danger" onClick={() => setDialog("cancel")}><Ban size={16} />Cancel license</Button>
          )}
        </div>
      </div>

      {gym.reasons.length > 0 && gym.health !== "healthy" && (
        <div className={`mb-6 rounded-2xl border px-5 py-3 text-sm ${gym.health === "risk" ? "border-rose-400/30 bg-rose-400/[0.06] text-rose-200" : gym.health === "churned" ? "border-white/10 bg-white/[0.03] text-white/60" : "border-amber-400/30 bg-amber-400/[0.06] text-amber-100"}`}>
          <b>{gym.health === "churned" ? "Churned" : gym.health === "risk" ? "At risk" : "Keep an eye on"}:</b> {gym.reasons.join(" · ")}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi tone="accent" label="Pays us" value={gym.mrr ? rs(gym.mrr) : "—"} sub={gym.mrr ? `per month · ${rsShort(gym.lifetimePaid)} lifetime` : `${rsShort(gym.lifetimePaid)} lifetime`} />
        <Kpi label="Members" value={gym.now.members.toLocaleString()} sub={`${gym.now.activeMembers} active · ${gym.memberLimit ? `limit ${gym.memberLimit}` : "no limit"}`} icon={<Users size={18} />} />
        <Kpi label="Check-ins this month" value={gym.now.checkins.toLocaleString()} sub={prev ? `So far · ${prev.checkins.toLocaleString()} last month` : "So far"} />
        <Kpi label="Gym sales this month" value={rsShort(gym.salesThisMonth)} sub={`${rsShort(gym.now.storeRevenue)} from store${prev ? ` · ${rsShort(prev.membershipRevenue + prev.storeRevenue)} last month` : ""}`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel>
            <PanelHead
              title="Gym sales"
              hint="Memberships and store, last 6 months"
              action={
                <div className="flex gap-4 text-xs text-white/55">
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand" />Memberships</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-violet-400" />Store</span>
                </div>
              }
            />
            <div className="grid gap-6 px-5 pt-4 pb-5 md:grid-cols-[1fr_220px]">
              <Bars height={180} points={gym.stats.map((s) => ({ label: monthShort(s.month), values: [{ name: "Memberships", value: s.membershipRevenue, color: "var(--brand)" }, { name: "Store", value: s.storeRevenue, color: "#a78bfa" }] }))} />
              <div>
                <Label>Check-ins</Label>
                <div className="mt-3"><Bars height={150} format={(n) => n.toLocaleString()} points={gym.stats.map((s) => ({ label: monthShort(s.month), values: [{ name: "Check-ins", value: s.checkins, color: "#7dd3fc" }] }))} /></div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHead title="Subscription history" hint="Every plan this gym has been on, newest first" />
            {subs.length === 0 ? <Empty>No terms yet.</Empty> : (
              <div className="mt-3">
                <Table head={["Plan", "Cycle", "Period", "Price", "State", "Set up by"]}>
                  {subs.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-3"><PlanChip name={s.planName} /></td>
                      <td className="px-5 py-3 text-white/70">{s.cycleLabel}</td>
                      <td className="px-5 py-3 whitespace-nowrap text-white/70">{fullDate(s.startsOn)} → {fullDate(s.endsOn)}</td>
                      <td className="px-5 py-3 font-bold">{s.price ? rs(s.price) : "Free"}</td>
                      <td className="px-5 py-3"><SubBadge state={s.state} /></td>
                      <td className="px-5 py-3 text-white/55">{s.createdByName}<p className="text-xs text-white/35">{dateOf(s.createdAt)}</p></td>
                    </tr>
                  ))}
                </Table>
              </div>
            )}
          </Panel>

          <Panel>
            <PanelHead title="Invoices" hint={gym.outstanding ? `${rs(gym.outstanding)} outstanding` : "All settled"} />
            {invoices.length === 0 ? <Empty>No invoices yet.</Empty> : (
              <div className="mt-3">
                <Table head={["Invoice", "Issued", "Due", "Amount", "Status", "Paid", ""]}>
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-5 py-3 font-bold">{inv.number}<p className="text-xs font-normal text-white/40">{inv.planName} {inv.cycle}</p></td>
                      <td className="px-5 py-3 text-white/70">{fullDate(inv.issuedOn)}</td>
                      <td className="px-5 py-3 text-white/70">{fullDate(inv.dueOn)}{inv.daysOverdue > 0 && <p className="text-xs text-rose-300">{inv.daysOverdue}d late</p>}</td>
                      <td className="px-5 py-3 font-bold">{rs(inv.amount)}</td>
                      <td className="px-5 py-3"><InvoiceBadge state={inv.state} /></td>
                      <td className="px-5 py-3 text-xs text-white/55">{inv.paidOn ? <>{fullDate(inv.paidOn)}<br />{inv.method}</> : "—"}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {inv.status === "due" && can("billing") && (
                          <div className="flex justify-end gap-1">
                            <Button tone="ghost" className="!px-3 !py-1.5 text-xs" onClick={() => setPaying(inv)}>Record payment</Button>
                            <Button tone="quiet" className="!px-3 !py-1.5 text-xs" disabled={pending} onClick={() => run(() => vendorApi.voidInvoice(inv.id), `${inv.number} voided`)}>Void</Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </Table>
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel className="p-5">
            <div className="flex items-center justify-between"><Label>License</Label><StatusBadge status={gym.displayStatus} /></div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-2xl font-black">{gym.planName}</span>
              <span className="text-white/50">{gym.cycleLabel}</span>
            </div>
            {gym.term ? (
              <div className="mt-4 rounded-xl bg-white/[0.04] p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-white/55"><CalendarClock size={15} />Current term</span>
                  <span className={`font-black ${gym.term.daysLeft <= 7 ? "text-amber-300" : ""}`}>{gym.term.daysLeft === 0 ? "Ends today" : `${gym.term.daysLeft}d left`}</span>
                </div>
                <p className="mt-1 text-sm">{fullDate(gym.term.startsOn)} → {fullDate(gym.term.endsOn)}</p>
                {gym.upcoming && <p className="mt-2 text-xs text-emerald-300">Next term booked: {fullDate(gym.upcoming.startsOn)} → {fullDate(gym.upcoming.endsOn)}</p>}
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-white/[0.04] p-4 text-sm text-white/55">
                {gym.status === "cancelled" ? `Cancelled ${gym.cancelledAt ? dateOf(gym.cancelledAt) : ""}: ${gym.cancelReason ?? ""}` : "No active term. Renew or change the plan to bill again."}
              </p>
            )}
            <div className="mt-4 divide-y divide-white/[0.06]">
              <Row label="Price">{gym.price ? `${rs(gym.price)} / ${gym.cycle === "annual" ? "year" : "month"}` : "Free"}</Row>
              <Row label="Member limit">{gym.memberLimit ?? "Unlimited"}</Row>
              {gym.suspendedAt && <Row label="Suspended">{dateOf(gym.suspendedAt)}</Row>}
              <Row label="Usage"><UsageTag usage={gym.usage} /> <span className="font-normal text-white/40">· {ago(gym.lastActiveAt)}</span></Row>
            </div>
            <div className="mt-3">
              <div className="mb-1.5 flex justify-between text-xs text-white/50"><span>{gym.now.members} members</span><span>{gym.memberLimit ? `${Math.round((gym.now.members / gym.memberLimit) * 100)}% of limit` : "No limit"}</span></div>
              <Meter value={gym.now.members} max={gym.memberLimit} />
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <Label>Gym owner</Label>
              {can("gyms") && <button type="button" onClick={() => setDialog("edit")} className="flex items-center gap-1 text-xs font-bold text-white/50 hover:text-white"><Pencil size={13} />Edit</button>}
            </div>
            <p className="mt-3 text-lg font-black">{gym.ownerName}</p>
            <div className="mt-2 space-y-1.5 text-sm text-white/65">
              <p className="flex items-center gap-2"><Phone size={14} />{gym.phone}</p>
              {gym.email && <p className="flex items-center gap-2"><Mail size={14} />{gym.email}</p>}
              {gym.mailFrom && <p className="flex items-center gap-2"><Send size={14} /><span className="min-w-0 break-all">Member emails go from {gym.mailFrom}</span></p>}
            </div>
            <a href={waLink(gym.phone, reminder)} target="_blank" rel="noreferrer" className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-4 py-2.5 text-sm font-bold text-emerald-300 hover:bg-emerald-500/25">
              <Send size={15} />{gym.overdue ? "Send payment reminder" : "Message on WhatsApp"}
            </a>
            <div className="mt-5 border-t border-white/[0.07] pt-4">
              <Field label="Account manager">
                <Select
                  value={gym.accountManagerId ?? ""}
                  disabled={!can("gyms") || pending}
                  onChange={(e) => run(() => vendorApi.updateGym(gym.id, { accountManagerId: e.target.value }), "Account manager updated")}
                >
                  {!gym.accountManagerId && <option value="">Unassigned</option>}
                  {data.users.filter((u) => u.status === "active").map((u) => <option key={u.id} value={u.id}>{u.name} · {u.roleLabel}</option>)}
                </Select>
              </Field>
            </div>
          </Panel>

          <Panel>
            <PanelHead
              title="Gym users"
              hint="People who sign in and manage this gym"
              action={data.auth && can("gyms") && <Button tone="ghost" className="!px-3 !py-1.5 text-xs" onClick={() => setDialog("user")}><UserPlus size={14} />Add user</Button>}
            />
            {!data.auth ? <Empty>Gym logins need Supabase sign-in.</Empty> : gymUsers.length === 0 ? <Empty>No users yet.</Empty> : (
              <ul className="mt-3 divide-y divide-white/[0.06] px-5 pb-3">
                {gymUsers.map((u) => (
                  <li key={u.id} className={`flex items-center justify-between gap-3 py-2.5 text-sm ${u.status === "disabled" ? "opacity-50" : ""}`}>
                    <div className="min-w-0"><p className="truncate font-bold">{u.name}</p><p className="truncate text-xs text-white/45">{u.email}</p></div>
                    <span className="shrink-0 rounded-full bg-white/8 px-2.5 py-1 text-[11px] font-bold text-white/70">{u.roleLabel}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHead title="Notes & history" hint="Calls, follow-ups and every change" />
            {can("notes") && (
              <form onSubmit={saveNote} className="px-5 pt-4">
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Called the owner, promised payment by Friday…" aria-label="New note" />
                <div className="mt-2 flex justify-end"><Button tone="primary" type="submit" className="!py-2" disabled={pending || note.trim().length < 2}>Add note</Button></div>
              </form>
            )}
            {timeline.length === 0 ? <Empty>Nothing yet.</Empty> : (
              <ol className="relative mt-4 space-y-4 px-5 pb-5">
                {timeline.map((a) => (
                  <li key={a.id} className="relative border-l border-white/10 pl-4">
                    <span className={`absolute top-1.5 -left-[5px] h-2.5 w-2.5 rounded-full ${a.action === "note" ? "bg-sky-300" : a.action.startsWith("license") ? "bg-rose-400" : a.action.startsWith("invoice") ? "bg-emerald-400" : "bg-brand"}`} />
                    <p className={`text-sm ${a.action === "note" ? "rounded-lg bg-white/[0.04] px-3 py-2" : ""}`}>{a.detail}</p>
                    <p className="mt-1 text-xs text-white/40">{a.actorName} · {ago(a.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>

      {dialog === "plan" && <ChangePlanModal gym={gym} onClose={() => setDialog(null)} />}
      {dialog === "renew" && <RenewModal gym={gym} onClose={() => setDialog(null)} />}
      {dialog === "suspend" && <SuspendModal gym={gym} onClose={() => setDialog(null)} />}
      {dialog === "cancel" && <CancelModal gym={gym} onClose={() => setDialog(null)} />}
      {dialog === "edit" && <EditGymModal gym={gym} onClose={() => setDialog(null)} />}
      {dialog === "user" && <AddGymUserModal gym={gym} onClose={() => setDialog(null)} />}
      {paying && <PayInvoiceModal invoice={paying} onClose={() => setPaying(null)} />}
    </div>
  );
}

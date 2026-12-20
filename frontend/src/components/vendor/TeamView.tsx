"use client";

import { Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { vendorApi } from "@/lib/vendor-api";
import type { Perm, RoleId, VendorUser } from "@/lib/vendor-types";
import { Button, Field, Input, Label, Modal, PageHead, Panel, Select, Table, ago, dateOf } from "./kit";
import { useVendor } from "./VendorProvider";

const PERM_LABELS: Record<Perm, string> = {
  gyms: "Onboard & edit gyms",
  subs: "Change plans & renew",
  license: "Suspend & cancel licenses",
  billing: "Record payments",
  plans: "Edit plan prices",
  users: "Manage team",
  notes: "Add notes",
};

function AddUserModal({ onClose }: { onClose: () => void }) {
  const { data, run, pending } = useVendor();
  const [form, setForm] = useState<{ name: string; email: string; role: RoleId; password: string }>({ name: "", email: "", role: "account_manager", password: "" });
  if (!data) return null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => vendorApi.addUser(form), `${form.name.trim()} added to the team`)) onClose();
  };
  return (
    <Modal title="Add team member" hint={data.auth ? "They sign in with their own email and password." : "They can choose themselves in the demo account picker."} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name"><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoFocus placeholder="Zain Malik" /></Field>
        <Field label="Work email"><Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="zain@gympulse.pk" /></Field>
        {data.auth && <Field label="Initial password" hint="At least 8 characters for a new login. Leave blank to link an existing verified Supabase account.">
          <Input type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
        </Field>}
        <Field label="Role" hint={data.roles[form.role].blurb}>
          <Select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as RoleId }))}>
            {(Object.keys(data.roles) as RoleId[]).filter((r) => r !== "owner" || data.me.role === "owner").map((r) => <option key={r} value={r}>{data.roles[r].label}</option>)}
          </Select>
        </Field>
        <div className="flex justify-end gap-2">
          <Button tone="quiet" onClick={onClose}>Cancel</Button>
          <Button tone="primary" type="submit" disabled={pending}>Add member</Button>
        </div>
      </form>
    </Modal>
  );
}

function RemoveModal({ user, onClose }: { user: VendorUser; onClose: () => void }) {
  const { run, pending } = useVendor();
  return (
    <Modal title={`Remove ${user.name}?`} hint={user.gymsManaged ? `${user.gymsManaged} gyms they manage will become unassigned.` : "They lose access straight away. Their past activity stays in the log."} onClose={onClose}>
      <div className="flex justify-end gap-2">
        <Button tone="quiet" onClick={onClose}>Keep</Button>
        <Button tone="danger" disabled={pending} onClick={async () => { if (await run(() => vendorApi.removeUser(user.id), `${user.name} removed`)) onClose(); }}>Remove</Button>
      </div>
    </Modal>
  );
}

export function TeamView() {
  const { data, can, run, pending } = useVendor();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<VendorUser | null>(null);
  if (!data) return null;
  const manage = can("users");
  const roleIds = Object.keys(data.roles) as RoleId[];
  const isOwner = data.me.role === "owner";

  return (
    <div>
      <PageHead
        title="Team"
        hint={`${data.users.filter((u) => u.status === "active").length} people on the vendor side can manage gyms`}
        action={manage && <Button tone="primary" onClick={() => setAdding(true)}><Plus size={16} />Add member</Button>}
      />
      {!manage && <p className="mb-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/55">You are signed in as {data.me.roleLabel}. Only owners and admins can change the team.</p>}

      <Panel>
        <Table head={["Member", "Role", "Gyms managed", "Last active", "Joined", "Access", ""]}>
          {data.users.map((u) => {
            const lockedOwner = u.role === "owner" && !isOwner;
            const self = u.id === data.me.id;
            return (
              <tr key={u.id} className={u.status === "disabled" ? "opacity-50" : ""}>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-xs font-black">{u.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
                    <div><p className="font-bold">{u.name}{self && <span className="ml-2 text-xs font-normal text-brand-ink">You</span>}</p><p className="text-xs text-white/45">{u.email}</p>
                      {data.auth && !u.loginLinked && <p className="text-xs text-amber-300">No sign-in account linked</p>}
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3">
                  {manage && !lockedOwner ? (
                    <Select value={u.role} disabled={pending} className="!w-auto !py-1.5" aria-label={`Role for ${u.name}`} onChange={(e) => run(() => vendorApi.updateUser(u.id, { role: e.target.value }), `${u.name} is now ${data.roles[e.target.value as RoleId].label}`)}>
                      {roleIds.filter((r) => r !== "owner" || isOwner).map((r) => <option key={r} value={r}>{data.roles[r].label}</option>)}
                    </Select>
                  ) : (
                    <span className="font-bold">{u.roleLabel}</span>
                  )}
                </td>
                <td className="px-5 py-3">{u.gymsManaged}</td>
                <td className="px-5 py-3 text-white/60">{ago(u.lastActiveAt)}</td>
                <td className="px-5 py-3 text-white/60">{dateOf(u.createdAt)}</td>
                <td className="px-5 py-3">
                  {manage && !lockedOwner && !self ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => vendorApi.updateUser(u.id, { status: u.status === "active" ? "disabled" : "active" }), u.status === "active" ? `${u.name} disabled` : `${u.name} restored`)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${u.status === "active" ? "bg-emerald-400/15 text-emerald-300 hover:bg-rose-400/15 hover:text-rose-300" : "bg-white/8 text-white/55 hover:bg-emerald-400/15 hover:text-emerald-300"}`}
                    >
                      {u.status === "active" ? "Active" : "Disabled"}
                    </button>
                  ) : (
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${u.status === "active" ? "bg-emerald-400/15 text-emerald-300" : "bg-white/8 text-white/55"}`}>{u.status === "active" ? "Active" : "Disabled"}</span>
                  )}
                </td>
                <td className="px-5 py-3 text-right">
                  {manage && !lockedOwner && !self && (
                    <button type="button" aria-label={`Remove ${u.name}`} onClick={() => setRemoving(u)} className="rounded-lg p-2 text-white/40 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 size={16} /></button>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      </Panel>

      <h2 className="mt-8 mb-3 flex items-center gap-2 text-lg font-black"><ShieldCheck size={18} className="text-brand-ink" />Roles and what they can do</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {roleIds.map((r) => (
          <Panel key={r} className="p-5">
            <p className="font-black">{data.roles[r].label}</p>
            <p className="mt-1 text-xs text-white/50">{data.roles[r].blurb}</p>
            <div className="mt-4"><Label>Can</Label></div>
            <ul className="mt-2 space-y-1 text-sm">
              {data.roles[r].perms.length === 0 ? <li className="text-white/45">View everything</li> : data.roles[r].perms.map((p) => <li key={p} className="text-white/75">{PERM_LABELS[p]}</li>)}
            </ul>
          </Panel>
        ))}
      </div>

      {adding && <AddUserModal onClose={() => setAdding(false)} />}
      {removing && <RemoveModal user={removing} onClose={() => setRemoving(null)} />}
    </div>
  );
}

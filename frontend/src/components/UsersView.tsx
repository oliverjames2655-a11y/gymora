"use client";

import { Pencil, UserPlus } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { initials } from "@/lib/theme";
import type { StaffUser } from "@/lib/types";
import { useGym } from "./GymProvider";
import { AppPasswordField } from "./sheets";
import { Avatar, Card, Sheet, Switch, inputClass } from "./ui";

const ROLES = [
  ["owner", "Owner", "Everything, plus users and gym settings"],
  ["desk", "Staff", "Members, routines, store and payments"],
] as const;

/** The gym's own logins. Only owners get here, and the API refuses everyone else. */
export function UsersView() {
  const { data } = useGym();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  if (!data) return null;
  const users = data.users ?? [];
  const editing = users.find((user) => user.id === editingId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-4xl font-black tracking-tight">Users</h1>
          <p className="text-white/50">People who can sign in and run this gym</p>
        </div>
        {!data.viewer.demo && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-on-brand"><UserPlus size={16} /> <span className="font-black">Add user</span></button>
        )}
      </div>
      {data.viewer.demo && <Card className="p-4 text-sm text-white/55">Demo mode has no sign-in, so there are no users here. Connect Supabase to add them.</Card>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {users.map((user) => (
          <Card key={user.id} className={`flex items-center gap-3 p-4 ${user.status === "disabled" ? "opacity-60" : ""}`}>
            <Avatar initials={initials(user.name)} color={user.role === "owner" ? "#8b5cf6" : "#0ea5e9"} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{user.name}{user.id === data.viewer.staffId && <span className="font-medium text-white/45"> (you)</span>}</p>
              <p className="truncate text-sm text-white/45">{user.email}</p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className={`rounded-full px-2 py-1 ${user.role === "owner" ? "bg-brand/15 text-brand-ink" : "bg-white/10 text-white/75"}`}>{user.roleLabel}</span>
                {user.status === "disabled" && <span className="rounded-full bg-rose-400/15 px-2 py-1 text-rose-300">Access off</span>}
                {!user.loginLinked && <span className="rounded-full bg-amber-400/15 px-2 py-1 text-amber-300">No login</span>}
              </p>
            </div>
            <button type="button" aria-label={`Edit ${user.name}`} onClick={() => setEditingId(user.id)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><Pencil size={15} /></button>
          </Card>
        ))}
      </div>
      {adding && <AddUserSheet onClose={() => setAdding(false)} />}
      {editing && <EditUserSheet user={editing} isMe={editing.id === data.viewer.staffId} onClose={() => setEditingId(null)} />}
    </div>
  );
}

function RolePicker({ value, onChange, disabled = false }: { value: StaffUser["role"]; onChange: (role: StaffUser["role"]) => void; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="disabled:opacity-50">
      <legend className="mb-2 text-sm text-white/55">Role</legend>
      <div className="grid gap-2">
        {ROLES.map(([id, label, hint]) => (
          <label key={id} className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${value === id ? "border-brand bg-brand/10" : "border-white/10 bg-black/20"}`}>
            <span>
              <span className="block font-semibold">{label}</span>
              <span className="block text-xs text-white/45">{hint}</span>
            </span>
            <input type="radio" name="role" checked={value === id} onChange={() => onChange(id)} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function AddUserSheet({ onClose }: { onClose: () => void }) {
  const { pending, run } = useGym();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffUser["role"]>("desk");
  return (
    <Sheet title="Add user" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await run(() => api.addStaff({ name, email, password, role }), `${name.trim()} added`)) onClose();
        }}
      >
        <label className="block text-sm text-white/55">
          Full name
          <input required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />
        </label>
        <label className="block text-sm text-white/55">
          Email (used to sign in)
          <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
        </label>
        <AppPasswordField value={password} onChange={setPassword} />
        <RolePicker value={role} onChange={setRole} />
        <button type="submit" disabled={pending} className="w-full rounded-2xl bg-brand py-3.5 text-on-brand disabled:opacity-40"><span className="font-black">Add user</span></button>
      </form>
    </Sheet>
  );
}

function EditUserSheet({ user, isMe, onClose }: { user: StaffUser; isMe: boolean; onClose: () => void }) {
  const { pending, run } = useGym();
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [active, setActive] = useState(user.status === "active");
  return (
    <Sheet title="Edit user" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await run(() => api.updateStaff(user.id, { name, role, status: active ? "active" : "disabled" }), "User saved")) onClose();
        }}
      >
        <label className="block text-sm text-white/55">
          Full name
          <input required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />
        </label>
        <p className="text-sm text-white/55">Signs in with <span className="font-semibold text-white">{user.email}</span>. They can change their password with Forgot password on the login page.</p>
        <RolePicker value={role} onChange={setRole} disabled={isMe} />
        <Switch label="Can sign in" hint={isMe ? "You cannot change your own role or access" : "Off blocks this person right away"} checked={active} onChange={setActive} disabled={isMe} />
        <button type="submit" disabled={pending} className="w-full rounded-2xl bg-brand py-3.5 text-on-brand disabled:opacity-40"><span className="font-black">Save user</span></button>
      </form>
    </Sheet>
  );
}

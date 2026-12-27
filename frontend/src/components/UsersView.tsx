"use client";

import { Check, Pencil, Search, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { initials } from "@/lib/theme";
import type { StaffUser } from "@/lib/types";
import { useGym } from "./GymProvider";
import { AppPasswordField } from "./sheets";
import { Avatar, Card, Sheet, Switch, inputClass } from "./ui";

const ROLES = [
  ["owner", "Owner", "Every screen, always"],
  ["desk", "Manager", "All members, and the screens switched on for managers"],
  ["trainer", "Trainer", "Only the members you assign to them"],
] as const;

/** The gym's own logins. Someone other than the owner only manages trainers here. */
export function UsersView() {
  const { data, isOwner } = useGym();
  const [adding, setAdding] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  if (!data) return null;
  const users = data.users ?? [];
  const editing = users.find((user) => user.id === editingId);
  const assigning = users.find((user) => user.id === assigningId);
  const trains = (user: StaffUser) => data.members.filter((member) => member.trainerId === user.id).length;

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
            <Avatar initials={initials(user.name)} color={{ owner: "#8b5cf6", desk: "#0ea5e9", trainer: "#f97316" }[user.role]} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{user.name}{user.id === data.viewer.staffId && <span className="font-medium text-white/45"> (you)</span>}</p>
              <p className="truncate text-sm text-white/45">{user.email}</p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className={`rounded-full px-2 py-1 ${user.role === "owner" ? "bg-brand/15 text-brand-ink" : "bg-white/10 text-white/75"}`}>{user.roleLabel}</span>
                {user.status === "disabled" && <span className="rounded-full bg-rose-400/15 px-2 py-1 text-rose-300">Access off</span>}
                {!user.loginLinked && <span className="rounded-full bg-amber-400/15 px-2 py-1 text-amber-300">No login</span>}
              </p>
              {isOwner && user.role === "trainer" && (
                <button type="button" onClick={() => setAssigningId(user.id)} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand/15 px-3 py-2 text-brand-ink">
                  <Users size={15} /> <span className="text-sm font-bold">{trains(user) ? `${trains(user)} member${trains(user) === 1 ? "" : "s"}` : "Assign members"}</span>
                </button>
              )}
            </div>
            {(isOwner || user.role === "trainer") && <button type="button" aria-label={`Edit ${user.name}`} onClick={() => setEditingId(user.id)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><Pencil size={15} /></button>}
          </Card>
        ))}
      </div>
      {adding && <AddUserSheet onClose={() => setAdding(false)} />}
      {assigning && <TrainerMembersSheet trainer={assigning} onClose={() => setAssigningId(null)} />}
      {editing && <EditUserSheet user={editing} isMe={editing.id === data.viewer.staffId} onClose={() => setEditingId(null)} />}
    </div>
  );
}

function RolePicker({ value, onChange, disabled = false }: { value: StaffUser["role"]; onChange: (role: StaffUser["role"]) => void; disabled?: boolean }) {
  const { isOwner } = useGym();
  return (
    <fieldset disabled={disabled} className="disabled:opacity-50">
      <legend className="mb-2 text-sm text-white/55">Role</legend>
      <div className="grid gap-2">
        {ROLES.filter(([id]) => isOwner || id === "trainer").map(([id, label, hint]) => (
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
  const { pending, run, isOwner } = useGym();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffUser["role"]>(isOwner ? "desk" : "trainer");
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

/** The owner ticks the members this trainer trains. A member has one trainer at a time. */
function TrainerMembersSheet({ trainer, onClose }: { trainer: StaffUser; onClose: () => void }) {
  const { data, pending, run } = useGym();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(() => new Set(data?.members.filter((member) => member.trainerId === trainer.id).map((member) => member.id)));
  if (!data) return null;
  const needle = query.trim().toLowerCase();
  const members = data.members.filter((member) => !needle || member.name.toLowerCase().includes(needle) || member.phone.includes(needle));
  const toggle = (id: string) => setPicked((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  return (
    <Sheet title={`Members of ${trainer.name}`} onClose={onClose}>
      <p className="mb-3 text-sm text-white/55">{trainer.name} will only see the members ticked here.</p>
      <label className="mb-3 flex items-center gap-2 rounded-2xl bg-surface-4 px-4 py-3 text-white/40">
        <Search size={18} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or phone" aria-label="Search members" className="w-full bg-transparent text-white outline-none placeholder:text-white/35" />
      </label>
      <div className="space-y-1.5">
        {members.length === 0 && <p className="py-6 text-center text-sm text-white/40">No members match.</p>}
        {members.map((member) => {
          const on = picked.has(member.id);
          const other = member.trainerId !== trainer.id && data.users?.find((user) => user.id === member.trainerId);
          return (
            <label key={member.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 has-focus-visible:ring-2 has-focus-visible:ring-brand ${on ? "border-brand bg-brand/10" : "border-white/10"}`}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(member.id)} />
              <Avatar initials={member.initials} color={member.color} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{member.name}</span>
                <span className="block truncate text-xs text-white/45">{other ? `${on ? "Moves from" : "Now with"} ${other.name}` : member.phone}</span>
              </span>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${on ? "border-brand bg-brand text-on-brand" : "border-white/25"}`}>{on && <Check size={14} strokeWidth={3} />}</span>
            </label>
          );
        })}
      </div>
      <div className="sticky -bottom-8 -mx-5 mt-3 bg-surface-2 px-5 pt-3 pb-5">
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            if (await run(() => api.setTrainerMembers(trainer.id, [...picked]), `${trainer.name} now has ${picked.size} member${picked.size === 1 ? "" : "s"}`)) onClose();
          }}
          className="w-full rounded-2xl bg-brand py-3.5 text-on-brand disabled:opacity-40"
        >
          <span className="font-black">Save · {picked.size} member{picked.size === 1 ? "" : "s"}</span>
        </button>
      </div>
    </Sheet>
  );
}

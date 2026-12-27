"use client";

import { useState } from "react";
import { Check, Copy, Pencil, Plus, Search, Trash2, UserPlus } from "lucide-react";
import { api } from "@/lib/api";
import { blankRoutine, copyDay, DAYS, LEVELS, levelOf, readyMade, routineMessage, weekProgress, type RoutineDraft } from "@/lib/routines";
import { waLink } from "@/lib/format";
import type { Level, Member, Routine } from "@/lib/types";
import { useGym } from "./GymProvider";
import { RoutineBuilder } from "./RoutineBuilder";
import { Avatar, Card, Sheet } from "./ui";

export function LevelPill({ level }: { level: Level }) {
  const { label, tone } = levelOf(level);
  return <span className={`inline-flex shrink-0 rounded-full px-2 py-1 text-[11px] font-bold ${tone}`}>{label}</span>;
}

export function RoutinesView() {
  const { data } = useGym();
  const [level, setLevel] = useState<Level | "all">("all");
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<{ id: string | null; draft: RoutineDraft } | null>(null);
  const [assigning, setAssigning] = useState<Routine | null>(null);
  if (!data) return null;

  const shown = data.routines.filter((routine) => level === "all" || routine.level === level);
  const without = data.members.filter((member) => member.status !== "expired" && !member.routineId).length;
  const open = (id: string | null, draft: RoutineDraft) => { setPicking(false); setEditing({ id, draft }); };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-4xl font-black tracking-tight">Routines</h1>
        <button type="button" onClick={() => setPicking(true)} className="inline-flex items-center gap-1 rounded-full bg-brand px-4 py-2.5 font-black text-on-brand"><Plus size={16} /> New</button>
      </div>
      <p className="mt-1 mb-4 text-sm text-white/50">
        {without === 0 ? "Every active member has a routine." : `${without} active member${without === 1 ? " has" : "s have"} no routine yet.`}
      </p>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {(["all", ...LEVELS.map((item) => item.id)] as const).map((item) => (
          <button key={item} type="button" aria-pressed={level === item} onClick={() => setLevel(item)} className={`shrink-0 rounded-full px-3 py-2 text-sm font-bold capitalize ${level === item ? "bg-brand text-on-brand" : "bg-surface-5 text-white/75"}`}>
            {item} {item === "all" ? data.routines.length : data.routines.filter((routine) => routine.level === item).length}
          </button>
        ))}
      </div>

      {shown.length === 0 && (
        <Card className="px-4 py-10 text-center">
          <p className="text-lg font-black">{level === "all" ? "Make your first routine" : `No ${level} routine yet`}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-white/50">Start from a ready-made week and change what you like, or write your own from scratch.</p>
          <button type="button" onClick={() => (level === "all" ? setPicking(true) : open(null, readyMade(level)))} className="mt-4 rounded-2xl bg-brand px-5 py-3 font-black text-on-brand">
            {level === "all" ? "New routine" : `Use the ready-made ${level} week`}
          </button>
        </Card>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((routine) => (
          <RoutineCard
            key={routine.id}
            routine={routine}
            members={data.members.filter((member) => member.routineId === routine.id)}
            onAssign={() => setAssigning(routine)}
            onEdit={() => open(routine.id, routine)}
            onDuplicate={() => open(null, { name: `${routine.name} copy`.slice(0, 60), level: routine.level, note: routine.note, days: routine.days.map(copyDay) })}
          />
        ))}
      </div>

      {picking && (
        <Sheet title="New routine" onClose={() => setPicking(false)}>
          <p className="mb-3 text-sm text-white/50">Ready-made weeks are fully editable.</p>
          <div className="space-y-2">
            {LEVELS.map(({ id }) => {
              const ready = readyMade(id);
              return (
                <button key={id} type="button" onClick={() => open(null, ready)} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface-4 p-4 text-left">
                  <span>
                    <span className="block font-black">{ready.name}</span>
                    <span className="block text-sm text-white/50">{ready.days.filter((day) => !day.off).length} workout days a week</span>
                  </span>
                  <LevelPill level={id} />
                </button>
              );
            })}
            <button type="button" onClick={() => open(null, blankRoutine(level === "all" ? "beginner" : level))} className="w-full rounded-2xl border border-dashed border-white/20 p-4 text-left">
              <span className="block font-black">Start from scratch</span>
              <span className="block text-sm text-white/50">Seven empty days, you fill them in</span>
            </button>
          </div>
        </Sheet>
      )}
      {assigning && <AssignSheet routine={assigning} onClose={() => setAssigning(null)} />}
      {editing && <RoutineBuilder id={editing.id} start={editing.draft} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RoutineCard({ routine, members, onAssign, onEdit, onDuplicate }: { routine: Routine; members: Member[]; onAssign: () => void; onEdit: () => void; onDuplicate: () => void }) {
  const { pending, run } = useGym();
  const [confirming, setConfirming] = useState(false);
  const workouts = routine.days.filter((day) => !day.off);
  const count = workouts.reduce((sum, day) => sum + day.exercises.length, 0);
  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 text-lg leading-tight font-black break-words">{routine.name}</h2>
        <LevelPill level={routine.level} />
      </div>
      <p className="mt-1 text-sm text-white/50">{workouts.length} workout day{workouts.length === 1 ? "" : "s"} · {7 - workouts.length} off · {count} exercises</p>
      <ul className="mt-3 grid grid-cols-7 gap-1">
        {routine.days.map((day, index) => (
          <li key={DAYS[index]} title={`${DAYS[index]}: ${day.off ? "Off" : day.title || `${day.exercises.length} exercises`}`} className={`rounded-lg py-1.5 text-center text-[11px] font-bold ${day.off ? "bg-white/5 text-white/35" : "bg-brand/15 text-brand-ink"}`}>
            {DAYS[index].slice(0, 3)}
          </li>
        ))}
      </ul>
      <div className="mt-3 mb-4 flex min-h-7 items-center gap-2 text-sm text-white/50">
        {members.length > 0 && <span className="flex -space-x-2">{members.slice(0, 4).map((member) => <Avatar key={member.id} initials={member.initials} color={member.color} size={28} />)}</span>}
        {members.length === 0 ? "Not assigned yet" : `${members.length} member${members.length === 1 ? "" : "s"}`}
      </div>
      {confirming ? (
        <div className="mt-auto rounded-2xl border border-rose-400/40 p-3">
          <p className="text-sm">{members.length ? `${members.length} member${members.length === 1 ? "" : "s"} will be left without a routine.` : "This cannot be undone."}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="rounded-xl bg-white/8 py-2 text-sm font-bold">Keep</button>
            <button type="button" disabled={pending} onClick={() => void run(() => api.deleteRoutine(routine.id), "Routine deleted")} className="rounded-xl bg-rose-500 py-2 text-sm font-bold text-[#fff] disabled:opacity-40">Delete</button>
          </div>
        </div>
      ) : (
        <div className="mt-auto flex gap-2">
          <button type="button" onClick={onAssign} className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand py-2.5 font-black text-on-brand"><UserPlus size={16} /> Assign</button>
          <CardButton label={`Edit ${routine.name}`} onClick={onEdit}><Pencil size={16} /></CardButton>
          <CardButton label={`Duplicate ${routine.name}`} onClick={onDuplicate}><Copy size={16} /></CardButton>
          <CardButton label={`Delete ${routine.name}`} onClick={() => setConfirming(true)}><Trash2 size={16} /></CardButton>
        </div>
      )}
    </Card>
  );
}

function CardButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} className="grid w-11 place-items-center rounded-2xl bg-white/8 text-white/75">{children}</button>;
}

function AssignSheet({ routine, onClose }: { routine: Routine; onClose: () => void }) {
  const { data, pending, run } = useGym();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  if (!data) return null;
  const needle = query.trim().toLowerCase();
  const members = data.members.filter((member) => !needle || member.name.toLowerCase().includes(needle) || member.phone.includes(needle));
  const toggle = (id: string) => setPicked((value) => (value.includes(id) ? value.filter((item) => item !== id) : [...value, id]));

  return (
    <Sheet title={`Assign ${routine.name}`} onClose={onClose}>
      <label className="mb-3 flex items-center gap-2 rounded-2xl bg-surface-4 px-4 py-3 text-white/40">
        <Search size={18} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or phone" aria-label="Search members" className="w-full bg-transparent text-white outline-none placeholder:text-white/35" />
      </label>
      <div className="space-y-1.5">
        {members.length === 0 && <p className="py-6 text-center text-sm text-white/40">No members match.</p>}
        {members.map((member) => {
          const already = member.routineId === routine.id;
          const current = data.routines.find((item) => item.id === member.routineId);
          const on = already || picked.includes(member.id);
          return (
            <label key={member.id} className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 has-focus-visible:ring-2 has-focus-visible:ring-brand ${on ? "border-brand bg-brand/10" : "border-white/10"} ${already ? "opacity-60" : "cursor-pointer"}`}>
              <input type="checkbox" className="sr-only" disabled={already} checked={on} onChange={() => toggle(member.id)} />
              <Avatar initials={member.initials} color={member.color} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{member.name}</span>
                <span className="block truncate text-xs text-white/45">{already ? "Already on this routine" : current ? `Now: ${current.name} · ${levelOf(current.level).label}` : "No routine yet"}</span>
              </span>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${on ? "border-brand bg-brand text-on-brand" : "border-white/25"}`}>{on && <Check size={14} strokeWidth={3} />}</span>
            </label>
          );
        })}
      </div>
      <div className="sticky -bottom-8 -mx-5 mt-3 bg-surface-2 px-5 pt-3 pb-5">
        <button
          type="button"
          disabled={pending || picked.length === 0}
          onClick={async () => {
            const ok = await run(() => api.assignRoutine(routine.id, picked), `Assigned to ${picked.length} member${picked.length === 1 ? "" : "s"}`);
            if (ok) onClose();
          }}
          className="w-full rounded-2xl bg-brand py-3.5 font-black text-on-brand disabled:opacity-40"
        >
          {picked.length ? `Assign to ${picked.length} member${picked.length === 1 ? "" : "s"}` : "Pick members"}
        </button>
      </div>
    </Sheet>
  );
}

/** The routine part of a member's page: what they are on, this week, and moving them to another one. */
export function MemberRoutine({ member }: { member: Member }) {
  const { data } = useGym();
  const [picking, setPicking] = useState(false);
  if (!data) return null;
  const routine = data.routines.find((item) => item.id === member.routineId);
  const week = routine && weekProgress(routine, member, data.today);
  return (
    <Card className="mt-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.16em] text-white/40 uppercase">Exercise routine</p>
          <p className="mt-1 truncate font-black">{routine?.name ?? "Not assigned yet"}</p>
          {week && <p className="text-sm text-white/50">{week.done} of {week.total} workouts done this week</p>}
        </div>
        {routine && <LevelPill level={routine.level} />}
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => setPicking(true)} className="flex-1 rounded-xl bg-white/10 py-2.5 text-sm font-bold">{routine ? "Change or upgrade" : "Assign routine"}</button>
        {routine && <a href={waLink(member.phone, routineMessage(member, routine))} target="_blank" rel="noreferrer" className="rounded-xl bg-[#1faa59] px-4 py-2.5 text-sm font-bold text-[#fff]">Send on WhatsApp</a>}
      </div>
      {picking && <RoutinePicker member={member} onClose={() => setPicking(false)} />}
    </Card>
  );
}

function RoutinePicker({ member, onClose }: { member: Member; onClose: () => void }) {
  const { data, pending, run, setTab, can } = useGym();
  if (!data) return null;
  const pick = async (routineId: string | null, message: string) => {
    if (await run(() => api.assignRoutine(routineId, [member.id]), message)) onClose();
  };
  return (
    <Sheet title={`Routine for ${member.firstName}`} onClose={onClose}>
      {data.routines.length === 0 && (
        <div className="py-4 text-center">
          <p className="text-sm text-white/50">You have not made any routine yet.</p>
          {can("routines") && <button type="button" onClick={() => setTab("routines")} className="mt-3 rounded-2xl bg-brand px-5 py-3 font-black text-on-brand">Make a routine</button>}
        </div>
      )}
      <div className="space-y-4">
        {LEVELS.map(({ id }) => {
          const list = data.routines.filter((routine) => routine.level === id);
          return list.length > 0 && (
            <section key={id} className="space-y-2">
              <LevelPill level={id} />
              {list.map((routine) => {
                const current = routine.id === member.routineId;
                return (
                  <button key={routine.id} type="button" disabled={pending || current} onClick={() => void pick(routine.id, `${member.firstName} is now on ${routine.name}`)} className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left ${current ? "border-brand bg-brand/10" : "border-white/10 bg-surface-4"}`}>
                    <span className="min-w-0">
                      <span className="block truncate font-black">{routine.name}</span>
                      <span className="block text-sm text-white/50">{routine.days.filter((day) => !day.off).length} workout days a week</span>
                    </span>
                    {current && <span className="shrink-0 text-xs font-bold text-brand-ink">Current</span>}
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
      {member.routineId && <button type="button" disabled={pending} onClick={() => void pick(null, "Routine removed")} className="mt-4 w-full rounded-2xl border border-rose-400/40 py-3 font-bold text-rose-300 disabled:opacity-40">Remove routine</button>}
    </Sheet>
  );
}

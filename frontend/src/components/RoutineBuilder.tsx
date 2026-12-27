"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Moon, Plus, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { MUSCLES, musclesOf } from "@/lib/muscles";
import { copyDay, DAYS, draftProblem, LEVELS, LIBRARY, libraryExercise, newExercise, type RoutineDraft } from "@/lib/routines";
import type { Exercise, MuscleId, RoutineDay } from "@/lib/types";
import { useGym } from "./GymProvider";
import { Card, SectionLabel } from "./ui";

const FIELD = "mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-base text-white outline-none focus:border-brand placeholder:text-white/30";

/** Full-screen form, so a half-written routine is not lost by tapping another tab. */
export function RoutineBuilder({ id, start, onClose }: { id: string | null; start: RoutineDraft; onClose: () => void }) {
  const { pending, run } = useGym();
  const [draft, setDraft] = useState(start);
  const [selected, setSelected] = useState(0);
  const [muscle, setMuscle] = useState("Chest");
  const [problem, setProblem] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const dirty = draft !== start;
  const day = draft.days[selected];

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (patch: Partial<RoutineDraft>) => {
    setDraft((value) => ({ ...value, ...patch }));
    setProblem(null);
    setLeaving(false);
  };
  const setDay = (index: number, next: RoutineDay) => change({ days: draft.days.map((item, i) => (i === index ? next : item)) });
  const setExercises = (exercises: Exercise[]) => setDay(selected, { ...day, off: false, exercises });
  const edit = (index: number, patch: Partial<Exercise>) => setExercises(day.exercises.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index: number, by: number) => {
    const next = [...day.exercises];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setExercises(next);
  };

  const save = async () => {
    const found = draftProblem(draft);
    if (found) {
      setProblem(found.text);
      if (found.day !== undefined) setSelected(found.day);
      return;
    }
    const ok = await run(() => (id ? api.updateRoutine(id, draft) : api.createRoutine(draft)), id ? "Routine updated" : "Routine created");
    if (ok) onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={id ? "Edit routine" : "New routine"} className="fixed inset-0 z-40 flex flex-col bg-surface-0">
      <header className="border-b border-white/10 bg-surface-1 px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <h1 className="text-xl font-black">{id ? "Edit routine" : "New routine"}</h1>
          <button type="button" onClick={() => (dirty && !leaving ? setLeaving(true) : onClose())} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold ${leaving ? "bg-rose-500 text-[#fff]" : "bg-white/8"}`}>
            <X size={16} /> {leaving ? "Discard changes?" : "Close"}
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[340px_1fr] lg:items-start lg:gap-8">
          <div className="space-y-4">
            <label className="block text-sm text-white/55">
              Routine name
              <input value={draft.name} maxLength={60} placeholder="e.g. Beginner Full Body" onChange={(event) => change({ name: event.target.value })} className={FIELD} />
            </label>
            <fieldset>
              <legend className="mb-1.5 text-sm text-white/55">Level</legend>
              <div className="grid grid-cols-3 gap-2">
                {LEVELS.map((level) => (
                  <label key={level.id} className={`cursor-pointer rounded-xl border px-2 py-2.5 text-center has-focus-visible:ring-2 has-focus-visible:ring-brand ${draft.level === level.id ? "border-brand bg-brand/10" : "border-white/10"}`}>
                    <input type="radio" name="level" className="sr-only" checked={draft.level === level.id} onChange={() => change({ level: level.id })} />
                    <span className="block text-sm font-black">{level.label}</span>
                    <span className="block text-[11px] leading-tight text-white/45">{level.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-sm text-white/55">
              Note for the member (optional)
              <textarea value={draft.note} maxLength={300} rows={3} onChange={(event) => change({ note: event.target.value })} className={`${FIELD} resize-none`} />
            </label>
          </div>

          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Day">
              {draft.days.map((item, index) => (
                <button key={DAYS[index]} type="button" aria-pressed={selected === index} aria-label={`${DAYS[index]}, ${item.off ? "off day" : `${item.exercises.length} exercises`}`} onClick={() => setSelected(index)} className={`rounded-xl border py-2 text-center ${selected === index ? "border-brand bg-brand text-on-brand" : "border-white/10 bg-surface-3"}`}>
                  <span className="block text-xs font-black lg:text-sm">{DAYS[index].slice(0, 3)}</span>
                  <span className="mt-0.5 block text-[11px] font-semibold opacity-60">{item.off ? "Off" : item.exercises.length}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-black">{DAYS[selected]}</h2>
              <div className="flex rounded-full bg-surface-5 p-1 text-sm font-bold">
                {[false, true].map((off) => (
                  <button key={String(off)} type="button" aria-pressed={day.off === off} onClick={() => setDay(selected, { ...day, off })} className={`rounded-full px-4 py-1.5 ${day.off === off ? "bg-brand text-on-brand" : "text-white/60"}`}>
                    {off ? "Off day" : "Workout"}
                  </button>
                ))}
              </div>
            </div>

            {day.off ? (
              <Card className="grid place-items-center gap-2 px-4 py-10 text-center">
                <Moon className="text-white/40" />
                <p className="font-bold">Rest day</p>
                <p className="text-sm text-white/50">The member sees this day as off. Pick Workout to add exercises.</p>
              </Card>
            ) : (
              <>
                <label className="block text-sm text-white/55">
                  Day title (optional)
                  <input value={day.title} maxLength={40} placeholder="e.g. Chest + Triceps" onChange={(event) => setDay(selected, { ...day, title: event.target.value })} className={FIELD} />
                </label>

                <ol className="space-y-2">
                  {day.exercises.map((item, index) => (
                    <li key={item.id}>
                      <Card className="p-3">
                        <div className="flex items-center gap-2">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-black text-brand-ink">{index + 1}</span>
                          <input aria-label={`Exercise ${index + 1} name`} value={item.name} maxLength={80} placeholder="Exercise name" onChange={(event) => edit(index, { name: event.target.value })} className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-1 font-bold outline-none focus:bg-black/30 placeholder:text-white/30" />
                          <IconButton label={`Move ${item.name || "exercise"} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></IconButton>
                          <IconButton label={`Move ${item.name || "exercise"} down`} disabled={index === day.exercises.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></IconButton>
                          <IconButton label={`Remove ${item.name || "exercise"}`} onClick={() => setExercises(day.exercises.filter((_, i) => i !== index))}><Trash2 size={16} /></IconButton>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-white/50">
                          <label>Sets<input type="number" inputMode="numeric" min={1} max={20} value={item.sets || ""} onChange={(event) => edit(index, { sets: Number(event.target.value) })} className={FIELD} /></label>
                          <label>Reps or time<input value={item.reps} maxLength={20} placeholder="8-12" onChange={(event) => edit(index, { reps: event.target.value })} className={FIELD} /></label>
                          <label>Rest (sec)<input type="number" inputMode="numeric" min={0} max={600} step={15} value={item.rest} onChange={(event) => edit(index, { rest: Number(event.target.value) })} className={FIELD} /></label>
                        </div>
                        <input aria-label={`Tip for ${item.name || "exercise"}`} value={item.note} maxLength={160} placeholder="Tip (optional), e.g. keep your back straight" onChange={(event) => edit(index, { note: event.target.value })} className={`${FIELD} text-sm`} />
                        <BodyParts exercise={item} onChange={(muscles) => edit(index, { muscles })} />
                      </Card>
                    </li>
                  ))}
                </ol>

                <Card className="space-y-3 p-3">
                  <SectionLabel>Add exercises</SectionLabel>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {Object.keys(LIBRARY).map((name) => (
                      <button key={name} type="button" aria-pressed={muscle === name} onClick={() => setMuscle(name)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${muscle === name ? "bg-white/15" : "text-white/50"}`}>{name}</button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {LIBRARY[muscle].map((name) => (
                      <button key={name} type="button" disabled={day.exercises.length >= 20} onClick={() => setExercises([...day.exercises, libraryExercise(draft.level, name)])} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-surface-5 px-3 py-2 text-sm font-semibold disabled:opacity-40">
                        <Plus size={14} /> {name}
                      </button>
                    ))}
                    <button type="button" disabled={day.exercises.length >= 20} onClick={() => setExercises([...day.exercises, newExercise(draft.level)])} className="inline-flex items-center gap-1 rounded-full border border-brand/50 px-3 py-2 text-sm font-bold text-brand-ink disabled:opacity-40">
                      <Plus size={14} /> Write my own
                    </button>
                  </div>
                </Card>

                {day.exercises.length > 0 && (
                  <label className="flex items-center gap-2 text-sm text-white/55">
                    <Copy size={16} /> Copy {DAYS[selected]} to
                    <select value="" onChange={(event) => { const to = Number(event.target.value); setDay(to, copyDay(day)); setSelected(to); }} className="rounded-xl border border-white/10 bg-surface-4 px-3 py-2 font-semibold text-white outline-none">
                      <option value="" disabled>Pick a day</option>
                      {DAYS.map((name, index) => index !== selected && <option key={name} value={index}>{name}{draft.days[index].off ? "" : " (replace)"}</option>)}
                    </select>
                  </label>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="border-t border-white/10 bg-surface-1 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-6xl lg:flex lg:items-center lg:justify-end lg:gap-4">
          <p role="alert" className="text-sm font-semibold text-rose-300 not-empty:mb-2 lg:not-empty:mb-0">{problem}</p>
          <button type="button" disabled={pending} onClick={() => void save()} className="w-full rounded-2xl bg-brand py-3.5 font-black text-on-brand disabled:opacity-40 lg:w-64">{pending ? "Saving…" : id ? "Save changes" : "Create routine"}</button>
        </div>
      </footer>
    </div>
  );
}

/** Which parts light up on the member's body map. Filled in from the name until the gym picks its own. */
function BodyParts({ exercise, onChange }: { exercise: Exercise; onChange: (muscles: MuscleId[]) => void }) {
  const picked = musclesOf(exercise);
  const names = MUSCLES.filter((item) => picked.includes(item.id)).map((item) => item.label).join(", ");
  return (
    <details className="mt-2 rounded-xl bg-black/20 px-3 py-2 text-sm">
      <summary className="cursor-pointer text-white/55">Body part: <span className={`font-bold ${names ? "text-rose-300" : "text-white/70"}`}>{names || (exercise.name.trim() ? "none, tap to pick" : "from the name")}</span></summary>
      <div className="mt-2 flex flex-wrap gap-1.5 pb-1">
        {MUSCLES.map(({ id, label }) => {
          const on = picked.includes(id);
          return <button key={id} type="button" aria-pressed={on} onClick={() => onChange(on ? picked.filter((item) => item !== id) : [...picked, id])} className={`rounded-full px-3 py-1.5 ${on ? "bg-rose-500 text-[#fff]" : "bg-white/8 text-white/70"}`}><span className="text-xs font-bold">{label}</span></button>;
        })}
      </div>
    </details>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/8 text-white/70 disabled:opacity-25">{children}</button>
  );
}

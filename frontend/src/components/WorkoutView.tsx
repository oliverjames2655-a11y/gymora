"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { CalendarRange, Check, ChevronLeft, ChevronRight, CirclePlay, Clock, Dumbbell, Moon, Play, Share2, Trophy, X } from "lucide-react";
import { api } from "@/lib/api";
import { dayIndex, dayMinutes, dayProgress, DAYS, howToLink, restLabel, weekDates, weekProgress } from "@/lib/routines";
import { dayMuscles, muscleLabel, musclesOf } from "@/lib/muscles";
import type { Exercise, Member, MuscleId, Routine, RoutineDay } from "@/lib/types";
import { useGym } from "./GymProvider";
import { LevelPill } from "./RoutinesView";
import { Card, SectionLabel, Sheet } from "./ui";

const ShareStory = dynamic(() => import("./ShareStory").then((mod) => mod.ShareStory), { ssr: false });

// The 3D library is large, so it loads only when a member opens this tab.
const BodyMap = dynamic(() => import("./BodyMap").then((mod) => mod.BodyMap), { ssr: false, loading: () => <div className="h-[58dvh] max-h-[620px] min-h-[380px] animate-pulse rounded-3xl bg-surface-3" /> });

/** Today's workout on the member's home screen. Shows nothing until the gym assigns a routine. */
export function TodayWorkout({ member }: { member: Member }) {
  const { data, setTab } = useGym();
  const routine = data?.routines.find((item) => item.id === member.routineId);
  if (!data || !routine) return null;
  const day = routine.days[dayIndex(data.today)];
  const { done, total, complete } = dayProgress(day, member.weekDone[data.today]);
  return (
    <button type="button" onClick={() => setTab("workout")} className="flex w-full items-center gap-4 rounded-2xl border border-brand/40 bg-brand/10 p-4 text-left">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand text-on-brand">{day.off ? <Moon size={20} /> : complete ? <Check size={22} strokeWidth={3} /> : <Dumbbell size={20} />}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-white/55">Today&apos;s workout</span>
        <span className="block truncate text-lg font-black">{day.off ? "Rest day" : day.title || routine.name}</span>
        {!day.off && <span className="block text-sm text-white/55">{complete ? "All done, well played" : `${done} of ${total} exercises done · about ${dayMinutes(day)} min`}</span>}
      </span>
      <ChevronRight className="shrink-0 text-white/40" />
    </button>
  );
}

export function WorkoutView({ member }: { member: Member }) {
  const { data, pending, run } = useGym();
  const [picked, setPicked] = useState<number | "all" | null>(null);
  const [part, setPart] = useState<MuscleId | null>(null);
  const [sharing, setSharing] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  if (!data) return null;
  const routine = data.routines.find((item) => item.id === member.routineId);
  if (!routine) {
    return (
      <>
        <h1 className="text-4xl font-black">Workout</h1>
        <Card className="grid place-items-center gap-2 px-4 py-12 text-center">
          <Dumbbell className="text-white/40" />
          <p className="text-lg font-black">No routine yet</p>
          <p className="max-w-xs text-sm text-white/50">Ask at the front desk. Once your gym assigns a routine, every day&apos;s exercises show here.</p>
        </Card>
      </>
    );
  }

  const today = dayIndex(data.today);
  const dates = weekDates(data.today);
  const all = picked === "all";
  const selected = picked === null || picked === "all" ? today : picked;
  const date = dates[selected];
  const day = routine.days[selected];
  const ticks = member.weekDone[date] ?? [];
  const progress = dayProgress(day, ticks);
  const week = weekProgress(routine, member, data.today);
  const future = selected > today;
  const nextIndex = [1, 2, 3, 4, 5, 6, 7].map((step) => (selected + step) % 7).find((index) => !routine.days[index].off)!;
  const next = routine.days[nextIndex];
  const shownDays = all ? DAYS.map((_, index) => index) : [selected];
  const parts = dayMuscles(shownDays.map((index) => routine.days[index]));
  const pickDay = (value: number | "all") => { setPicked(value); setPart(null); };
  const tick = (exerciseId: string, done: boolean) => run(() => api.logExercise(member.id, { date, exerciseId, done }));

  return (
    <>
      <div>
        <div className="flex items-center gap-2"><LevelPill level={routine.level} /><span className="text-sm text-white/50">{week.done} of {week.total} workouts this week</span></div>
        <h1 className="mt-2 text-3xl font-black tracking-tight break-words lg:text-4xl">{routine.name}</h1>
        {routine.note && <p className="mt-1 text-sm text-white/60">{routine.note}</p>}
      </div>

      <div className="grid grid-cols-8 gap-1 sm:gap-1.5 lg:max-w-2xl" role="group" aria-label="Day">
        {routine.days.map((item, index) => {
          const state = dayProgress(item, member.weekDone[dates[index]]);
          const active = !all && selected === index;
          return (
            <button key={dates[index]} type="button" aria-pressed={active} aria-label={`${DAYS[index]}${index === today ? ", today" : ""}: ${item.off ? "rest day" : state.complete ? "done" : `${state.done} of ${state.total} done`}`} onClick={() => pickDay(index)} className={`flex flex-col items-center gap-1 rounded-xl border py-2 ${active ? "border-brand bg-brand/15" : index === today ? "border-brand/50" : "border-white/10 bg-surface-3"}`}>
              <span className="text-[11px] font-bold text-white/60">{DAYS[index].slice(0, 3)}</span>
              <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-black ${state.complete ? "bg-emerald-400 text-[#fff]" : item.off ? "text-white/30" : "bg-white/8"}`}>
                {state.complete ? <Check size={14} strokeWidth={3} /> : item.off ? <Moon size={14} /> : Number(dates[index].slice(-2))}
              </span>
            </button>
          );
        })}
        <button type="button" aria-pressed={all} aria-label="All days" onClick={() => pickDay("all")} className={`flex flex-col items-center gap-1 rounded-xl border py-2 ${all ? "border-brand bg-brand/15" : "border-white/10 bg-surface-3"}`}>
          <span className="text-[11px] font-bold text-white/60">All</span>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white/8"><CalendarRange size={14} /></span>
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="min-w-0 lg:sticky lg:top-6">
        <BodyMap parts={parts} focused={part} onPick={setPart} empty={day.off ? "Rest day: no body part to train." : "No body part is set for these exercises. See the list for what to do."} />
      </div>
      <div className="min-w-0">
      {all ? (
        <WeekList routine={routine} today={today} onPick={pickDay} />
      ) : day.off ? (
        <Card className="grid place-items-center gap-2 px-4 py-12 text-center">
          <Moon className="text-white/40" />
          <p className="text-xl font-black">Rest day</p>
          <p className="text-sm text-white/50">Let your muscles recover. Next workout: {DAYS[nextIndex]}{next.title && `, ${next.title}`}.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          <div>
            <SectionLabel>{selected === today ? "Today" : DAYS[selected]}</SectionLabel>
            <h2 className="mt-1 text-2xl font-black">{day.title || "Workout"}</h2>
            <p className="flex items-center gap-1.5 text-sm text-white/50"><Clock size={14} /> About {dayMinutes(day)} min · {progress.done} of {progress.total} done</p>
          </div>
          {future ? (
            <p className="rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/60">Coming up. You can start this workout on {DAYS[selected]}.</p>
          ) : (
            <button type="button" onClick={() => { setPicked(selected); setPlaying(date); }} className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-4 text-lg font-black text-on-brand">
              <Play size={20} fill="currentColor" /> {progress.complete ? "Do it again" : progress.done ? "Continue workout" : "Start workout"}
            </button>
          )}
          {progress.complete && (
            <button type="button" onClick={() => setSharing(true)} className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-brand/50 bg-brand/10 py-3.5 text-brand-ink"><Share2 size={18} /> <span className="font-black">Share to your story</span></button>
          )}
          <ol className="space-y-2">
            {day.exercises.map((item, index) => {
              const done = ticks.includes(item.id);
              return (
                <li key={item.id}>
                  <Card className={`flex items-start gap-3 p-3 ${done ? "border-emerald-400/40" : ""}`}>
                    <button type="button" role="checkbox" aria-checked={done} aria-label={`${item.name} done`} disabled={future || pending} onClick={() => void tick(item.id, !done)} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 font-black ${done ? "border-emerald-400 bg-emerald-400 text-[#fff]" : "border-white/20"}`}>
                      {done ? <Check size={20} strokeWidth={3} /> : index + 1}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold break-words">{item.name}</p>
                      <p className="text-sm text-white/55">{item.sets} × {item.reps}{item.rest > 0 && ` · rest ${restLabel(item.rest)}`}</p>
                      {item.note && <p className="mt-1 text-sm text-white/70">{item.note}</p>}
                    </div>
                    <HowTo name={item.name} />
                  </Card>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      </div>
      </div>

      {part && <PartSheet part={part} routine={routine} days={shownDays} doneOn={(index) => member.weekDone[dates[index]] ?? []} onClose={() => setPart(null)} />}
      {!all && playing === date && !day.off && <Player day={day} ticks={ticks} onTick={(id) => tick(id, true)} onShare={() => setSharing(true)} onClose={() => setPlaying(null)} />}
      {sharing && !day.off && <ShareStory member={member} day={day} parts={parts} when={selected === today ? "Today" : DAYS[selected]} week={week} onClose={() => setSharing(false)} />}
    </>
  );
}

/** The whole week at a glance, next to the body map. */
function WeekList({ routine, today, onPick }: { routine: Routine; today: number; onPick: (day: number) => void }) {
  return (
    <div className="space-y-2">
      <SectionLabel>All days</SectionLabel>
      {routine.days.map((day, index) => (
        <button key={DAYS[index]} type="button" onClick={() => onPick(index)} className={`flex w-full items-center gap-3 rounded-2xl border bg-surface-3 p-4 text-left ${index === today ? "border-brand/50" : "border-white/10"}`}>
          <span className="w-10 shrink-0 text-sm font-black text-white/50">{DAYS[index].slice(0, 3)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-black">{day.off ? "Rest day" : day.title || "Workout"}</span>
            {!day.off && <span className="block text-sm text-white/50">{dayMuscles([day]).map(muscleLabel).join(", ") || `${day.exercises.length} exercises`}</span>}
          </span>
          {day.off ? <Moon size={16} className="text-white/30" /> : <ChevronRight className="shrink-0 text-white/40" />}
        </button>
      ))}
    </div>
  );
}

/** What to do for one body part, on one day or on every day that trains it. */
function PartSheet({ part, routine, days, doneOn, onClose }: { part: MuscleId; routine: Routine; days: number[]; doneOn: (day: number) => string[]; onClose: () => void }) {
  const groups = days.map((index) => ({ index, exercises: routine.days[index].exercises.filter((item) => musclesOf(item).includes(part)) })).filter((group) => group.exercises.length);
  const exercises = groups.flatMap((group) => group.exercises);
  const sets = exercises.reduce((sum, item) => sum + item.sets, 0);
  return (
    <Sheet title={muscleLabel(part)} onClose={onClose}>
      <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(135deg,#e11d48,#7f1d1d)] p-4 text-[#fff]">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#fff]/20"><Dumbbell size={22} /></span>
        <span>
          <span className="block text-xl font-black">{exercises.length} exercise{exercises.length === 1 ? "" : "s"} · {sets} set{sets === 1 ? "" : "s"}</span>
          <span className="block text-sm opacity-80">{groups.map((group) => DAYS[group.index]).join(", ")}</span>
        </span>
      </div>
      {groups.map((group) => (
        <section key={group.index} className="mt-4 space-y-3">
          {days.length > 1 && <SectionLabel>{DAYS[group.index]}</SectionLabel>}
          {group.exercises.map((item) => (
            <Card key={item.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-lg leading-tight font-black break-words">{item.name}</h3>
                  {doneOn(group.index).includes(item.id) && <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-emerald-300"><Check size={14} strokeWidth={3} /> Done</p>}
                </div>
                <HowTo name={item.name} />
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[["Sets", item.sets], [/[a-z]/i.test(item.reps) ? "Each set" : "Reps", item.reps], ["Rest", item.rest ? restLabel(item.rest) : "None"]].map(([label, value]) => (
                  <div key={label} className="flex flex-col-reverse rounded-xl bg-white/5 px-1 py-2.5">
                    <dt className="text-[11px] font-semibold text-white/50">{label}</dt>
                    <dd className="text-xl font-black break-words">{value}</dd>
                  </div>
                ))}
              </dl>
              {item.note && <p className="mt-3 rounded-xl border-l-4 border-rose-500 bg-white/5 px-3 py-2 text-sm text-white/75">{item.note}</p>}
            </Card>
          ))}
        </section>
      ))}
    </Sheet>
  );
}

function HowTo({ name }: { name: string }) {
  return (
    <a href={howToLink(name)} target="_blank" rel="noreferrer" aria-label={`Watch how to do ${name}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/8 px-3 py-2 text-xs font-bold"><CirclePlay size={16} /> How to</a>
  );
}

/** One exercise at a time, in order: do a set, rest on the timer, next set, next exercise. */
function Player({ day, ticks, onTick, onShare, onClose }: { day: RoutineDay; ticks: string[]; onTick: (id: string) => Promise<boolean>; onShare: () => void; onClose: () => void }) {
  const { pending } = useGym();
  const [index, setIndex] = useState(() => Math.max(0, day.exercises.findIndex((item) => !ticks.includes(item.id))));
  const [setsDone, setSetsDone] = useState<Record<string, number>>({});
  const [rest, setRest] = useState(0);
  const [finished, setFinished] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const exercise: Exercise | undefined = day.exercises[Math.min(index, day.exercises.length - 1)];
  const sets = Math.min(setsDone[exercise.id] ?? 0, exercise.sets);
  const last = index >= day.exercises.length - 1;

  useEffect(() => {
    document.body.style.overflow = "hidden";
    // Keep the phone awake between sets, where the browser supports it.
    let lock: WakeLockSentinel | undefined;
    let closed = false;
    navigator.wakeLock?.request("screen").then((value) => { if (closed) void value.release(); else lock = value; }).catch(() => {});
    return () => {
      closed = true;
      void lock?.release();
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => { heading.current?.focus(); }, [index, finished]);

  const go = (to: number) => { setRest(0); setIndex(to); };
  const finishSet = async () => {
    const count = sets + 1;
    if (count >= exercise.sets) {
      if (!ticks.includes(exercise.id) && !(await onTick(exercise.id))) return; // not saved: the toast says why, tap again
      setSetsDone((value) => ({ ...value, [exercise.id]: count }));
      if (last) return setFinished(true);
      setIndex(index + 1);
    } else {
      setSetsDone((value) => ({ ...value, [exercise.id]: count }));
    }
    setRest(exercise.rest);
  };

  const left = day.exercises.filter((item) => !ticks.includes(item.id)).length;
  return (
    <div role="dialog" aria-modal="true" aria-label="Workout" className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-surface-0">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-white/60">{finished ? "Finished" : `Exercise ${index + 1} of ${day.exercises.length}`}</p>
          <button type="button" aria-label="Close workout" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/8"><X size={18} /></button>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden>
          {day.exercises.map((item, i) => <span key={item.id} className={`h-1.5 flex-1 rounded-full ${ticks.includes(item.id) ? "bg-emerald-400" : i === index && !finished ? "bg-brand" : "bg-white/12"}`} />)}
        </div>

        {finished ? (
          <div className="grid flex-1 place-items-center text-center">
            <div>
              <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-brand text-on-brand"><Trophy size={40} /></span>
              <h2 ref={heading} tabIndex={-1} className="mt-5 text-3xl font-black outline-none">{left ? "Almost there" : "Workout complete"}</h2>
              <p className="mt-1 text-white/55">{left ? `${left} skipped exercise${left === 1 ? " is" : "s are"} still open.` : `${day.exercises.length} exercises done. Drink some water.`}</p>
              <div className="mt-6 grid gap-2">
                {left > 0 && <button type="button" onClick={() => { setFinished(false); go(day.exercises.findIndex((item) => !ticks.includes(item.id))); }} className="rounded-2xl bg-white/10 px-8 py-3.5 font-bold">Do the skipped ones</button>}
                {left === 0 && <button type="button" onClick={onShare} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-brand px-8 py-3.5 text-on-brand"><Share2 size={18} /> <span className="font-black">Share to your story</span></button>}
                <button type="button" onClick={onClose} className={`rounded-2xl px-8 py-3.5 ${left ? "bg-brand text-on-brand" : "bg-white/10"}`}><span className="font-black">Close</span></button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
              <h2 ref={heading} tabIndex={-1} className="text-3xl leading-tight font-black break-words outline-none">{exercise.name}</h2>
              <div className="mt-3"><HowTo name={exercise.name} /></div>
              {rest > 0 ? (
                <RestTimer key={`${exercise.id}-${sets}`} seconds={rest} onDone={() => setRest(0)} />
              ) : (
                <>
                  <p className="mt-6 text-6xl font-black tracking-tight text-brand-ink">{exercise.reps}</p>
                  <p className="mt-1 text-white/55">{/[a-z]/i.test(exercise.reps) ? "each set" : "reps each set"}</p>
                </>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-2" aria-hidden>
                {Array.from({ length: exercise.sets }, (_, i) => <span key={i} className={`grid h-9 w-9 place-items-center rounded-full border-2 text-sm font-black ${i < sets ? "border-emerald-400 bg-emerald-400 text-[#fff]" : i === sets ? "border-brand" : "border-white/15 text-white/40"}`}>{i < sets ? <Check size={16} strokeWidth={3} /> : i + 1}</span>)}
              </div>
              {exercise.note && <p className="mt-5 max-w-sm rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/75">{exercise.note}</p>}
            </div>
            <div className="grid grid-cols-[auto_1fr_auto] gap-2">
              <button type="button" aria-label="Previous exercise" disabled={index === 0 || pending} onClick={() => go(index - 1)} className="grid w-14 place-items-center rounded-2xl bg-white/8 disabled:opacity-25"><ChevronLeft /></button>
              {rest > 0 ? (
                <button type="button" onClick={() => setRest(0)} className="rounded-2xl bg-white/12 py-4 text-lg font-black">Skip rest</button>
              ) : (
                <button type="button" disabled={pending} onClick={() => void finishSet()} className="rounded-2xl bg-brand py-4 text-lg font-black text-on-brand disabled:opacity-40">{sets >= exercise.sets ? "One more set done" : `Set ${sets + 1} of ${exercise.sets} done`}</button>
              )}
              <button type="button" aria-label={last ? "Finish workout" : "Skip to next exercise"} disabled={pending} onClick={() => (last ? setFinished(true) : go(index + 1))} className="grid w-14 place-items-center rounded-2xl bg-white/8 disabled:opacity-25"><ChevronRight /></button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function RestTimer({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [end, setEnd] = useState(() => Date.now() + seconds * 1000);
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    // Counts to a clock time, so it stays right after the phone was locked.
    const id = window.setInterval(() => {
      const next = Math.ceil((end - Date.now()) / 1000);
      setLeft(Math.max(0, next));
      if (next > 0) return;
      window.clearInterval(id);
      navigator.vibrate?.(300);
      onDone();
    }, 250);
    return () => window.clearInterval(id);
  }, [end, onDone]);
  return (
    <div className="mt-6">
      <p className="text-sm font-bold text-white/55">Rest, then next set</p>
      <p role="timer" className="text-7xl font-black tracking-tight tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      <button type="button" onClick={() => setEnd((value) => value + 15000)} className="mt-2 rounded-full bg-white/8 px-4 py-2 text-sm font-bold">+15 sec</button>
    </div>
  );
}

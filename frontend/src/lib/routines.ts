import type { Exercise, Level, Member, Routine, RoutineDay } from "./types";
import { addDays } from "./format";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const LEVELS: { id: Level; label: string; hint: string; tone: string }[] = [
  { id: "beginner", label: "Beginner", hint: "New to the gym", tone: "bg-emerald-400/15 text-emerald-300" },
  { id: "advanced", label: "Advanced", hint: "Trains regularly", tone: "bg-sky-400/15 text-sky-300" },
  { id: "pro", label: "Pro", hint: "Heavy, high volume", tone: "bg-violet-400/15 text-violet-300" },
];

export const levelOf = (id: Level) => LEVELS.find((level) => level.id === id)!;

/** 0 = Monday … 6 = Sunday, the order of a routine's days. */
export function dayIndex(iso: string) {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function weekDates(today: string) {
  const monday = addDays(today, -dayIndex(today));
  return DAYS.map((_, index) => addDays(monday, index));
}

/** How far a member is on one day. Ticks for exercises since removed from the routine do not count. */
export function dayProgress(day: RoutineDay, done: string[] = []) {
  const count = day.exercises.filter((item) => done.includes(item.id)).length;
  return { done: count, total: day.exercises.length, complete: !day.off && count === day.exercises.length };
}

export function weekProgress(routine: Routine, member: Member, today: string) {
  const dates = weekDates(today);
  return {
    done: routine.days.filter((day, index) => dayProgress(day, member.weekDone[dates[index]]).complete).length,
    total: routine.days.filter((day) => !day.off).length,
  };
}

/** Rough length: about 40 seconds a set, plus the rests. */
export function dayMinutes(day: RoutineDay) {
  const seconds = day.exercises.reduce((sum, item) => sum + item.sets * (40 + item.rest), 0);
  return Math.max(5, Math.round(seconds / 300) * 5);
}

export function restLabel(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  return seconds % 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds / 60}m`;
}

export const howToLink = (name: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${name} exercise proper form`)}`;

export function routineMessage(member: Member, routine: Routine) {
  const days = routine.days.map((day, index) => `${DAYS[index]}: ${day.off ? "Off" : day.title || `${day.exercises.length} exercises`}`);
  return `Assalam o Alaikum ${member.firstName}! Aap ki exercise routine "${routine.name}" (${levelOf(routine.level).label}) set hai:\n\n${days.join("\n")}\n\nPoori routine app ke Workout tab mein dekhein.`;
}

export type RoutineDraft = Pick<Routine, "name" | "level" | "note" | "days">;

const DEFAULTS: Record<Level, { sets: number; reps: string; rest: number }> = {
  beginner: { sets: 3, reps: "12", rest: 60 },
  advanced: { sets: 4, reps: "10", rest: 75 },
  pro: { sets: 5, reps: "6-8", rest: 90 },
};

export function newExercise(level: Level, name = ""): Exercise {
  return { id: crypto.randomUUID(), name, ...DEFAULTS[level], note: "" };
}

export const offDay = (): RoutineDay => ({ off: true, title: "", exercises: [] });

export const copyDay = (day: RoutineDay): RoutineDay => ({ ...day, exercises: day.exercises.map((item) => ({ ...item, id: crypto.randomUUID() })) });

/** Common exercises the owner can add with one tap. */
export const LIBRARY: Record<string, string[]> = {
  Chest: ["Bench Press", "Incline Dumbbell Press", "Chest Fly", "Cable Crossover", "Push-ups", "Chest Dips"],
  Back: ["Lat Pulldown", "Seated Cable Row", "Barbell Row", "Pull-ups", "Deadlift", "One-arm Dumbbell Row"],
  Legs: ["Squat", "Leg Press", "Lunges", "Leg Extension", "Leg Curl", "Romanian Deadlift", "Calf Raise"],
  Shoulders: ["Overhead Press", "Dumbbell Shoulder Press", "Lateral Raise", "Front Raise", "Face Pull", "Shrugs"],
  Arms: ["Barbell Curl", "Hammer Curl", "Preacher Curl", "Tricep Pushdown", "Skull Crushers", "Overhead Tricep Extension"],
  Core: ["Plank", "Crunches", "Hanging Leg Raise", "Russian Twist", "Cable Crunch"],
  Cardio: ["Treadmill Walk", "Cycling", "Rowing Machine", "Jump Rope", "Cross Trainer"],
};

const TIMED: Record<string, string> = {
  Plank: "45 sec", "Treadmill Walk": "10 min", Cycling: "10 min", "Rowing Machine": "5 min", "Jump Rope": "1 min", "Cross Trainer": "10 min",
};

export function libraryExercise(level: Level, name: string): Exercise {
  const exercise = newExercise(level, name);
  if (!TIMED[name]) return exercise;
  return { ...exercise, reps: TIMED[name], sets: TIMED[name].endsWith("min") && name !== "Jump Rope" ? 1 : 3 };
}

// Ready-made weeks, Monday first; null is an off day.
const READY: Record<Level, { name: string; note: string; week: ([string, string[]] | null)[] }> = {
  beginner: {
    name: "Beginner Full Body",
    note: "Start light and learn the form first. Warm up for 5 minutes before every workout.",
    week: [
      ["Full Body A", ["Treadmill Walk", "Leg Press", "Lat Pulldown", "Push-ups", "Plank"]],
      null,
      ["Full Body B", ["Cycling", "Lunges", "Seated Cable Row", "Dumbbell Shoulder Press", "Crunches"]],
      null,
      ["Full Body C", ["Treadmill Walk", "Squat", "Bench Press", "Barbell Curl", "Tricep Pushdown"]],
      null,
      null,
    ],
  },
  advanced: {
    name: "Advanced 5-Day Split",
    note: "Add a little weight when you can finish every set with good form.",
    week: [
      ["Chest + Triceps", ["Bench Press", "Incline Dumbbell Press", "Chest Fly", "Tricep Pushdown", "Overhead Tricep Extension"]],
      ["Back + Biceps", ["Lat Pulldown", "Barbell Row", "Seated Cable Row", "Barbell Curl", "Hammer Curl"]],
      null,
      ["Legs", ["Squat", "Leg Press", "Leg Curl", "Leg Extension", "Calf Raise"]],
      ["Shoulders", ["Overhead Press", "Lateral Raise", "Face Pull", "Shrugs"]],
      ["Core + Cardio", ["Hanging Leg Raise", "Russian Twist", "Plank", "Rowing Machine"]],
      null,
    ],
  },
  pro: {
    name: "Pro Push Pull Legs",
    note: "Six hard days. Do warm-up sets before the first lift and sleep well.",
    week: [
      ["Push", ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Lateral Raise", "Skull Crushers"]],
      ["Pull", ["Deadlift", "Pull-ups", "Barbell Row", "Face Pull", "Barbell Curl"]],
      ["Legs", ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"]],
      ["Push", ["Overhead Press", "Bench Press", "Chest Dips", "Cable Crossover", "Tricep Pushdown"]],
      ["Pull", ["Barbell Row", "Lat Pulldown", "One-arm Dumbbell Row", "Shrugs", "Hammer Curl"]],
      ["Legs + Core", ["Squat", "Lunges", "Leg Extension", "Hanging Leg Raise", "Cable Crunch"]],
      null,
    ],
  },
};

export function readyMade(level: Level): RoutineDraft {
  const { name, note, week } = READY[level];
  return {
    name,
    note,
    level,
    days: week.map((day) => (day ? { off: false, title: day[0], exercises: day[1].map((item) => libraryExercise(level, item)) } : offDay())),
  };
}

export const blankRoutine = (level: Level): RoutineDraft => ({ name: "", note: "", level, days: DAYS.map(offDay) });

/** The first thing still missing in a draft, and the day it is on. Same rules as the API. */
export function draftProblem(draft: RoutineDraft): { text: string; day?: number } | null {
  if (draft.name.trim().length < 2) return { text: "Give the routine a name." };
  if (draft.days.every((day) => day.off)) return { text: "Add at least one workout day." };
  for (const [day, { off, exercises }] of draft.days.entries()) {
    if (off) continue;
    if (!exercises.length) return { text: `Add an exercise to ${DAYS[day]}, or make it an off day.`, day };
    if (exercises.some((item) => !item.name.trim())) return { text: `Write a name for every exercise on ${DAYS[day]}.`, day };
    const bad = exercises.find((item) => !item.reps.trim() || !(item.sets >= 1 && item.sets <= 20) || !(item.rest >= 0 && item.rest <= 600));
    if (bad) return { text: `Check the sets, reps and rest of ${bad.name} on ${DAYS[day]}.`, day };
  }
  return null;
}

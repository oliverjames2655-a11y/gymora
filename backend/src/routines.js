import { randomUUID } from "crypto";
import { addDays, dayIndex, karachiDateKey, weekMonday } from "./dates.js";
import { HttpError } from "./errors.js";

export const LEVELS = ["beginner", "advanced", "pro"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Body parts of the member's 3D body map. Same ids as frontend/src/lib/muscles.ts and the meshes in body.glb. */
export const MUSCLES = ["chest", "shoulders", "traps", "back", "lowerback", "biceps", "triceps", "forearms", "abs", "obliques", "glutes", "quads", "hamstrings", "adductors", "calves"];

const text = (value, max) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

function whole(value, min, max, message) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) throw new HttpError(400, message);
  return number;
}

/** Checks a routine from the form: always seven days, Monday first. */
export function cleanRoutine(input) {
  const name = text(input.name, 60);
  if (name.length < 2) throw new HttpError(400, "Give the routine a name.");
  if (!LEVELS.includes(input.level)) throw new HttpError(400, "Pick a level: beginner, advanced or pro.");
  if (!Array.isArray(input.days) || input.days.length !== 7) throw new HttpError(400, "A routine needs all seven days.");
  // Members' ticks point at exercise ids, so an edit keeps the ids it was given.
  const ids = new Set();
  const days = input.days.map((day, index) => {
    if (day?.off) return { off: true, title: "", exercises: [] };
    const list = Array.isArray(day?.exercises) ? day.exercises : [];
    if (!list.length) throw new HttpError(400, `Add an exercise to ${DAY_NAMES[index]}, or make it an off day.`);
    if (list.length > 20) throw new HttpError(400, `${DAY_NAMES[index]} can have 20 exercises at most.`);
    const exercises = list.map((item) => {
      const title = text(item?.name, 80);
      if (!title) throw new HttpError(400, `Write a name for every exercise on ${DAY_NAMES[index]}.`);
      const reps = text(item.reps, 20);
      if (!reps) throw new HttpError(400, `Write the reps for ${title}.`);
      const given = String(item.id ?? "");
      const id = /^[\w-]{8,40}$/.test(given) && !ids.has(given) ? given : randomUUID();
      ids.add(id);
      return {
        id,
        name: title,
        sets: whole(item.sets, 1, 20, `Sets for ${title} must be between 1 and 20.`),
        reps,
        rest: whole(item.rest, 0, 600, `Rest for ${title} must be between 0 and 600 seconds.`),
        note: text(item.note, 160),
        // Only when the gym picked them by hand; otherwise the app works them out from the name.
        ...(Array.isArray(item.muscles) && { muscles: MUSCLES.filter((muscle) => item.muscles.includes(muscle)) }),
      };
    });
    return { off: false, title: text(day.title, 40), exercises };
  });
  if (days.every((day) => day.off)) throw new HttpError(400, "Add at least one workout day.");
  return { name, level: input.level, note: text(input.note, 300), days };
}

export async function createRoutine(store, input) {
  const now = new Date().toISOString();
  await store.insertRoutine({ id: randomUUID(), ...cleanRoutine(input), createdAt: now, updatedAt: now });
}

export const requireRoutine = (db, id) => {
  const routine = db.routines.find((item) => item.id === id);
  if (!routine) throw new HttpError(404, "Routine not found");
  return routine;
};

export async function updateRoutine(store, id, input) {
  const clean = cleanRoutine(input);
  requireRoutine(await store.snapshot(), id);
  await store.updateRoutine(id, { ...clean, updatedAt: new Date().toISOString() });
}

export async function deleteRoutine(store, id) {
  requireRoutine(await store.snapshot(), id);
  await store.deleteRoutine(id);
}

/** Puts members on a routine; a null routineId takes them off theirs. */
export async function assignRoutine(store, input) {
  const memberIds = [...new Set(Array.isArray(input.memberIds) ? input.memberIds : [])];
  if (!memberIds.length) throw new HttpError(400, "Pick at least one member.");
  const routineId = input.routineId ?? null;
  const db = await store.snapshot();
  if (routineId) requireRoutine(db, routineId);
  const known = new Set(db.members.map((member) => member.id));
  if (!memberIds.every((id) => known.has(id))) throw new HttpError(404, "Member not found");
  await store.assignRoutine(memberIds, { routineId, routineAssignedOn: routineId ? karachiDateKey() : null });
}

/** Workout days in a row up to today. Rest days, and a workout still to do today, do not break it. */
export async function workoutStreak(store, memberId) {
  const db = await store.snapshot();
  const member = db.members.find((item) => item.id === memberId);
  if (!member) throw new HttpError(404, "Member not found");
  const routine = db.routines.find((item) => item.id === member.routineId);
  if (!routine) return 0;
  const today = karachiDateKey();
  const trained = new Set(await store.workoutDates(memberId));
  let streak = 0;
  for (let date = today; ; date = addDays(date, -1)) {
    if (trained.has(date)) streak += 1;
    else if (date !== today && !routine.days[dayIndex(date)].off) return streak;
  }
}

/** Ticks one exercise. A member can catch up on earlier days of this week, never on future ones. */
export async function logExercise(store, memberId, input) {
  const db = await store.snapshot();
  const member = db.members.find((item) => item.id === memberId);
  if (!member) throw new HttpError(404, "Member not found");
  const routine = db.routines.find((item) => item.id === member.routineId);
  if (!routine) throw new HttpError(400, "No routine is assigned yet.");
  const today = karachiDateKey();
  const date = String(input.date ?? "");
  const monday = weekMonday(today);
  const inWeek = Array.from({ length: 7 }, (_, index) => addDays(monday, index)).includes(date);
  if (!inWeek || date > today) throw new HttpError(400, "You can only tick exercises of this week, up to today.");
  if (!routine.days[dayIndex(date)].exercises.some((item) => item.id === input.exerciseId)) {
    throw new HttpError(409, "The gym has changed this routine. Refresh to see the new one.");
  }
  const done = new Set(db.workouts.find((item) => item.memberId === memberId && item.date === date)?.done ?? []);
  if (input.done === false) done.delete(input.exerciseId);
  else done.add(input.exerciseId);
  await store.saveWorkout({ memberId, date, done: [...done] });
}

import assert from "node:assert/strict";
import test from "node:test";
import { addDays, dayIndex, karachiDateKey, weekMonday } from "../src/dates.js";
import { assignRoutine, cleanRoutine, logExercise, workoutStreak } from "../src/routines.js";

const squat = { id: "squat-0001", name: "Squat", sets: 3, reps: "8-12", rest: 60 };
const off = { off: true };
const week = (first) => ({ name: "Starter", level: "beginner", days: [first, off, off, off, off, off, off] });
const status = (code) => (error) => error.status === code;

function fakeStore(db) {
  return {
    db,
    snapshot: async () => structuredClone(db),
    assignRoutine: async (ids, patch) => db.members.filter((member) => ids.includes(member.id)).forEach((member) => Object.assign(member, patch)),
    saveWorkout: async (row) => { db.workouts = [...db.workouts.filter((item) => item.memberId !== row.memberId || item.date !== row.date), row]; },
  };
}

test("a routine keeps exercise ids, and gives a repeated id a new one", () => {
  const routine = cleanRoutine(week({ title: " Legs ", exercises: [squat, { ...squat, name: "Lunge" }] }));
  const [first, second] = routine.days[0].exercises;
  assert.equal(routine.days[0].title, "Legs");
  assert.equal(first.id, "squat-0001");
  assert.notEqual(second.id, first.id);
});

test("an incomplete routine is refused", () => {
  const bad = (input) => assert.throws(() => cleanRoutine(input), status(400));
  bad({ ...week({ exercises: [squat] }), level: "expert" });
  bad(week({ exercises: [] }));
  bad(week(off));
  bad(week({ exercises: [{ ...squat, sets: 0 }] }));
  bad(week({ exercises: [{ ...squat, reps: "" }] }));
  bad({ ...week({ exercises: [squat] }), days: [off] });
});

test("only routines and members of this gym can be assigned", async () => {
  const store = fakeStore({ members: [{ id: "m1" }], routines: [{ id: "r1" }], workouts: [] });
  await assert.rejects(assignRoutine(store, { routineId: "other", memberIds: ["m1"] }), status(404));
  await assert.rejects(assignRoutine(store, { routineId: "r1", memberIds: ["m1", "m2"] }), status(404));
  await assignRoutine(store, { routineId: "r1", memberIds: ["m1"] });
  assert.equal(store.db.members[0].routineId, "r1");
  await assignRoutine(store, { routineId: null, memberIds: ["m1"] });
  assert.equal(store.db.members[0].routineId, null);
});

test("a member ticks this week's exercises up to today only", async () => {
  const today = karachiDateKey();
  const days = Array.from({ length: 7 }, (_, index) => ({ off: false, title: "", exercises: [{ ...squat, id: `exercise-${index}` }] }));
  const store = fakeStore({ members: [{ id: "m1", routineId: "r1" }, { id: "m2" }], routines: [{ id: "r1", days }], workouts: [] });
  const exerciseId = `exercise-${dayIndex(today)}`;
  await logExercise(store, "m1", { date: today, exerciseId });
  await logExercise(store, "m1", { date: today, exerciseId });
  assert.deepEqual(store.db.workouts, [{ memberId: "m1", date: today, done: [exerciseId] }]);
  await logExercise(store, "m1", { date: today, exerciseId, done: false });
  assert.deepEqual(store.db.workouts[0].done, []);
  const lastWeek = addDays(weekMonday(today), -1);
  await assert.rejects(logExercise(store, "m1", { date: addDays(today, 1), exerciseId: `exercise-${(dayIndex(today) + 1) % 7}` }), status(400));
  await assert.rejects(logExercise(store, "m1", { date: lastWeek, exerciseId: "exercise-6" }), status(400));
  await assert.rejects(logExercise(store, "m1", { date: today, exerciseId: "gone" }), status(409));
  await assert.rejects(logExercise(store, "m2", { date: today, exerciseId }), status(400));
});

test("a streak skips rest days and today, and ends at a missed workout", async () => {
  const today = karachiDateKey();
  const ago = (days) => addDays(today, -days);
  const restDay = dayIndex(ago(2));
  const days = Array.from({ length: 7 }, (_, index) => ({ off: index === restDay }));
  const streak = (...dates) => workoutStreak({ ...fakeStore({ members: [{ id: "m1", routineId: "r1" }, { id: "m2" }], routines: [{ id: "r1", days }] }), workoutDates: async () => dates }, "m1");
  assert.equal(await streak(), 0);
  assert.equal(await streak(today), 1);
  assert.equal(await streak(ago(1), ago(3), ago(4)), 3); // today still to do, rest day between
  assert.equal(await streak(today, ago(3), ago(4)), 1); // yesterday was missed
});

test("weeks start on Monday", () => {
  assert.equal(weekMonday("2026-12-27"), "2026-12-21");
  assert.equal(weekMonday("2026-12-21"), "2026-12-21");
});

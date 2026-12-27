import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { canChangeRoutine, canReach, notTrainer, scoped, screenOnly, visibleRows } from "../src/access.js";
import { addStaff, setTrainerMembers, updateStaff } from "../src/gym-users.js";
import { SCREENS, screensFor, setPermission } from "../src/permissions.js";
import { buildState } from "../src/state.js";

const status = (code) => (error) => error.status === code;
const staff = (gym, role, extra) => ({ kind: "staff", role, staffId: "t1", screens: screensFor(gym, role), ...extra });

function vendorStore(settings) {
  const db = { gyms: [{ id: "g1", settings }], vendorActivity: [] };
  return {
    gym: db.gyms[0],
    snapshot: async () => structuredClone(db),
    update: async (table, id, patch) => void Object.assign(db[table].find((row) => row.id === id), patch),
    insert: async (table, row) => void db[table].push(row),
  };
}

test("old staff keep their screens, trainers start small, the owner has all", () => {
  assert.deepEqual(screensFor({}, "desk"), ["dashboard", "members", "routines", "store", "payments"]);
  assert.deepEqual(screensFor({}, "trainer"), ["members", "routines"]);
  assert.deepEqual(screensFor({ settings: { permissions: { desk: [] } } }, "owner"), Object.keys(SCREENS));
  assert.deepEqual(screensFor({}, "someone"), []);
});

test("the app lists the same screens as the API", () => {
  const source = fs.readFileSync(new URL("../../frontend/src/lib/screens.ts", import.meta.url), "utf8");
  assert.deepEqual([...source.matchAll(/\{ id: "(\w+)", label: "([^"]+)"/g)].map((match) => [match[1], match[2]]), Object.entries(SCREENS));
});

test("a switch changes one screen of one role and keeps other settings", async () => {
  const store = vendorStore({ hours: "6 to 11" });
  const owner = staff(store.gym, "owner");
  await setPermission(store, "g1", owner, "Sara", { role: "desk", screen: "payments", on: false });
  await setPermission(store, "g1", owner, "Sara", { role: "trainer", screen: "store", on: true });
  assert.equal(store.gym.settings.hours, "6 to 11");
  assert.deepEqual(screensFor(store.gym, "desk"), ["dashboard", "members", "routines", "store"]);
  assert.deepEqual(screensFor(store.gym, "trainer"), ["members", "routines", "store"]);
  for (const bad of [{ role: "owner", screen: "store", on: false }, { role: "desk", screen: "secret", on: true }]) {
    await assert.rejects(setPermission(store, "g1", owner, "Sara", bad), status(400));
  }
});

test("a manager with the Permissions screen cannot give out screens they lack", async () => {
  const store = vendorStore({ permissions: { desk: ["members", "permissions"] } });
  const manager = staff(store.gym, "desk");
  await assert.rejects(setPermission(store, "g1", manager, "M", { role: "desk", screen: "settings", on: true }), status(403));
  await setPermission(store, "g1", manager, "M", { role: "trainer", screen: "members", on: false });
  assert.deepEqual(screensFor(store.gym, "trainer"), ["routines"]);
});

test("a switched-off screen is refused", () => {
  const trainer = staff({}, "trainer");
  screenOnly(trainer, "members");
  screenOnly(trainer, "dashboard", "members");
  assert.throws(() => screenOnly(trainer, "payments"), status(403));
  assert.throws(() => screenOnly({ kind: "member", memberId: "m1" }, "members"), status(403));
  assert.throws(() => notTrainer(trainer), status(403));
});

const DB = {
  members: [
    { id: "m1", name: "Ali", trainerId: "t1", routineId: "r1", joinedOn: "2026-01-01", endsOn: "2030-01-01" },
    { id: "m2", name: "Sara", trainerId: "t2", routineId: "r1", joinedOn: "2026-01-01", endsOn: "2030-01-01" },
    { id: "m3", name: "Omar", joinedOn: "2026-01-01", endsOn: "2030-01-01", routineId: "r2" },
  ],
  payments: ["m1", "m2"].map((memberId) => ({ id: `p-${memberId}`, memberId, amount: 5, createdAt: new Date().toISOString() })),
  checkins: ["m1", "m2"].map((memberId) => ({ memberId, at: new Date().toISOString(), source: "qr" })),
  orders: ["m1", "m2"].map((memberId) => ({ id: `o-${memberId}`, memberId, productId: "bar", quantity: 1, status: "requested", amount: 9, createdAt: new Date().toISOString() })),
  products: [{ id: "bar", name: "Bar", trackStock: true, stock: 5, sortOrder: 1 }],
  routines: [{ id: "r1", name: "A" }, { id: "r2", name: "B" }],
  workouts: [],
};

test("a trainer sees and reaches only their own members, on every screen", () => {
  const trainer = { ...staff({}, "owner"), role: "trainer", memberIds: new Set(["m1"]) };
  const state = scoped(buildState(visibleRows(DB, trainer), "local", { id: "g1" }), trainer);
  for (const rows of [state.payments, state.orders, state.todayCheckins]) assert.deepEqual(rows.map((row) => row.memberId), ["m1"]);
  assert.deepEqual(state.members.map((member) => member.name), ["Ali"]);
  assert.equal(state.checkins14.at(-1).count, 1);
  assert.equal(state.revenue.total, 0);
  assert.equal(state.products[0].left, 3); // everyone's requests still reserve stock
  assert.ok(!/Sara|Omar|"m2"|"m3"/.test(JSON.stringify(state)));
  canReach(trainer, "m1");
  assert.throws(() => canReach(trainer, "m2"), status(403));
  assert.throws(() => canReach(trainer, undefined), status(403));
  assert.throws(() => canChangeRoutine(trainer, DB, "r1"), status(403));
  canChangeRoutine(trainer, DB, "r3");
  canChangeRoutine(staff({}, "desk"), DB, "r1");
});

test("a manager gets only the data of their screens", () => {
  const see = (...desk) => scoped(buildState(DB, "local", { id: "g1" }), staff({ settings: { permissions: { desk } } }, "desk"));
  const members = see("members");
  assert.equal(members.members.length, 3);
  assert.deepEqual([members.payments, members.orders, members.todayCheckins, members.revenue.total], [[], [], [], 0]);
  const store = see("store");
  assert.deepEqual([store.members, store.payments], [[], []]);
  assert.equal(store.orders.length, 2);
  assert.equal(see("dashboard").revenue.total, 0);
  assert.equal(see("payments").payments.length, 2);
});

test("the owner assigns members to a trainer, one trainer each", async () => {
  const db = structuredClone(DB);
  const store = { snapshot: async () => structuredClone(db), assignTrainer: async (ids, trainerId) => db.members.forEach((member) => ids.includes(member.id) && (member.trainerId = trainerId)) };
  const auth = { listGymStaff: async () => [{ id: "t1", role: "trainer" }, { id: "t2", role: "trainer" }, { id: "u1", role: "desk" }] };
  await setTrainerMembers(auth, {}, store, "t1", { memberIds: ["m2", "m3"] });
  assert.deepEqual(db.members.map((member) => member.trainerId), [null, "t1", "t1"]);
  await assert.rejects(setTrainerMembers(auth, {}, store, "t1", { memberIds: ["other-gym"] }), status(404));
  await assert.rejects(setTrainerMembers(auth, {}, store, "u1", { memberIds: ["m1"] }), status(404));
  await assert.rejects(setTrainerMembers(auth, {}, store, "t1", {}), status(400));
});

test("someone let into Users can only manage trainers", async () => {
  delete process.env.GYMORA_SMTP_USER;
  const users = [{ id: "o1", email: "o@g.pk", role: "owner", status: "active" }, { id: "t1", email: "t@g.pk", role: "trainer", status: "active" }];
  const auth = {
    enabled: true,
    listGymStaff: async () => users,
    createLogin: async () => ({ id: "a" }),
    addGymStaff: async (row) => void users.push(row),
    updateGymStaff: async (id, patch) => void Object.assign(users.find((user) => user.id === id), patch),
  };
  const manager = { role: "desk", staffId: "u1" };
  const input = { name: "Bilal", email: "b@g.pk", password: "secret-123" };
  for (const role of ["owner", "desk"]) await assert.rejects(addStaff(auth, { id: "g1", name: "G" }, manager, { ...input, role }), status(403));
  await addStaff(auth, { id: "g1", name: "G" }, manager, { ...input, role: "trainer" });
  assert.equal(users[2].role, "trainer");
  await assert.rejects(updateStaff(auth, {}, manager, "o1", { status: "disabled" }), status(403));
  await assert.rejects(updateStaff(auth, {}, manager, "t1", { role: "owner" }), status(403));
  await updateStaff(auth, {}, manager, "t1", { status: "disabled" });
  assert.equal(users[1].status, "disabled");
});

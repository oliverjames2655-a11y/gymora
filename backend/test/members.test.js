import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { addMember, editMember } from "../src/actions.js";
import { cleanRoutine, MUSCLES } from "../src/routines.js";

const status = (code) => (error) => error.status === code;

function fakeStore() {
  const db = {
    members: [
      { id: "m1", name: "Ali Raza", phone: "0300-1111111", email: "ali@gym.pk", gender: "male", plan: "monthly", endsOn: "2027-01-10", routineId: "r1", routineAssignedOn: "2026-12-01" },
      { id: "m2", name: "Sana Khan", phone: "0300-2222222", email: "sana@gym.pk", authUserId: "auth-2", gender: "female" },
    ],
    routines: [{ id: "r1" }, { id: "r2" }],
  };
  return {
    db,
    gym: { live: true },
    snapshot: async () => structuredClone(db),
    insertMember: async (row) => db.members.push(row),
    insertPayment: async () => {},
    updateMember: async (id, patch) => Object.assign(db.members.find((member) => member.id === id), patch),
  };
}
const ali = { name: "Ali Raza", phone: "03001111111", email: "ali@gym.pk", gender: "male", routineId: "r1" };

test("a new member can start on a routine of this gym", async () => {
  const store = fakeStore();
  const input = { name: "Bilal", phone: "03003333333", plan: "monthly", method: "cash" };
  await assert.rejects(addMember(store, { ...input, routineId: "other" }), status(404));
  assert.equal(store.db.members.length, 2);
  await addMember(store, { ...input, routineId: "r2" });
  assert.equal(store.db.members[2].routineId, "r2");
  assert.ok(store.db.members[2].routineAssignedOn);
  await addMember(store, { ...input, phone: "03004444444" });
  assert.equal(store.db.members[3].routineId, undefined);
});

test("editing changes details and routine, never the plan or its dates", async () => {
  const store = fakeStore();
  await editMember(store, "m1", { ...ali, name: "Ali  Ahmed", plan: "annual", endsOn: "2030-01-01" });
  const [member] = store.db.members;
  assert.equal(member.name, "Ali Ahmed");
  assert.equal(member.plan, "monthly");
  assert.equal(member.endsOn, "2027-01-10");
  assert.equal(member.routineAssignedOn, "2026-12-01"); // same routine keeps its date
  await editMember(store, "m1", { ...ali, routineId: "r2" });
  assert.equal(member.routineId, "r2");
  assert.notEqual(member.routineAssignedOn, "2026-12-01");
  await editMember(store, "m1", { ...ali, routineId: null });
  assert.equal(member.routineId, null);
  assert.equal(member.routineAssignedOn, null);
});

test("an edit cannot take another member's contacts, a foreign routine or a sign-in email", async () => {
  const store = fakeStore();
  await assert.rejects(editMember(store, "m1", { ...ali, phone: "03002222222" }), status(400));
  await assert.rejects(editMember(store, "m1", { ...ali, email: "SANA@gym.pk" }), status(400));
  await assert.rejects(editMember(store, "m1", { ...ali, routineId: "other" }), status(404));
  await assert.rejects(editMember(store, "nobody", ali), status(404));
  const sana = { name: "Sana Khan", phone: "03002222222", email: "sana@gym.pk", gender: "female" };
  await assert.rejects(editMember(store, "m2", { ...sana, email: "new@gym.pk" }), status(400));
  await editMember(store, "m2", { ...sana, name: "Sana Ali" });
  assert.equal(store.db.members[1].name, "Sana Ali");
});

test("picked body parts are kept, and match the app and its 3D model", () => {
  const exercise = { name: "My move", sets: 3, reps: "10", rest: 60 };
  const save = (muscles) => cleanRoutine({ name: "Week", level: "pro", days: [{ exercises: [{ ...exercise, muscles }] }, ...Array(6).fill({ off: true })] }).days[0].exercises[0].muscles;
  assert.deepEqual(save(["calves", "chest", "tail"]), ["chest", "calves"]);
  assert.deepEqual(save([]), []);
  assert.equal(save(undefined), undefined);

  const read = (file) => fs.readFileSync(new URL(`../../frontend/${file}`, import.meta.url));
  const inApp = [...read("src/lib/muscles.ts").toString().matchAll(/\{ id: "(\w+)", label/g)].map((match) => match[1]);
  assert.deepEqual(inApp, MUSCLES);
  const glb = read("public/models/body.glb");
  const { meshes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
  assert.deepEqual(MUSCLES.filter((id) => !meshes.some((mesh) => mesh.name === id)), []);
});

import assert from "node:assert/strict";
import test from "node:test";
import { scoped } from "../src/access.js";
import { checkIn } from "../src/actions.js";
import { updateEntrance } from "../src/entrance.js";
import { gymDetails, updateSettings } from "../src/gym-settings.js";
import { buildState } from "../src/state.js";
import { buildVendorSeed } from "../src/vendor/seed.js";

const status = (code) => (error) => error.status === code;
const gate = { lat: 24.8138, lng: 67.0672, accuracy: 15 };
const north = (meters, accuracy = 15) => ({ ...gate, lat: gate.lat + meters / 111195, accuracy });

function setup() {
  const vdb = buildVendorSeed();
  const gym = vdb.gyms[0];
  const vendorStore = {
    snapshot: async () => structuredClone(vdb),
    update: async (table, id, patch) => void Object.assign(vdb[table].find((row) => row.id === id), patch),
    insert: async (table, row) => void vdb[table].push(row),
  };
  const member = { name: "Ali Raza", joinedOn: "2026-01-01", plan: "monthly", startsOn: "2026-01-01", endsOn: "2099-01-01" };
  const db = { members: [{ ...member, id: "m1" }, { ...member, id: "m2", endsOn: "2026-01-31" }], payments: [], checkins: [], routines: [], workouts: [], products: [], orders: [] };
  const store = { gym, snapshot: async () => structuredClone(db), insertCheckin: async (row) => void db.checkins.push(row) };
  return { gym, db, store, entrance: (input) => updateEntrance(vendorStore, gym.id, input), settings: (input) => updateSettings(vendorStore, gym.id, "Sara", input) };
}

test("a new entrance QR is active at once and expires the old", async () => {
  const { gym, store, entrance, settings } = setup();
  await assert.rejects(entrance({}), status(400));
  await assert.rejects(entrance({ code: " " }), status(400));
  await settings({ location: gate });
  await entrance({ code: "first" });
  await entrance({ code: "second" });
  assert.ok(gym.settings.location); // saving one keeps the other
  await assert.rejects(checkIn(store, "m1", { source: "qr", code: "first", position: gate }), /expired/);
  await checkIn(store, "m1", { source: "qr", code: "second", position: gate });
});

test("a scan counts only near the gym", async () => {
  const { db, store, entrance, settings } = setup();
  const scan = (position, id = "m1") => checkIn(store, id, { source: "qr", code: "qr", position });
  await entrance({ code: "qr" });
  await assert.rejects(scan(gate), /not set up/); // no location yet
  await assert.rejects(settings({ location: { lat: "x", lng: 0, accuracy: 1 } }), status(400));
  await settings({ location: { ...gate, accuracy: 0 } });
  for (const away of [undefined, {}, { lat: null, lng: null, accuracy: 1 }, { ...gate, lat: 91 }, north(200), north(400, 100000)]) {
    await assert.rejects(scan(away), (error) => error.status === 403 && error.message === "You are not at the gym");
  }
  await assert.rejects(scan(gate, "m2"), /Membership expired/);
  assert.equal(db.checkins.length, 0);
  await scan(north(120));
  assert.deepEqual([db.checkins[0].memberId, db.checkins[0].source], ["m1", "qr"]);
  await assert.rejects(scan(gate), /Already/);
});

test("a rough gym location is saved, and gives members up to 100 m more", async () => {
  const { gym, store, entrance, settings } = setup();
  const scan = (position) => checkIn(store, "m1", { source: "qr", code: "qr", position });
  await entrance({ code: "qr" });
  await settings({ location: { ...gate, accuracy: 4000 } });
  assert.equal(gym.settings.location.accuracy, 4000);
  await assert.rejects(scan(north(280)), status(403));
  await scan(north(240));
});

test("a member sees their own data before the day's scan, but never the code or the location", async () => {
  const { gym, db, store, entrance, settings } = setup();
  const view = () => scoped(buildState(db, "local", gym), { kind: "member", memberId: "m1" });
  assert.equal(view().gym.entranceReady, false);
  await entrance({ code: "secret-qr" });
  await settings({ location: gate });
  assert.equal(view().gym.entranceReady, true);
  assert.deepEqual(view().members.map((member) => [member.id, member.checkedInToday]), [["m1", false]]);
  await checkIn(store, "m1", { source: "qr", code: "secret-qr", position: gate });
  assert.equal(view().members[0].checkedInToday, true);
  assert.ok(!JSON.stringify(view()).includes("secret-qr"));
  assert.equal(view().gym.location, undefined);
  const entranceOnly = gymDetails(gym, false, true); // a manager with only the Entrance QR screen
  assert.deepEqual([entranceOnly.entrance.code, entranceOnly.phone], ["secret-qr", undefined]);
});

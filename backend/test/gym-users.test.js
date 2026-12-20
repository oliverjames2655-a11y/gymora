import assert from "node:assert/strict";
import test from "node:test";
import { buildVendorSeed } from "../src/vendor/seed.js";
import { addGymUser, onboardGym } from "../src/vendor/actions.js";

function memoryStore() {
  const db = buildVendorSeed();
  return {
    db,
    snapshot: async () => structuredClone(db),
    insert: async (table, row) => void db[table].push(row),
    update: async (table, id, patch) => void Object.assign(db[table].find((row) => row.id === id), patch),
  };
}

function fakeAuth({ failLogin = false } = {}) {
  const staff = [];
  return {
    enabled: true,
    staff,
    listGymStaff: async () => staff,
    createLogin: async (email, password) => {
      if (failLogin) throw new Error("Supabase down.");
      assert.equal(password.length, 12);
      return { id: `auth-${email}`, existing: false };
    },
    addGymStaff: async (row) => void staff.push(row),
  };
}

const owner = (store) => store.db.vendorUsers.find((user) => user.role === "owner");
const gymInput = { name: "Test Gym Clifton", city: "Karachi", ownerName: "Sara Khan", phone: "0300-1234567", plan: "growth", cycle: "trial" };

test("onboarding needs the owner's email", async () => {
  const store = memoryStore();
  await assert.rejects(() => onboardGym(store, owner(store), gymInput, fakeAuth()), /owner's email/);
});

test("onboarding makes a super admin login for that email", async () => {
  delete process.env.GYMORA_SMTP_USER;
  const store = memoryStore();
  const auth = fakeAuth();
  const result = await onboardGym(store, owner(store), { ...gymInput, email: "Sara@Example.com" }, auth);
  const gym = store.db.gyms.find((item) => item.name === gymInput.name);
  assert.deepEqual(auth.staff, [{ gymId: gym.id, name: "Sara Khan", email: "sara@example.com", role: "owner", authUserId: "auth-sara@example.com" }]);
  assert.match(result.notice, /no email went out/);
  await assert.rejects(() => addGymUser(store, owner(store), gym.id, { name: "Sara", email: "sara@example.com", role: "desk" }, auth), /already a gym user/);
});

test("a failed login keeps the gym and reports it", async () => {
  const store = memoryStore();
  const result = await onboardGym(store, owner(store), { ...gymInput, email: "sara@example.com" }, fakeAuth({ failLogin: true }));
  assert.ok(store.db.gyms.some((item) => item.name === gymInput.name));
  assert.match(result.notice, /Gym created, but the super admin login failed: Supabase down/);
});

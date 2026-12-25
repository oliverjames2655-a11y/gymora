import assert from "node:assert/strict";
import test from "node:test";
import { buildVendorSeed } from "../src/vendor/seed.js";
import { publicPlans, signupGym, visitorId } from "../src/vendor/signup.js";

delete process.env.GYMORA_SMTP_USER;

function memoryStore({ failOn } = {}) {
  const db = buildVendorSeed();
  return {
    db,
    snapshot: async () => structuredClone(db),
    insert: async (table, row) => {
      if (table === failOn) throw new Error("Database down.");
      db[table].push(row);
    },
    remove: async (table, id) => void (db[table] = db[table].filter((row) => row.id !== id)),
  };
}

function fakeAuth(taken = []) {
  const logins = new Set(taken);
  const staff = [];
  return {
    enabled: true,
    logins,
    staff,
    listGymStaff: async () => staff,
    createLogin: async (email, _password, options) => {
      assert.equal(options.mustBeNew, true);
      if (logins.has(email)) throw Object.assign(new Error("This email already has an app login."), { status: 409 });
      logins.add(email);
      return { id: email, existing: false };
    },
    deleteLogin: async (id) => void logins.delete(id),
    addGymStaff: async (row) => void staff.push(row),
  };
}

const input = { name: "Test Gym Clifton", city: "Karachi", ownerName: "Sara Khan", phone: "0300-1234567", email: "sara@example.com", plan: "growth", cycle: "annual", primaryColor: "#f97316" };

test("a visitor gets a branded trial gym, an owner login and no invoice", async () => {
  const store = memoryStore();
  const auth = fakeAuth();
  const invoices = store.db.vendorInvoices.length;
  // Fields only the vendor may choose are ignored.
  const result = await signupGym(store, visitorId("1.1.1.1"), { ...input, live: true, status: "active", accountManagerId: store.db.vendorUsers[0].id }, auth);
  const gym = store.db.gyms.find((item) => item.slug === "test-gym-clifton");
  assert.deepEqual([gym.status, gym.live, gym.accountManagerId, gym.primaryColor], ["trial", false, null, "#f97316"]);
  assert.equal(store.db.subscriptions.find((term) => term.gymId === gym.id).cycle, "trial");
  assert.equal(store.db.vendorInvoices.length, invoices);
  assert.equal(auth.staff[0].role, "owner");
  assert.equal(auth.staff[0].gymId, gym.id);
  assert.match(store.db.vendorActivity.at(-1).detail, /annual billing/);
  assert.deepEqual(result, { slug: "test-gym-clifton", name: input.name, email: input.email, mailed: false, demo: false }); // never the password
});

test("an email with a login is refused and leaves no gym behind", async () => {
  const store = memoryStore();
  await assert.rejects(() => signupGym(store, visitorId("1.1.1.2"), input, fakeAuth([input.email])), /already has an app login/);
  assert.ok(!store.db.gyms.some((gym) => gym.name === input.name));
});

test("a half-saved signup is undone", async () => {
  const store = memoryStore({ failOn: "subscriptions" });
  const auth = fakeAuth();
  await assert.rejects(() => signupGym(store, visitorId("1.1.1.3"), input, auth), /Database down/);
  assert.ok(!store.db.gyms.some((gym) => gym.name === input.name));
  assert.equal(auth.logins.size, 0);
});

test("names cannot carry links; real gym names pass", async () => {
  const store = memoryStore();
  for (const name of ["Win at evil.com", "http://x", "a <b>"]) {
    await assert.rejects(() => signupGym(store, visitorId("1.1.1.4"), { ...input, name }, fakeAuth()), /web link/);
  }
  await signupGym(store, visitorId("1.1.1.4"), { ...input, name: "Dr.Ali's 24/7 Gym & Spa" }, fakeAuth());
});

test("five gyms a day per visitor, then 429", async () => {
  const store = memoryStore();
  const auth = fakeAuth();
  const go = (i, ip) => signupGym(store, visitorId(ip), { ...input, name: `Gym ${i}`, email: `o${i}@example.com` }, auth);
  for (let i = 0; i < 5; i++) await go(i, "2.2.2.2");
  await assert.rejects(() => go(5, "2.2.2.2"), { status: 429 });
  await go(6, "3.3.3.3");
});

test("only plans on sale are public, without internal numbers", () => {
  const vdb = buildVendorSeed();
  vdb.saasPlans[0].active = false;
  const plans = publicPlans(vdb);
  assert.deepEqual(plans.map((plan) => plan.id), ["growth", "pro"]);
  assert.ok(!("active" in plans[0]));
});

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import nodemailer from "nodemailer";
import { notifyMemberLogin } from "../src/mail.js";
import { buildVendorState } from "../src/vendor/state.js";
import { onboardGym, updateGym } from "../src/vendor/actions.js";
import { buildVendorSeed } from "../src/vendor/seed.js";
import { signupGym, visitorId } from "../src/vendor/signup.js";

const APP = "abcd efgh ijkl mnop";
const input = { name: "Test Gym Clifton", city: "Karachi", ownerName: "Sara Khan", phone: "0300-1234567", email: "sara@example.com", plan: "growth", cycle: "trial" };
const member = { name: "Ali Raza", email: "ali@example.com", password: "password1" };
const gymStore = { gymOwner: async () => ({ name: "Sara Khan", email: "sara@example.com" }) };
const demoAuth = { enabled: false };

// Stands in for Gmail: it knows one app password for sara@ and our own mailbox.
let sent;
let refused;
nodemailer.createTransport = ({ auth }) => {
  const check = () => {
    const ok = auth.user === "ours@example.com" || (auth.user === "sara@example.com" && auth.pass === "abcdefghijklmnop" && !refused);
    if (!ok) throw Object.assign(new Error("535 Bad credentials"), { code: "EAUTH" });
  };
  return {
    verify: async () => check(),
    sendMail: async (mail) => (check(), void sent.push({ via: auth.user, ...mail })),
  };
};

function memoryStore() {
  const db = buildVendorSeed();
  return {
    db,
    snapshot: async () => structuredClone(db),
    insert: async (table, row) => void db[table].push(row),
    update: async (table, id, patch) => void Object.assign(db[table].find((row) => row.id === id), patch),
    remove: async (table, id) => void (db[table] = db[table].filter((row) => row.id !== id)),
  };
}
const actor = (store) => store.db.vendorUsers.find((user) => user.role === "owner");
const saved = (store) => store.db.gyms.find((gym) => gym.name === input.name);

beforeEach(() => {
  sent = [];
  refused = false;
  Object.assign(process.env, { GYMORA_SMTP_USER: "ours@example.com", GYMORA_SMTP_PASS: "x", GATE_SECRET: "a-test-secret-of-more-than-32-letters" });
  console.error = () => {};
});

test("without an app password, our mailbox sends and the gym's email shows in the sender", async () => {
  const store = memoryStore();
  await onboardGym(store, actor(store), input, demoAuth);
  assert.equal(saved(store).settings, undefined); // still works before the settings column exists
  assert.deepEqual(await notifyMemberLogin(gymStore, store, member, saved(store).id), { sent: true });
  assert.equal(sent[0].via, "ours@example.com");
  assert.deepEqual(sent[0].from, { name: "Test Gym Clifton (sara@example.com)", address: "ours@example.com" });
  assert.equal(sent[0].replyTo.address, "sara@example.com");
});

test("with an app password, the gym's own mailbox sends; from the signup and the vendor form", async () => {
  for (const create of [
    (store) => signupGym(store, visitorId("9.9.9.9"), { ...input, appPassword: APP }, demoAuth),
    (store) => onboardGym(store, actor(store), { ...input, appPassword: APP }, demoAuth),
  ]) {
    sent = [];
    const store = memoryStore();
    const result = await create(store);
    delete process.env.GYMORA_SMTP_PASS; // needs nothing of ours
    assert.deepEqual(await notifyMemberLogin(gymStore, store, member, saved(store).id), { sent: true });
    assert.equal(sent[0].via, "sara@example.com");
    assert.equal(sent[0].from.address, "sara@example.com");
    // The password is readable nowhere: not saved, not logged, not sent to any browser.
    const vendorState = buildVendorState(await store.snapshot(), { members: [], payments: [], checkins: [], orders: [] }, actor(store), "local");
    assert.equal(vendorState.gyms.find((gym) => gym.name === input.name).mailFrom, "sara@example.com");
    const { secret } = saved(store).settings.mailbox;
    assert.doesNotMatch(JSON.stringify([store.db, result, vendorState]), /abcd ?efgh/);
    assert.ok(!JSON.stringify([result, vendorState]).includes(secret));
  }
});

test("a wrong app password is refused and creates nothing", async () => {
  const store = memoryStore();
  await assert.rejects(onboardGym(store, actor(store), { ...input, appPassword: "my-normal-password" }, demoAuth), /16 letters/);
  await assert.rejects(signupGym(store, visitorId("9.9.9.8"), { ...input, appPassword: "zzzz zzzz zzzz zzzz" }, demoAuth), /Gmail refused/);
  process.env.GATE_SECRET = "short";
  await assert.rejects(onboardGym(store, actor(store), { ...input, appPassword: APP }, demoAuth), /GATE_SECRET/);
  assert.equal(saved(store), undefined);
});

test("the vendor adds and removes it later, keeping the gym's other settings", async () => {
  const store = memoryStore();
  await onboardGym(store, actor(store), input, demoAuth);
  const { id } = saved(store);
  saved(store).settings = { hours: "6 to 11" };
  await updateGym(store, actor(store), id, { appPassword: APP });
  assert.deepEqual([saved(store).settings.hours, saved(store).settings.mailbox.email], ["6 to 11", "sara@example.com"]);
  await updateGym(store, actor(store), id, { city: "Lahore", appPassword: "" }); // empty keeps it
  assert.ok(saved(store).settings.mailbox);
  await updateGym(store, actor(store), id, { appPassword: null });
  assert.deepEqual(saved(store).settings, { hours: "6 to 11" });
});

test("a revoked app password or a changed key falls back to our mailbox and says so", async () => {
  const store = memoryStore();
  await onboardGym(store, actor(store), { ...input, appPassword: APP }, demoAuth);
  const go = () => notifyMemberLogin(gymStore, store, member, saved(store).id);
  refused = true;
  assert.match((await go()).error, /emailed from GymManagement.*sara@example.com could not send/);
  refused = false;
  process.env.GATE_SECRET = "another-test-secret-of-32-letters-or-more";
  const result = await go();
  assert.deepEqual([result.sent, sent.length, sent[1].via], [true, 2, "ours@example.com"]);
  delete process.env.GYMORA_SMTP_PASS;
  assert.equal((await go()).sent, false);
});

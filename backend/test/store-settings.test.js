import assert from "node:assert/strict";
import test from "node:test";
import { ownerOnly, scoped } from "../src/access.js";
import { createOrder } from "../src/actions.js";
import { plansFor, settingsOf, updateSettings } from "../src/gym-settings.js";
import { addStaff, updateStaff } from "../src/gym-users.js";
import { availability, createProduct, productPatch, unitsLeft, updateProduct } from "../src/products.js";
import { buildState } from "../src/state.js";
import { publicBrand } from "../src/vendor/branding.js";
import { buildVendorSeed } from "../src/vendor/seed.js";

const status = (code) => (error) => error.status === code;
const gym = { id: "g1", name: "Iron House", live: false };
const bar = { id: "bar", name: "Protein Bar", category: "protein", description: "", price: 450, unit: "1 bar", emoji: "🍫", trackStock: true, stock: 5, sortOrder: 1 };

function gymStore(overrides = {}) {
  const db = { members: [{ id: "m1", name: "Ali", joinedOn: "2026-01-01", endsOn: "2027-01-01" }, { id: "m2", name: "Sara", joinedOn: "2026-01-01", endsOn: "2027-01-01" }], payments: [], checkins: [], routines: [], workouts: [], products: [{ ...bar }], orders: [], images: {}, ...overrides.db };
  return {
    db,
    gym: overrides.gym ?? gym,
    snapshot: async () => structuredClone(db),
    insertOrder: async (row) => void db.orders.push(row),
    insertProduct: async (row) => void db.products.push(row),
    updateProduct: async (id, patch) => void Object.assign(db.products.find((item) => item.id === id), patch),
    saveProductImage: async (id, image) => void (db.images[id] = image),
  };
}

test("stock switches and counts decide what a member can buy", async () => {
  const store = gymStore();
  const buy = (quantity, memberId = "m1") => createOrder(store, { memberId, productId: "bar", quantity }, { byMember: true });
  await buy(3);
  assert.equal(unitsLeft(store.db.products[0], store.db.orders), 2);
  assert.equal(availability(store.db.products[0], 2, 3), "low");
  await assert.rejects(buy(3), /Only 2 left/);
  await updateProduct(store, "bar", { stockStatus: "out" });
  await assert.rejects(buy(1), /out of stock/);
  await updateProduct(store, "bar", { stockStatus: "low" });
  await buy(2);
  await assert.rejects(buy(1), /out of stock/);
  await updateProduct(store, "bar", { stock: 50, stockStatus: "auto", active: false });
  await assert.rejects(buy(1), status(404));
});

test("a closed store stops members, not the desk", async () => {
  const store = gymStore({ gym: { ...gym, settings: { storeOpen: false } } });
  const order = { memberId: "m1", productId: "bar", quantity: 1 };
  await assert.rejects(createOrder(store, order, { byMember: true }), /closed/);
  await createOrder(store, order);
  assert.equal(store.db.orders.length, 1);
});

test("a rename keeps the name a member bought", async () => {
  const store = gymStore();
  await createOrder(store, { memberId: "m1", productId: "bar", quantity: 1 });
  await updateProduct(store, "bar", { name: "Energy Bar" });
  assert.equal(buildState(store.db, "local", gym).orders[0].productName, "Protein Bar");
});

test("the product form is checked", async () => {
  const good = { name: "Shaker", category: "gear", price: "900", stock: "4" };
  assert.deepEqual(productPatch(good, null), { name: "Shaker", category: "gear", trackStock: true, emoji: "🎽", description: "", price: 900, unit: "1 piece", stock: 4 });
  assert.equal(productPatch({ ...good, category: "pt", stock: undefined }, null).stock, null);
  for (const bad of [{ name: "" }, { category: "car" }, { price: "" }, { price: 0 }, { stock: "" }, { stock: -1 }, { stockStatus: "maybe" }]) {
    assert.throws(() => productPatch({ ...good, ...bad }, null), status(400));
  }
  const store = gymStore();
  await assert.rejects(createProduct(store, { ...good, image: "data:image/svg+xml;base64,AAAA" }), status(400));
  await createProduct(store, { ...good, image: "data:image/png;base64,AAAA" });
  const saved = store.db.products[1];
  assert.ok(saved.imageVersion && store.db.images[saved.id]);
  await updateProduct(store, saved.id, { price: 950 });
  assert.equal(store.db.products[1].imageVersion, saved.imageVersion);
});

test("a member's state holds only their own purchases and items on sale", async () => {
  const store = gymStore({ db: { products: [{ ...bar }, { ...bar, id: "old", active: false }] } });
  await createOrder(store, { memberId: "m1", productId: "bar", quantity: 1 });
  await createOrder(store, { memberId: "m2", productId: "bar", quantity: 1 });
  const state = buildState(store.db, "local", { ...gym, phone: "0300-1234567" });
  const mine = scoped(state, { kind: "member", memberId: "m1" });
  assert.deepEqual(mine.orders.map((order) => order.memberId), ["m1"]);
  assert.deepEqual(mine.products.map((product) => product.id), ["bar"]);
  assert.equal(mine.gym.phone, undefined);
  assert.equal(scoped(state, { kind: "staff", role: "desk", screens: ["store"] }).orders.length, 2);
});

test("only an owner passes ownerOnly", () => {
  ownerOnly({ kind: "staff", role: "owner" });
  assert.throws(() => ownerOnly({ kind: "staff", role: "desk" }), status(403));
  assert.throws(() => ownerOnly({ kind: "member", memberId: "m1" }), status(403));
});

test("an owner adds staff, and cannot lock themselves out", async () => {
  delete process.env.GYMORA_SMTP_USER;
  const users = [{ id: "u1", name: "Owner", email: "owner@gym.pk", role: "owner", status: "active" }];
  const auth = {
    enabled: true,
    listGymStaff: async () => users,
    createLogin: async (email, _password, options) => (assert.equal(options.mustBeNew, true), { id: `auth-${email}` }),
    addGymStaff: async (row) => void users.push({ id: "u2", status: "active", ...row }),
    updateGymStaff: async (id, patch) => void Object.assign(users.find((user) => user.id === id), patch),
  };
  const owner = { role: "owner", staffId: "u1" };
  const input = { name: "Bilal", email: "Bilal@gym.pk", role: "desk", password: "secret-123" };
  await assert.rejects(addStaff(auth, gym, owner, { ...input, password: "short" }), status(400));
  await assert.rejects(addStaff(auth, gym, owner, { ...input, role: "admin" }), status(400));
  await assert.rejects(addStaff(auth, gym, owner, { ...input, name: "Visit evil.com" }), status(400));
  assert.equal((await addStaff(auth, gym, owner, input)).mail.sent, false);
  assert.deepEqual([users[1].email, users[1].role, users[1].gymId], ["bilal@gym.pk", "desk", "g1"]);
  await assert.rejects(addStaff(auth, gym, owner, input), /already a user/);
  await updateStaff(auth, gym, owner, "u2", { status: "disabled" });
  assert.equal(users[1].status, "disabled");
  await assert.rejects(updateStaff(auth, gym, owner, "u1", { role: "desk" }), /your own/);
  await assert.rejects(updateStaff(auth, gym, owner, "u1", { status: "disabled" }), /your own/);
  await assert.rejects(updateStaff(auth, gym, owner, "other-gym-user", { name: "Xavier" }), status(404));
});

test("a failed gym user row removes its new login", async () => {
  let removed = null;
  const auth = {
    enabled: true,
    listGymStaff: async () => [],
    createLogin: async () => ({ id: "auth-1" }),
    addGymStaff: async () => { throw new Error("down"); },
    deleteLogin: async (id) => void (removed = id),
  };
  await assert.rejects(addStaff(auth, gym, { role: "owner" }, { name: "Bilal", email: "b@gym.pk", role: "desk", password: "secret-123" }), /down/);
  assert.equal(removed, "auth-1");
});

test("settings keep the address on a rename and ignore fields that are not the owner's", async () => {
  const db = buildVendorSeed();
  const target = db.gyms[0];
  delete target.slug;
  const before = publicBrand(target).slug;
  const vendorStore = {
    snapshot: async () => structuredClone(db),
    update: async (table, id, patch) => void Object.assign(db[table].find((row) => row.id === id), patch),
    insert: async (table, row) => void db[table].push(row),
  };
  const save = (input) => updateSettings(vendorStore, target.id, "Sara", input);
  const { branches, status: license } = target;
  await save({ name: "New Name Gym", slug: "hijack", branches: 40, status: "active", lowStockAt: 5, fees: { monthly: 7000, quarterly: 18000, annual: 60000 } });
  assert.equal(target.name, "New Name Gym");
  assert.equal(publicBrand(target).slug, before);
  assert.deepEqual([target.branches, target.status], [branches, license]);
  assert.equal(plansFor(target).monthly.price, 7000);
  await save({ hours: "6am to 11pm" });
  assert.deepEqual([settingsOf(target).lowStockAt, settingsOf(target).hours], [5, "6am to 11pm"]);
  for (const bad of [{ name: "www.evil.com" }, { deskPhone: "123" }, { lowStockAt: "" }, { fees: { monthly: 0 } }, { primaryColor: "red" }]) {
    await assert.rejects(save(bad), status(400));
  }
});

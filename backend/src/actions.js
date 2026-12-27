import { randomUUID } from "crypto";
import { METHODS } from "./catalog.js";
import { addDays, diffDays, karachiDateKey } from "./dates.js";
import { HttpError } from "./errors.js";
import { validGate } from "./gate.js";
import { notifyMemberLogin } from "./mail.js";
import { plansFor, settingsOf } from "./gym-settings.js";
import { unitsLeft } from "./products.js";
import { requireRoutine } from "./routines.js";

export function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  const local = digits.startsWith("92") ? `0${digits.slice(2)}` : digits;
  if (!/^03\d{9}$/.test(local)) return null;
  return `${local.slice(0, 4)}-${local.slice(4)}`;
}

function requireMember(db, id) {
  const member = db.members.find((item) => item.id === id);
  if (!member) throw new HttpError(404, "Member not found");
  return member;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The fields shared by the new member and edit member forms. */
function readPerson(input) {
  const name = String(input.name || "").trim().replace(/\s+/g, " ");
  if (name.length < 2) throw new HttpError(400, "Enter the full name.");
  const phone = normalizePhone(input.phone);
  if (!phone) throw new HttpError(400, "Enter a mobile like 0300-1234567.");
  const email = String(input.email || "").trim().toLowerCase();
  if (email && !EMAIL.test(email)) throw new HttpError(400, "That email does not look right.");
  return { name, phone, email: email || null, gender: input.gender === "female" ? "female" : "male" };
}

function refuseTaken(members, { phone, email }) {
  if (members.some((member) => member.phone === phone)) throw new HttpError(400, "That mobile is already registered.");
  if (email && members.some((member) => member.email?.toLowerCase() === email)) throw new HttpError(400, "That email is already registered.");
}

export async function addMember(store, input, auth, ctx) {
  const person = readPerson(input);
  const { name, email } = person;
  const plan = plansFor(store.gym)[input.plan];
  if (!plan) throw new HttpError(400, "Pick a plan.");
  if (!METHODS.some((method) => method.id === input.method)) throw new HttpError(400, "Pick a payment method.");
  const db = await store.snapshot();
  refuseTaken(db.members, person);
  const routineId = input.routineId || null;
  if (routineId) requireRoutine(db, routineId);

  let authUserId = null;
  if (auth?.enabled) {
    if (!email) throw new HttpError(400, "Enter an email so this member can sign in.");
    const password = String(input.password ?? "");
    if (password.length < 8) throw new HttpError(400, "Set an app password of at least 8 characters.");
    authUserId = (await auth.createLogin(email, password, { mustBeNew: true })).id;
  }

  const today = karachiDateKey();
  const id = randomUUID();
  const endsOn = addDays(today, plan.days - 1);
  await store.insertMember({
    id,
    ...person,
    joinedOn: today,
    plan: plan.id,
    startsOn: today,
    endsOn,
    ...(authUserId && { authUserId }),
    ...(routineId && { routineId, routineAssignedOn: today }),
  });
  await store.insertPayment({
    id: randomUUID(),
    memberId: id,
    plan: plan.id,
    amount: plan.price,
    method: input.method,
    periodStart: today,
    periodEnd: endsOn,
    createdAt: new Date().toISOString(),
  });
  if (auth?.enabled) {
    return { mail: await notifyMemberLogin(store, ctx?.vendorStore, { name, email, password: String(input.password ?? "") }, ctx?.gymId) };
  }
}

/** Corrects a member's details and routine. Plan and dates only move through a renewal, which records the payment. */
export async function editMember(store, memberId, input) {
  const person = readPerson(input);
  const db = await store.snapshot();
  const member = requireMember(db, memberId);
  // The email is the sign-in name in Supabase Auth, so changing it only here would lock the member out.
  if (member.authUserId && person.email !== (member.email?.toLowerCase() ?? null)) {
    throw new HttpError(400, "This email is used to sign in, so it cannot be changed here.");
  }
  refuseTaken(db.members.filter((item) => item.id !== member.id), person);
  const routineId = input.routineId || null;
  const moved = routineId !== (member.routineId ?? null);
  if (moved && routineId) requireRoutine(db, routineId);
  await store.updateMember(member.id, {
    ...person,
    ...(moved && { routineId, routineAssignedOn: routineId ? karachiDateKey() : null }),
  });
}

export async function renewMember(store, memberId, input) {
  const plan = plansFor(store.gym)[input.plan];
  if (!plan) throw new HttpError(400, "Pick a plan.");
  if (!METHODS.some((method) => method.id === input.method)) throw new HttpError(400, "Pick a payment method.");
  const db = await store.snapshot();
  const member = requireMember(db, memberId);
  const today = karachiDateKey();
  const active = diffDays(today, member.endsOn) >= 0;
  const startsOn = active ? member.startsOn : today;
  const endsOn = active ? addDays(member.endsOn, plan.days) : addDays(today, plan.days - 1);
  const periodStart = active ? addDays(member.endsOn, 1) : today;
  await store.updateMember(member.id, { plan: plan.id, startsOn, endsOn });
  await store.insertPayment({
    id: randomUUID(),
    memberId: member.id,
    plan: plan.id,
    amount: plan.price,
    method: input.method,
    periodStart,
    periodEnd: endsOn,
    createdAt: new Date().toISOString(),
  });
}

export async function demoPay(store, memberId) {
  const db = await store.snapshot();
  const member = requireMember(db, memberId);
  const today = karachiDateKey();
  const active = diffDays(today, member.endsOn) >= 0;
  const periodStart = active ? addDays(member.endsOn, 1) : today;
  const endsOn = addDays(periodStart, 29);
  await store.updateMember(member.id, { endsOn, startsOn: active ? member.startsOn : today });
  await store.insertPayment({
    id: randomUUID(),
    memberId: member.id,
    plan: member.plan,
    amount: 2000,
    method: "demo",
    periodStart,
    periodEnd: endsOn,
    createdAt: new Date().toISOString(),
  });
}

export async function checkIn(store, memberId, input) {
  const source = input.source === "desk" ? "desk" : "qr";
  if (source === "qr" && !validGate(input.code)) {
    throw new HttpError(400, "This gate code has expired. Scan the screen again.");
  }
  const db = await store.snapshot();
  const member = requireMember(db, memberId);
  const today = karachiDateKey();
  if (diffDays(today, member.endsOn) < 0) {
    throw new HttpError(400, "Membership expired. Renew at the front desk first.");
  }
  const already = db.checkins.some((checkin) => checkin.memberId === member.id && karachiDateKey(checkin.at) === today);
  if (already) throw new HttpError(400, "Already checked in today.");
  await store.insertCheckin({
    id: randomUUID(),
    memberId: member.id,
    at: new Date().toISOString(),
    source,
  });
}

/** byMember: the member is buying in the app, so the gym's store switch applies. */
export async function createOrder(store, input, { byMember = false } = {}) {
  const quantity = Number(input.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    throw new HttpError(400, "Quantity must be between 1 and 20.");
  }
  const note = String(input.note || "").trim().slice(0, 200);
  const db = await store.snapshot();
  requireMember(db, input.memberId);
  const product = db.products.find((item) => item.id === input.productId);
  if (!product) throw new HttpError(404, "That item is not in the store.");
  if (byMember && !settingsOf(store.gym).storeOpen) throw new HttpError(400, "The store is closed right now. Ask at the front desk.");
  if (product.active === false) throw new HttpError(404, "That item is not in the store.");
  const left = unitsLeft(product, db.orders);
  if (product.stockStatus === "out" || left === 0) throw new HttpError(400, `${product.name} is out of stock.`);
  if (left !== null && quantity > left) throw new HttpError(400, `Only ${left} left in stock.`);
  await store.insertOrder({
    id: randomUUID(),
    memberId: input.memberId,
    productId: product.id,
    productName: product.name,
    quantity,
    note,
    status: "requested",
    amount: product.price * quantity,
    createdAt: new Date().toISOString(),
  });
}

export async function finishOrder(store, orderId) {
  const db = await store.snapshot();
  const order = db.orders.find((item) => item.id === orderId);
  if (!order) throw new HttpError(404, "Request not found");
  if (order.status !== "requested") throw new HttpError(400, "That request is already closed.");
  const product = db.products.find((item) => item.id === order.productId);
  if (product?.trackStock) {
    if (product.stock < order.quantity) throw new HttpError(400, "Not enough stock to mark this done.");
    await store.updateProduct(product.id, { stock: product.stock - order.quantity });
  }
  await store.updateOrder(order.id, { status: "done" });
}

export async function cancelOrder(store, orderId) {
  const db = await store.snapshot();
  const order = db.orders.find((item) => item.id === orderId);
  if (!order) throw new HttpError(404, "Request not found");
  if (order.status !== "requested") throw new HttpError(400, "That request is already closed.");
  await store.updateOrder(order.id, { status: "cancelled" });
}

export async function adjustStock(store, productId, delta) {
  const change = Number(delta);
  if (!Number.isInteger(change) || Math.abs(change) !== 1) throw new HttpError(400, "Stock can move by one at a time.");
  const db = await store.snapshot();
  const product = db.products.find((item) => item.id === productId);
  if (!product) throw new HttpError(404, "Product not found");
  if (!product.trackStock) throw new HttpError(400, "Services do not have stock.");
  await store.updateProduct(product.id, { stock: Math.max(0, product.stock + change) });
}

export async function grantMemberLogin(store, memberId, input, auth, ctx) {
  if (!auth?.enabled) throw new HttpError(400, "Sign-in is off in demo mode.");
  const email = String(input.email || "").trim().toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, "Enter a valid email.");
  const password = String(input.password ?? "");
  if (password.length < 8) throw new HttpError(400, "Set an app password of at least 8 characters.");
  const db = await store.snapshot();
  const member = requireMember(db, memberId);
  if (member.authUserId) throw new HttpError(400, "This member already has an app login.");
  if (db.members.some((item) => item.id !== member.id && item.email?.toLowerCase() === email)) {
    throw new HttpError(400, "That email is already registered.");
  }
  const login = await auth.createLogin(email, password, { mustBeNew: true });
  await store.updateMember(member.id, { email, authUserId: login.id });
  return { mail: await notifyMemberLogin(store, ctx?.vendorStore, { name: member.name, email, password }, ctx?.gymId) };
}

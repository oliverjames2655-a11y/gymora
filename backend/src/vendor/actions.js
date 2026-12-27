import { randomBytes, randomUUID } from "crypto";
import { addDays, karachiDateKey } from "../dates.js";
import { HttpError } from "../errors.js";
import { normalizePhone } from "../actions.js";
import { CYCLES, INVOICE_METHODS, ROLES, termPrice } from "./catalog.js";
import { brandingPatch, slugOf } from "./branding.js";
import { mailConfigured, sendGymUserWelcome } from "../mail.js";
import { connectMailbox } from "../mailbox.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const clean = (value) => String(value ?? "").trim().replace(/\s+/g, " ");

function need(actor, perm) {
  if (!ROLES[actor.role]?.perms.includes(perm)) {
    throw new HttpError(403, `Your role (${ROLES[actor.role]?.label ?? actor.role}) cannot do this.`);
  }
}

function findGym(vdb, id) {
  const gym = vdb.gyms.find((item) => item.id === id);
  if (!gym) throw new HttpError(404, "Gym not found");
  return gym;
}

function findPlan(vdb, id) {
  const plan = vdb.saasPlans.find((item) => item.id === id);
  if (!plan) throw new HttpError(400, "Pick a plan.");
  return plan;
}

async function log(store, actor, gymId, action, detail) {
  const createdAt = new Date().toISOString();
  await store.insert("vendorActivity", { id: randomUUID(), actorId: actor.id, actorName: actor.name, gymId, action, detail, createdAt });
  await store.update("vendorUsers", actor.id, { lastActiveAt: createdAt });
}

export async function startTerm(store, actor, gym, plan, cycle, startsOn, paid) {
  if (!CYCLES[cycle]) throw new HttpError(400, "Pick a billing cycle.");
  const price = termPrice(plan, cycle);
  const term = {
    id: randomUUID(),
    gymId: gym.id,
    plan: plan.id,
    cycle,
    price,
    startsOn,
    endsOn: addDays(startsOn, CYCLES[cycle].days - 1),
    status: "active",
    createdBy: actor.id,
    createdAt: new Date().toISOString(),
  };
  await store.insert("subscriptions", term);
  if (price > 0) {
    const vdb = await store.snapshot();
    const highest = vdb.vendorInvoices.reduce((max, invoice) => Math.max(max, Number(invoice.number.replace(/\D/g, "")) || 0), 1000);
    const today = karachiDateKey();
    await store.insert("vendorInvoices", {
      id: randomUUID(),
      number: `INV-${highest + 1}`,
      gymId: gym.id,
      subscriptionId: term.id,
      amount: price,
      status: paid?.method ? "paid" : "due",
      issuedOn: today,
      dueOn: addDays(today, 7),
      paidOn: paid?.method ? today : null,
      method: paid?.method ?? null,
    });
  }
  return term;
}

function liveTerms(vdb, gymId, today) {
  return vdb.subscriptions.filter((term) => term.gymId === gymId && term.status === "active" && term.endsOn >= today);
}

/** Validates a new gym's details, plan and branding. Shared by vendor onboarding and the public signup. */
export async function checkNewGym(store, input, auth) {
  const name = clean(input.name);
  if (name.length < 2) throw new HttpError(400, "Enter the gym name.");
  const city = clean(input.city);
  if (!city) throw new HttpError(400, "Enter the city.");
  const ownerName = clean(input.ownerName);
  if (ownerName.length < 2) throw new HttpError(400, "Enter the owner's name.");
  const phone = normalizePhone(input.phone);
  if (!phone) throw new HttpError(400, "Enter a mobile like 0300-1234567.");
  const email = clean(input.email).toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, "Enter the owner's email. Their super admin login is sent there.");
  if (auth?.enabled && (await auth.listGymStaff()).some((user) => user.email.toLowerCase() === email)) {
    throw new HttpError(400, "This email is already a user of another gym. Use a different email.");
  }
  const branches = Number(input.branches || 1);
  if (!Number.isInteger(branches) || branches < 1 || branches > 50) throw new HttpError(400, "Branches must be between 1 and 50.");
  const vdb = await store.snapshot();
  const plan = findPlan(vdb, input.plan);
  if (!plan.active) throw new HttpError(400, `${plan.name} is not on sale right now.`);
  if (plan.branchLimit != null && branches > plan.branchLimit) throw new HttpError(400, `${plan.name} allows up to ${plan.branchLimit} branch${plan.branchLimit === 1 ? "" : "es"}.`);
  if (vdb.gyms.some((gym) => gym.name.toLowerCase() === name.toLowerCase() && gym.city.toLowerCase() === city.toLowerCase())) {
    throw new HttpError(400, `${name} in ${city} is already a customer.`);
  }
  const branding = brandingPatch({ ...input, name }, vdb, null, { creating: true });
  const gym = {
    id: randomUUID(),
    name,
    city,
    ownerName,
    phone,
    email,
    branches,
    status: "trial",
    live: false,
    accountManagerId: null,
    createdAt: new Date().toISOString(),
    lastActiveAt: null,
    cancelReason: null,
    cancelledAt: null,
    suspendedAt: null,
    ...branding,
  };
  return { vdb, plan, gym };
}

export async function onboardGym(store, actor, input, auth) {
  need(actor, "gyms");
  const { vdb, plan, gym } = await checkNewGym(store, input, auth);
  const { name, ownerName, email } = gym;
  if (input.appPassword) gym.settings = { mailbox: await connectMailbox(email, input.appPassword) };
  const cycle = CYCLES[input.cycle] ? input.cycle : "trial";
  const manager = vdb.vendorUsers.find((user) => user.id === input.accountManagerId && user.status === "active");
  gym.status = cycle === "trial" ? "trial" : "active";
  gym.accountManagerId = manager?.id ?? actor.id;
  await store.insert("gyms", gym);
  await startTerm(store, actor, gym, plan, cycle, karachiDateKey(), paidFrom(input));
  await log(store, actor, gym.id, "gym.onboard", `Onboarded ${name} on ${plan.name} (${CYCLES[cycle].label.toLowerCase()})`);
  if (!auth?.enabled) return { notice: "Gym created. Demo mode has no sign-in, so no super admin login was made." };
  // The gym is saved already; a login or mail failure is reported, never rolled back.
  try {
    return await addGymUser(store, actor, gym.id, { name: ownerName, email, role: "owner" }, auth);
  } catch (error) {
    return { notice: `Gym created, but the super admin login failed: ${error.message} Add it again from the gym's Users panel.` };
  }
}

// "desk" was called Staff before trainers were added.
export const GYM_ROLES = { owner: "Owner", desk: "Manager", trainer: "Trainer" };

export function generatePassword() {
  return randomBytes(9).toString("base64url"); // 12 characters, 72 bits
}

export async function addGymUser(store, actor, gymId, input, auth) {
  need(actor, "gyms");
  if (!auth?.enabled) throw new HttpError(400, "Gym logins need Supabase sign-in. Set SUPABASE_URL in backend/.env.");
  const vdb = await store.snapshot();
  const gym = findGym(vdb, gymId);
  const name = clean(input.name);
  if (name.length < 2) throw new HttpError(400, "Enter the full name.");
  const email = clean(input.email).toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, "Enter a valid email.");
  if (!Object.hasOwn(GYM_ROLES, input.role)) throw new HttpError(400, "Pick a role.");
  if ((await auth.listGymStaff()).some((user) => user.email.toLowerCase() === email)) throw new HttpError(400, "This email is already a gym user.");
  const password = generatePassword();
  const login = await auth.createLogin(email, password);
  await auth.addGymStaff({ gymId: gym.id, name, email, role: input.role, authUserId: login.id });
  const roleLabel = GYM_ROLES[input.role];
  await log(store, actor, gym.id, "gym.user", `Added ${name} (${email}) as ${roleLabel}`);
  if (!mailConfigured()) {
    return { notice: `${name} added, but no email went out: set GYMORA_SMTP_USER and GYMORA_SMTP_PASS in backend/.env.` };
  }
  try {
    await sendGymUserWelcome({ gymName: gym.name, slug: slugOf(gym), name, email, roleLabel, password: login.existing ? null : password });
  } catch (error) {
    console.error(error);
    return { notice: `${name} added, but the login email failed: ${error.message}` };
  }
  return { notice: null, mailed: email };
}

function paidFrom(input) {
  if (!input.method) return null;
  if (!INVOICE_METHODS.includes(input.method)) throw new HttpError(400, "Pick a payment method.");
  return { method: input.method };
}

/** Validates the gym fields present in input. Shared by the vendor's edit form and the owner's settings. */
export function gymPatch(vdb, gym, input) {
  const patch = {};
  const changes = [];
  if (input.name !== undefined) {
    const name = clean(input.name);
    if (name.length < 2) throw new HttpError(400, "Enter the gym name.");
    if (name !== gym.name) (patch.name = name), changes.push(`name to ${name}`);
  }
  if (input.city !== undefined) {
    const city = clean(input.city);
    if (!city) throw new HttpError(400, "Enter the city.");
    if (city !== gym.city) (patch.city = city), changes.push(`city to ${city}`);
  }
  if (input.ownerName !== undefined) {
    const ownerName = clean(input.ownerName);
    if (ownerName.length < 2) throw new HttpError(400, "Enter the owner's name.");
    if (ownerName !== gym.ownerName) (patch.ownerName = ownerName), changes.push(`owner to ${ownerName}`);
  }
  if (input.phone !== undefined) {
    const phone = normalizePhone(input.phone);
    if (!phone) throw new HttpError(400, "Enter a mobile like 0300-1234567.");
    if (phone !== gym.phone) (patch.phone = phone), changes.push("phone");
  }
  if (input.email !== undefined) {
    const email = clean(input.email);
    if (!EMAIL.test(email)) throw new HttpError(400, "Enter a valid owner email.");
    if (email !== gym.email) (patch.email = email), changes.push("email");
  }
  if (input.branches !== undefined) {
    const branches = Number(input.branches);
    if (!Number.isInteger(branches) || branches < 1 || branches > 50) throw new HttpError(400, "Branches must be between 1 and 50.");
    if (branches !== gym.branches) (patch.branches = branches), changes.push(`branches to ${branches}`);
  }
  if (input.accountManagerId !== undefined) {
    const manager = vdb.vendorUsers.find((user) => user.id === input.accountManagerId && user.status === "active");
    if (!manager) throw new HttpError(400, "Pick an active team member.");
    if (manager.id !== gym.accountManagerId) (patch.accountManagerId = manager.id), changes.push(`account manager to ${manager.name}`);
  }
  const branding = brandingPatch(input, vdb, gym.id);
  for (const [key, value] of Object.entries(branding)) {
    if (value !== (gym[key] ?? null)) (patch[key] = value), changes.push(key === "slug" ? `address to /${value}` : key === "logo" ? "logo" : "theme");
  }
  return { patch, changes };
}

export async function updateGym(store, actor, gymId, input) {
  need(actor, "gyms");
  const vdb = await store.snapshot();
  const gym = findGym(vdb, gymId);
  const { patch, changes } = gymPatch(vdb, gym, input);
  if (input.appPassword) {
    const mailbox = await connectMailbox(input.email ?? gym.email, input.appPassword);
    patch.settings = { ...gym.settings, mailbox };
    changes.push(`member emails to go from ${mailbox.email}`);
  } else if (input.appPassword === null && gym.settings?.mailbox) {
    const { mailbox, ...rest } = gym.settings;
    patch.settings = rest;
    changes.push(`member emails to stop going from ${mailbox.email}`);
  }
  if (!changes.length) return;
  await store.update("gyms", gym.id, patch);
  await log(store, actor, gym.id, "gym.update", `Updated ${changes.join(", ")}`);
}

export async function changePlan(store, actor, gymId, input) {
  need(actor, "subs");
  const vdb = await store.snapshot();
  const gym = findGym(vdb, gymId);
  if (gym.status === "suspended") throw new HttpError(400, "Reactivate the license before changing the plan.");
  const plan = findPlan(vdb, input.plan);
  if (!plan.active) throw new HttpError(400, `${plan.name} is not on sale right now.`);
  const cycle = input.cycle;
  if (cycle !== "monthly" && cycle !== "annual") throw new HttpError(400, "Pick monthly or annual.");
  if (plan.branchLimit != null && gym.branches > plan.branchLimit) {
    throw new HttpError(400, `${gym.name} has ${gym.branches} branches; ${plan.name} allows ${plan.branchLimit}.`);
  }
  const today = karachiDateKey();
  const open = liveTerms(vdb, gym.id, today);
  const current = open.find((term) => term.startsOn <= today);
  if (current && current.plan === plan.id && current.cycle === cycle) throw new HttpError(400, `Already on ${plan.name} ${cycle}.`);

  for (const term of open) {
    if (term.startsOn >= today) {
      await store.update("subscriptions", term.id, { status: "void" });
      await voidDueFor(store, vdb, term.id);
    } else {
      await store.update("subscriptions", term.id, { status: "changed", endsOn: addDays(today, -1) });
    }
  }
  await startTerm(store, actor, gym, plan, cycle, today, paidFrom(input));
  const restarting = gym.status === "cancelled";
  await store.update("gyms", gym.id, { status: "active", cancelReason: null, cancelledAt: null, suspendedAt: null });
  const from = current ? `${vdb.saasPlans.find((p) => p.id === current.plan)?.name ?? current.plan} ${current.cycle}` : null;
  const detail = restarting
    ? `Restarted license on ${plan.name} ${cycle}`
    : current?.cycle === "trial"
      ? `Converted trial to ${plan.name} ${cycle}`
      : from
        ? `Changed plan from ${from} to ${plan.name} ${cycle}`
        : `Started ${plan.name} ${cycle}`;
  await log(store, actor, gym.id, "plan.change", detail);
}

async function voidDueFor(store, vdb, subscriptionId) {
  for (const invoice of vdb.vendorInvoices) {
    if (invoice.subscriptionId === subscriptionId && invoice.status === "due") await store.update("vendorInvoices", invoice.id, { status: "void" });
  }
}

export async function renew(store, actor, gymId, input) {
  need(actor, "subs");
  const vdb = await store.snapshot();
  const gym = findGym(vdb, gymId);
  if (gym.status !== "active") throw new HttpError(400, gym.status === "trial" ? "Convert the trial with Change plan." : "Only active gyms can be renewed.");
  const today = karachiDateKey();
  const open = liveTerms(vdb, gym.id, today);
  if (open.some((term) => term.startsOn > today)) throw new HttpError(400, "The next term is already booked.");
  const current = open.find((term) => term.startsOn <= today);
  const last = current ?? vdb.subscriptions.filter((term) => term.gymId === gym.id && term.status !== "void").sort((a, b) => b.endsOn.localeCompare(a.endsOn))[0];
  if (!last || last.cycle === "trial") throw new HttpError(400, "Pick a plan with Change plan first.");
  const plan = findPlan(vdb, last.plan);
  const cycle = input.cycle === "annual" || input.cycle === "monthly" ? input.cycle : last.cycle;
  const startsOn = current ? addDays(current.endsOn, 1) : today;
  const term = await startTerm(store, actor, gym, plan, cycle, startsOn, paidFrom(input));
  await log(store, actor, gym.id, "plan.renew", `Renewed ${plan.name} ${cycle} until ${term.endsOn}`);
}

export async function suspend(store, actor, gymId, input) {
  need(actor, "license");
  const vdb = await store.snapshot();
  const gym = findGym(vdb, gymId);
  if (gym.status === "suspended") throw new HttpError(400, "Already suspended.");
  if (gym.status === "cancelled") throw new HttpError(400, "This license is cancelled.");
  const reason = clean(input.reason).slice(0, 200);
  await store.update("gyms", gym.id, { status: "suspended", suspendedAt: new Date().toISOString() });
  await log(store, actor, gym.id, "license.suspend", `Suspended license${reason ? `: ${reason}` : ""}`);
}

export async function reactivate(store, actor, gymId) {
  need(actor, "license");
  const vdb = await store.snapshot();
  const gym = findGym(vdb, gymId);
  if (gym.status !== "suspended") throw new HttpError(400, "Only suspended licenses can be reactivated.");
  const today = karachiDateKey();
  const current = liveTerms(vdb, gym.id, today).find((term) => term.startsOn <= today);
  await store.update("gyms", gym.id, { status: current?.cycle === "trial" ? "trial" : "active", suspendedAt: null });
  await log(store, actor, gym.id, "license.reactivate", current ? "Reactivated license" : "Reactivated license (no active term — renew to bill)");
}

export async function cancel(store, actor, gymId, input) {
  need(actor, "license");
  const reason = clean(input.reason).slice(0, 200);
  if (reason.length < 3) throw new HttpError(400, "Write a short reason for cancelling.");
  const vdb = await store.snapshot();
  const gym = findGym(vdb, gymId);
  if (gym.status === "cancelled") throw new HttpError(400, "Already cancelled.");
  const today = karachiDateKey();
  for (const term of liveTerms(vdb, gym.id, today)) {
    if (term.startsOn > today || (term.startsOn === today && term.cycle !== "trial")) {
      await store.update("subscriptions", term.id, { status: "void" });
      await voidDueFor(store, vdb, term.id);
    } else {
      await store.update("subscriptions", term.id, { status: "cancelled", endsOn: today });
    }
  }
  await store.update("gyms", gym.id, { status: "cancelled", cancelReason: reason, cancelledAt: new Date().toISOString(), suspendedAt: null });
  await log(store, actor, gym.id, "license.cancel", `Cancelled license: ${reason}`);
}

export async function addNote(store, actor, gymId, input) {
  need(actor, "notes");
  const text = String(input.text ?? "").trim().slice(0, 500);
  if (text.length < 2) throw new HttpError(400, "Write the note first.");
  const vdb = await store.snapshot();
  findGym(vdb, gymId);
  await log(store, actor, gymId, "note", text);
}

export async function payInvoice(store, actor, invoiceId, input) {
  need(actor, "billing");
  if (!INVOICE_METHODS.includes(input.method)) throw new HttpError(400, "Pick a payment method.");
  const vdb = await store.snapshot();
  const invoice = vdb.vendorInvoices.find((item) => item.id === invoiceId);
  if (!invoice) throw new HttpError(404, "Invoice not found");
  if (invoice.status !== "due") throw new HttpError(400, `This invoice is already ${invoice.status}.`);
  await store.update("vendorInvoices", invoice.id, { status: "paid", paidOn: karachiDateKey(), method: input.method });
  await log(store, actor, invoice.gymId, "invoice.paid", `Recorded ${invoice.number} as paid (Rs ${invoice.amount.toLocaleString("en-PK")}, ${input.method})`);
}

export async function voidInvoice(store, actor, invoiceId) {
  need(actor, "billing");
  const vdb = await store.snapshot();
  const invoice = vdb.vendorInvoices.find((item) => item.id === invoiceId);
  if (!invoice) throw new HttpError(404, "Invoice not found");
  if (invoice.status !== "due") throw new HttpError(400, "Only unpaid invoices can be voided.");
  await store.update("vendorInvoices", invoice.id, { status: "void" });
  await log(store, actor, invoice.gymId, "invoice.void", `Voided ${invoice.number}`);
}

export async function updatePlan(store, actor, planId, input) {
  need(actor, "plans");
  const vdb = await store.snapshot();
  const plan = findPlan(vdb, planId);
  const patch = {};
  const money = (value, label) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n > 10_000_000) throw new HttpError(400, `${label} must be a whole number of rupees.`);
    return n;
  };
  if (input.monthlyPrice !== undefined) patch.monthlyPrice = money(input.monthlyPrice, "Monthly price");
  if (input.annualPrice !== undefined) patch.annualPrice = money(input.annualPrice, "Annual price");
  if (input.memberLimit !== undefined) {
    if (input.memberLimit === null || input.memberLimit === "") patch.memberLimit = null;
    else patch.memberLimit = money(input.memberLimit, "Member limit");
  }
  if (input.branchLimit !== undefined) {
    const n = Number(input.branchLimit);
    if (!Number.isInteger(n) || n < 1 || n > 100) throw new HttpError(400, "Branch limit must be between 1 and 100.");
    patch.branchLimit = n;
  }
  if (input.features !== undefined) {
    if (!Array.isArray(input.features)) throw new HttpError(400, "Features must be a list.");
    patch.features = input.features.map(clean).filter(Boolean).slice(0, 12);
  }
  if (input.active !== undefined) patch.active = Boolean(input.active);
  if (!Object.keys(patch).length) return;
  await store.update("saasPlans", plan.id, patch);
  const bits = [];
  if (patch.monthlyPrice !== undefined && patch.monthlyPrice !== plan.monthlyPrice) bits.push(`monthly Rs ${plan.monthlyPrice.toLocaleString("en-PK")} → Rs ${patch.monthlyPrice.toLocaleString("en-PK")}`);
  if (patch.annualPrice !== undefined && patch.annualPrice !== plan.annualPrice) bits.push(`annual Rs ${plan.annualPrice.toLocaleString("en-PK")} → Rs ${patch.annualPrice.toLocaleString("en-PK")}`);
  if (patch.active !== undefined && patch.active !== plan.active) bits.push(patch.active ? "back on sale" : "taken off sale");
  await log(store, actor, null, "plan.edit", `Edited ${plan.name}${bits.length ? `: ${bits.join(", ")}` : ""}`);
}

function activeOwners(vdb) {
  const signedInMode = vdb.vendorUsers.some((user) => user.authUserId);
  return vdb.vendorUsers.filter((user) => user.role === "owner" && user.status === "active" && (!signedInMode || user.authUserId));
}

export async function addUser(store, actor, input, auth) {
  need(actor, "users");
  const name = clean(input.name);
  if (name.length < 2) throw new HttpError(400, "Enter the full name.");
  const email = clean(input.email).toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, "Enter a valid email.");
  if (!Object.hasOwn(ROLES, input.role)) throw new HttpError(400, "Pick a role.");
  if (input.role === "owner" && actor.role !== "owner") throw new HttpError(403, "Only an owner can add another owner.");
  const vdb = await store.snapshot();
  if (vdb.vendorUsers.some((user) => user.email.toLowerCase() === email)) throw new HttpError(400, "That email is already on the team.");
  let login;
  if (auth?.enabled) {
    const password = String(input.password ?? "");
    if (password && password.length < 8) throw new HttpError(400, "Set an initial password of at least 8 characters.");
    login = await auth.createLogin(email, password);
  }
  const now = new Date().toISOString();
  await store.insert("vendorUsers", { id: randomUUID(), name, email, role: input.role, status: "active", createdAt: now, lastActiveAt: null, ...(login && { authUserId: login.id }) });
  await log(store, actor, null, "user.add", `Added ${name} as ${ROLES[input.role].label}${login?.existing ? " (existing login)" : ""}`);
}

export async function updateUser(store, actor, userId, input) {
  need(actor, "users");
  const vdb = await store.snapshot();
  const user = vdb.vendorUsers.find((item) => item.id === userId);
  if (!user) throw new HttpError(404, "Team member not found");
  const patch = {};
  const bits = [];
  if (input.name !== undefined) {
    const name = clean(input.name);
    if (name.length < 2) throw new HttpError(400, "Enter the full name.");
    if (name !== user.name) (patch.name = name), bits.push(`renamed to ${name}`);
  }
  if (input.role !== undefined && input.role !== user.role) {
    if (!Object.hasOwn(ROLES, input.role)) throw new HttpError(400, "Pick a role.");
    if ((input.role === "owner" || user.role === "owner") && actor.role !== "owner") throw new HttpError(403, "Only an owner can change owners.");
    patch.role = input.role;
    bits.push(`role ${ROLES[user.role].label} → ${ROLES[input.role].label}`);
  }
  if (input.status !== undefined && input.status !== user.status) {
    if (input.status !== "active" && input.status !== "disabled") throw new HttpError(400, "Status must be active or disabled.");
    if (user.id === actor.id && input.status === "disabled") throw new HttpError(400, "You cannot disable yourself.");
    if (user.role === "owner" && actor.role !== "owner") throw new HttpError(403, "Only an owner can change owners.");
    patch.status = input.status;
    bits.push(input.status === "disabled" ? "disabled access" : "restored access");
  }
  if (!bits.length) return;
  const losesOwner = activeOwners(vdb).includes(user) && ((patch.role && patch.role !== "owner") || patch.status === "disabled");
  if (losesOwner && activeOwners(vdb).length <= 1) throw new HttpError(400, "Keep at least one active owner.");
  await store.update("vendorUsers", user.id, patch);
  await log(store, actor, null, "user.update", `${user.name}: ${bits.join(", ")}`);
}

export async function removeUser(store, actor, userId) {
  need(actor, "users");
  const vdb = await store.snapshot();
  const user = vdb.vendorUsers.find((item) => item.id === userId);
  if (!user) throw new HttpError(404, "Team member not found");
  if (user.id === actor.id) throw new HttpError(400, "You cannot remove yourself.");
  if (user.role === "owner" && actor.role !== "owner") throw new HttpError(403, "Only an owner can remove an owner.");
  if (activeOwners(vdb).includes(user) && activeOwners(vdb).length <= 1) throw new HttpError(400, "Keep at least one active owner.");
  for (const gym of vdb.gyms) {
    if (gym.accountManagerId === user.id) await store.update("gyms", gym.id, { accountManagerId: null });
  }
  await store.remove("vendorUsers", user.id);
  await log(store, actor, null, "user.remove", `Removed ${user.name} from the team`);
}

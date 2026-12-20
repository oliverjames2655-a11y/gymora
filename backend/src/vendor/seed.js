import { randomUUID } from "crypto";
import { addDays, atKarachi, diffDays, karachiDateKey, lastMonths, monthEnd } from "../dates.js";
import { CYCLES, DEFAULT_PLANS, INVOICE_METHODS, termPrice } from "./catalog.js";
import { BRAND_DEFAULTS, slugify } from "./branding.js";

const USERS = [
  ["owner", "Huzaifa", "huzaifa@gympulse.pk", "owner"],
  ["sara", "Sara Ahmed", "sara@gympulse.pk", "admin"],
  ["bilal", "Bilal Khan", "bilal@gympulse.pk", "account_manager"],
  ["ayesha", "Ayesha Siddiqui", "ayesha@gympulse.pk", "account_manager"],
  ["usman", "Usman Ali", "usman@gympulse.pk", "support"],
  ["hina", "Hina Raza", "hina@gympulse.pk", "viewer"],
];

// segs: [plan, cycle, startedDaysAgo], newest last
const GYMS = [
  { name: "GymPulse DHA", city: "Lahore", owner: "Kamran Akhtar", branches: 1, joined: 270, segs: [["starter", "monthly", 270], ["growth", "monthly", 120]], members: 30, manager: "bilal", activeAgo: 0, live: true },
  { name: "Iron Republic", city: "Karachi", owner: "Faraz Siddiqui", branches: 3, joined: 425, segs: [["pro", "annual", 425]], members: 820, manager: "ayesha", activeAgo: 0 },
  { name: "Fit Nation Gulberg", city: "Lahore", owner: "Sana Mir", branches: 1, joined: 215, segs: [["growth", "monthly", 215]], members: 340, manager: "bilal", activeAgo: 0 },
  { name: "Muscle Factory", city: "Islamabad", owner: "Adeel Hashmi", branches: 2, joined: 335, segs: [["growth", "monthly", 335], ["pro", "monthly", 125]], members: 610, manager: "ayesha", activeAgo: 1 },
  { name: "Powerhouse Gym", city: "Rawalpindi", owner: "Naveed Iqbal", branches: 1, joined: 162, segs: [["starter", "monthly", 162]], members: 128, manager: "bilal", activeAgo: 2, latestDue: true },
  { name: "The Gym Clifton", city: "Karachi", owner: "Mehreen Khan", branches: 1, joined: 300, segs: [["growth", "annual", 300]], members: 410, manager: "ayesha", activeAgo: 0 },
  { name: "Body Zone", city: "Faisalabad", owner: "Tariq Mehmood", branches: 1, joined: 245, segs: [["starter", "monthly", 245]], members: 96, manager: "bilal", activeAgo: 18 },
  { name: "Flex Studio", city: "Multan", owner: "Hira Saleem", branches: 1, joined: 93, segs: [["starter", "monthly", 93]], members: 74, manager: "ayesha", activeAgo: 1, latestDue: true },
  { name: "Alpha Fitness", city: "Peshawar", owner: "Imran Afridi", branches: 1, joined: 185, segs: [["growth", "monthly", 185]], members: 265, manager: "bilal", activeAgo: 5 },
  { name: "Gold's Corner", city: "Gujranwala", owner: "Usman Ghani", branches: 1, joined: 58, segs: [["growth", "monthly", 58]], members: 190, manager: "ayesha", activeAgo: 0 },
  { name: "Core Strength", city: "Lahore", owner: "Zoya Farooq", branches: 1, joined: 6, segs: [["growth", "trial", 6]], members: 45, manager: "bilal", activeAgo: 0, status: "trial" },
  { name: "Spartan Gym", city: "Hyderabad", owner: "Waqas Raza", branches: 1, joined: 11, segs: [["starter", "trial", 11]], members: 22, manager: "ayesha", activeAgo: 3, status: "trial" },
  { name: "Titan Fitness", city: "Sialkot", owner: "Ali Haider", branches: 1, joined: 190, segs: [["starter", "monthly", 190]], members: 88, manager: "bilal", activeAgo: 12, status: "suspended", stopAgo: 40, suspendedAgo: 9, latestDue: true },
  { name: "Pulse Arena", city: "Quetta", owner: "Shahid Kakar", branches: 1, joined: 215, segs: [["starter", "monthly", 215]], members: 60, manager: "ayesha", activeAgo: 64, status: "cancelled", cancelAgo: 62, reason: "Moved to another software" },
  { name: "Elite Gym Bahria", city: "Rawalpindi", owner: "Fahad Butt", branches: 1, joined: 150, segs: [["growth", "monthly", 150]], members: 150, manager: "bilal", activeAgo: 33, status: "cancelled", cancelAgo: 31, reason: "Gym closed down" },
];

const FEE = { starter: 4500, growth: 6000, pro: 8000 };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round100 = (n) => Math.round(n / 100) * 100;
const day = (iso) => Number(iso.slice(8, 10));

export function buildVendorSeed() {
  const rng = mulberry32(777);
  const today = karachiDateKey();
  const now = Date.now();
  const months = lastMonths(today, 6);
  const plans = DEFAULT_PLANS.map((plan) => ({ ...plan, features: [...plan.features] }));
  const planById = Object.fromEntries(plans.map((plan) => [plan.id, plan]));

  const userIds = {};
  const userNames = {};
  const vendorUsers = USERS.map(([key, name, email, role], index) => {
    const id = randomUUID();
    userIds[key] = id;
    userNames[key] = name;
    return {
      id,
      name,
      email,
      role,
      status: "active",
      createdAt: atKarachi(addDays(today, -430 + index * 40), 10, 0),
      lastActiveAt: new Date(now - (index * 7 + 1) * 3600000).toISOString(),
    };
  });

  const gyms = [];
  const subscriptions = [];
  const invoices = [];
  const gymStats = [];
  const activity = [];
  const log = (actor, gymId, action, detail, createdAt) => {
    activity.push({ id: randomUUID(), actorId: userIds[actor], actorName: userNames[actor], gymId, action, detail, createdAt });
  };

  GYMS.forEach((spec, index) => {
    const id = randomUUID();
    const created = addDays(today, -spec.joined);
    const managerId = userIds[spec.manager];
    const cancelDate = spec.cancelAgo != null ? addDays(today, -spec.cancelAgo) : null;
    const slug = spec.name.toLowerCase().replace(/[^a-z]+/g, "");
    gyms.push({
      id,
      name: spec.name,
      city: spec.city,
      ownerName: spec.owner,
      phone: `0321-${String(4100000 + index * 7919).slice(-7)}`,
      email: `owner@${slug}.pk`,
      branches: spec.branches,
      status: spec.status ?? "active",
      live: Boolean(spec.live),
      accountManagerId: managerId,
      createdAt: atKarachi(created, 11, 15),
      lastActiveAt: spec.live ? null : new Date(now - spec.activeAgo * 86400000 - rng() * 5 * 3600000).toISOString(),
      cancelReason: spec.reason ?? null,
      cancelledAt: cancelDate ? atKarachi(cancelDate, 16, 20) : null,
      suspendedAt: spec.suspendedAgo != null ? atKarachi(addDays(today, -spec.suspendedAgo), 12, 0) : null,
      ...BRAND_DEFAULTS,
      slug: slugify(spec.name),
      logo: null,
    });

    const [firstPlan, firstCycle] = spec.segs[0];
    log(spec.manager, id, "gym.onboard", `Onboarded ${spec.name} on ${planById[firstPlan].name} (${CYCLES[firstCycle].label.toLowerCase()})`, atKarachi(created, 11, 15));

    const stop = spec.stopAgo ?? spec.cancelAgo ?? null;
    let start = created;
    let previous = null;
    const gymInvoices = [];
    const termPlans = [];
    for (;;) {
      const ago = diffDays(start, today);
      if (ago < 0 || (stop != null && ago < stop)) break;
      const [plan, cycle] = [...spec.segs].reverse().find((seg) => seg[2] >= ago);
      let endsOn = addDays(start, CYCLES[cycle].days - 1);
      let status = endsOn < today ? "ended" : "active";
      if (cancelDate && endsOn >= cancelDate) {
        endsOn = cancelDate;
        status = "cancelled";
      }
      const price = termPrice(planById[plan], cycle);
      const term = { id: randomUUID(), gymId: id, plan, cycle, price, startsOn: start, endsOn, status, createdBy: managerId, createdAt: atKarachi(start, 10, 5) };
      if (previous && previous !== plan) {
        log(spec.manager, id, "plan.change", `Changed plan from ${planById[previous].name} to ${planById[plan].name}`, term.createdAt);
      }
      previous = plan;
      subscriptions.push(term);
      termPlans.push(term);
      if (price > 0) {
        const paidOn = addDays(start, Math.floor(rng() * 6));
        const invoice = {
          id: randomUUID(),
          number: "",
          gymId: id,
          subscriptionId: term.id,
          amount: price,
          status: "paid",
          issuedOn: start,
          dueOn: addDays(start, 7),
          paidOn: paidOn > today ? today : paidOn,
          method: INVOICE_METHODS[Math.floor(rng() * INVOICE_METHODS.length)],
        };
        invoices.push(invoice);
        gymInvoices.push(invoice);
      }
      if (cycle === "trial" || status === "cancelled") break;
      start = addDays(endsOn, 1);
    }

    if (spec.latestDue && gymInvoices.length) {
      const last = gymInvoices[gymInvoices.length - 1];
      last.status = "due";
      last.paidOn = null;
      last.method = null;
    }
    if (spec.status === "cancelled") {
      log(spec.manager, id, "license.cancel", `Cancelled license: ${spec.reason}`, atKarachi(cancelDate, 16, 20));
    }
    if (spec.status === "suspended") {
      log("owner", id, "license.suspend", "Suspended license: invoice unpaid for over a month", atKarachi(addDays(today, -spec.suspendedAgo), 12, 0));
    }

    if (spec.live) return;
    months.forEach((key, i) => {
      const ago = months.length - 1 - i;
      const first = `${key}-01`;
      const last = monthEnd(key);
      if (last < created || (cancelDate && first > cancelDate)) return;
      const daysIn = day(last);
      let fraction = 1;
      if (key === today.slice(0, 7)) fraction = day(today) / daysIn;
      if (cancelDate && cancelDate.slice(0, 7) === key) fraction = Math.min(fraction, day(cancelDate) / daysIn);
      if (created.slice(0, 7) === key) fraction = Math.min(fraction, (daysIn - day(created) + 1) / daysIn);
      const term = [...termPlans].reverse().find((t) => t.startsOn <= last) ?? termPlans[0];
      const plan = term?.plan ?? spec.segs[0][0];
      const members = Math.max(8, Math.round(spec.members * (1 - 0.045 * ago)));
      const activeMembers = Math.round(members * (spec.status === "cancelled" ? 0.7 : 0.82));
      const usage = spec.activeAgo > 14 ? 0.35 : 1;
      const membershipRevenue = round100(activeMembers * FEE[plan] * 0.85 * fraction * (0.92 + rng() * 0.16));
      gymStats.push({
        id: randomUUID(),
        gymId: id,
        month: key,
        members,
        activeMembers,
        checkins: Math.round(activeMembers * 12 * fraction * usage * (0.9 + rng() * 0.2)),
        membershipRevenue,
        storeRevenue: plan === "starter" ? 0 : round100(membershipRevenue * (plan === "pro" ? 0.2 : 0.12) * (0.8 + rng() * 0.4)),
      });
    });
  });

  invoices
    .sort((a, b) => a.issuedOn.localeCompare(b.issuedOn))
    .forEach((invoice, i) => {
      invoice.number = `INV-${1001 + i}`;
    });

  const byName = Object.fromEntries(gyms.map((gym) => [gym.name, gym.id]));
  log("bilal", byName["Powerhouse Gym"], "note", "Owner promised to clear the invoice by Friday via JazzCash.", new Date(now - 2 * 86400000).toISOString());
  log("usman", byName["Body Zone"], "note", "Front desk staff changed. Booked a training call for the new receptionist.", new Date(now - 4 * 86400000).toISOString());
  log("ayesha", byName["Iron Republic"], "note", "Asked about a 4th branch in DHA Phase 8. Follow up in January.", new Date(now - 6 * 86400000).toISOString());

  return { saasPlans: plans, vendorUsers, gyms, subscriptions, vendorInvoices: invoices, gymStats, vendorActivity: activity };
}

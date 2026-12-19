import { randomUUID } from "crypto";
import { PRODUCTS, PLANS } from "./catalog.js";
import { addDays, atKarachi, karachiDateKey } from "./dates.js";

const ROSTER = [
  ["Ahmed Raza", "male", "annual", 214, 1, false],
  ["Amna Yousaf", "female", "monthly", 14, 1, false],
  ["Areeba Zafar", "female", "monthly", 4, 1, false],
  ["Asad Chaudhry", "male", "quarterly", 55, 25, false],
  ["Ayesha Khan", "female", "monthly", 3, 1, false],
  ["Bilal Siddiqui", "male", "quarterly", 47, 0, true],
  ["Danish Iqbal", "male", "annual", 302, 1, false],
  ["Faisal Mehmood", "male", "quarterly", -5, 24, false],
  ["Fatima Noor", "female", "monthly", -12, 16, false],
  ["Hamza Qureshi", "male", "monthly", 18, 2, false],
  ["Hassan Jamil", "male", "monthly", 16, 0, true],
  ["Hira Baig", "female", "monthly", 25, 1, false],
  ["Iqra Aziz", "female", "quarterly", 84, 0, true],
  ["Junaid Akhtar", "male", "annual", 77, 0, true],
  ["Kashif Anwar", "male", "annual", 161, 0, true],
  ["Kiran Abbasi", "female", "monthly", 2, 7, false],
  ["Laiba Sheikh", "female", "monthly", -2, 2, false],
  ["Mahnoor Shah", "female", "monthly", 9, 0, true],
  ["Maryam Rehman", "female", "quarterly", 12, 1, false],
  ["Mehwish Hayat", "female", "monthly", -19, 28, false],
  ["Noor ul Ain", "female", "quarterly", 39, 16, false],
  ["Omar Farooq", "male", "monthly", 22, 0, true],
  ["Rabia Hassan", "female", "monthly", 5, 0, true],
  ["Saad Malik", "male", "quarterly", 66, 3, false],
  ["Sana Javed", "female", "monthly", 0, 0, true],
  ["Shahzaib Butt", "male", "monthly", 6, 0, true],
  ["Taha Ansari", "male", "monthly", 28, 2, false],
  ["Usman Tariq", "male", "monthly", -34, 36, false],
  ["Zainab Ali", "female", "monthly", 1, 1, false],
  ["Zeeshan Haider", "male", "monthly", -61, 70, false],
];

const PAY_METHODS = ["cash", "cash", "cash", "jazzcash", "easypaisa", "card"];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function phoneFor(index) {
  return `0300-${String(1000000 + index * 173).slice(-7)}`;
}

function emailFor(name) {
  return `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`;
}

function pickHour(rng) {
  const roll = rng();
  if (roll < 0.22) return 6 + Math.floor(rng() * 3);
  if (roll < 0.32) return 9 + Math.floor(rng() * 6);
  return 17 + Math.floor(rng() * 5);
}

function todaySlots(today) {
  const now = new Date();
  const keyNow = karachiDateKey(now);
  const minutesNow = keyNow === today
    ? Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).slice(0, 2)) * 60 +
      Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).slice(3))
    : 22 * 60;
  const preferred = [9 * 60 + 29, 10 * 60 + 12, 10 * 60 + 16, 11 * 60 + 24, 11 * 60 + 34, 11 * 60 + 36, 13 * 60 + 7, 13 * 60 + 47, 14 * 60 + 19, 16 * 60 + 5];
  const usable = preferred.filter((m) => m < minutesNow - 2);
  if (usable.length >= 6) return usable;
  return Array.from({ length: 10 }, (_, i) => Math.max(6 * 60, minutesNow - 15 - i * 28));
}

export function buildSeed() {
  const rng = mulberry32(20261215);
  const today = karachiDateKey();
  const slots = todaySlots(today);
  const sources = ["qr", "app", "desk"];
  const members = [];
  const payments = [];
  const checkins = [];

  ROSTER.forEach(([name, gender, plan, daysLeft, last, todayVisit], index) => {
    const planInfo = PLANS[plan];
    const endsOn = addDays(today, daysLeft);
    const startsOn = addDays(endsOn, -(planInfo.days - 1));
    const id = randomUUID();
    members.push({
      id,
      name,
      phone: phoneFor(index),
      email: emailFor(name),
      gender,
      joinedOn: startsOn,
      plan,
      startsOn,
      endsOn,
    });
    payments.push({
      id: randomUUID(),
      memberId: id,
      plan,
      amount: planInfo.price,
      method: PAY_METHODS[index % PAY_METHODS.length],
      periodStart: startsOn,
      periodEnd: endsOn,
      createdAt: atKarachi(startsOn, 10 + (index % 8), (index * 7) % 60),
    });

    const days = new Set([last]);
    if (todayVisit) days.add(0);
    const chance = daysLeft < -20 ? 0.16 : 0.4;
    for (let ago = last + 1; ago <= 100; ago += 1) {
      if (rng() < chance) days.add(ago);
    }

    let slotCursor = index;
    for (const ago of days) {
      const date = addDays(today, -ago);
      let hour;
      let minute;
      if (ago === 0) {
        const slot = slots[slotCursor % slots.length];
        hour = Math.floor(slot / 60);
        minute = slot % 60;
        slotCursor += 3;
      } else {
        hour = pickHour(rng);
        minute = Math.floor(rng() * 60);
      }
      checkins.push({
        id: randomUUID(),
        memberId: id,
        at: atKarachi(date, hour, minute),
        source: sources[Math.floor(rng() * sources.length)],
      });
    }
  });

  const byName = Object.fromEntries(members.map((member) => [member.name, member]));
  const products = PRODUCTS.map((product) => ({ ...product }));
  const priceOf = Object.fromEntries(products.map((product) => [product.id, product.price]));

  const orderSpecs = [
    ["Laiba Sheikh", "diet-muscle", 1, "requested", 2, 8, 32, "No beef. Office lunch at 1 pm"],
    ["Faisal Mehmood", "diet-starter", 1, "requested", 1, 8, 42, "No beef. Office lunch at 1 pm"],
    ["Maryam Rehman", "pt-1", 3, "requested", 1, 13, 9, "Focus on back pain / posture"],
    ["Saad Malik", "pt-8", 1, "requested", 0, 12, 9, "Evenings after 7 pm please"],
    ["Omar Farooq", "bar", 2, "requested", 0, 12, 34, "Chocolate please"],
    ["Ayesha Khan", "whey-2", 1, "done", 3, 4, 41, ""],
    ["Junaid Akhtar", "diet-fat", 1, "done", 5, 22, 41, "Vegetarian"],
    ["Noor ul Ain", "pt-8", 1, "done", 6, 22, 57, "Focus on back pain / posture"],
    ["Amna Yousaf", "diet-starter", 1, "done", 6, 15, 0, ""],
    ["Shahzaib Butt", "diet-starter", 1, "done", 13, 18, 6, ""],
    ["Rabia Hassan", "pt-12", 1, "done", 14, 15, 51, "Mornings, 7-8 am"],
    ["Hamza Qureshi", "pt-8", 1, "done", 22, 10, 15, "Focus on back pain / posture"],
    ["Sana Javed", "bar", 2, "done", 29, 3, 50, "Chocolate please"],
    ["Mahnoor Shah", "whey-5", 1, "done", 37, 14, 31, ""],
    ["Bilal Siddiqui", "whey-2", 2, "done", 39, 19, 48, ""],
    ["Danish Iqbal", "whey-2", 2, "done", 44, 20, 38, ""],
    ["Zainab Ali", "diet-fat", 1, "done", 41, 16, 13, "No beef. Office lunch at 1 pm"],
    ["Zainab Ali", "pt-12", 1, "done", 42, 2, 6, "Evenings after 7 pm please"],
    ["Iqra Aziz", "pt-1", 2, "cancelled", 22, 19, 47, "Evenings after 7 pm please"],
    ["Hamza Qureshi", "whey-2", 3, "cancelled", 23, 18, 15, ""],
    ["Iqra Aziz", "diet-starter", 1, "cancelled", 31, 15, 59, "Vegetarian"],
  ];

  const orders = orderSpecs.map(([name, productId, quantity, status, ago, hour, minute, note]) => ({
    id: randomUUID(),
    memberId: byName[name].id,
    productId,
    quantity,
    note,
    status,
    amount: priceOf[productId] * quantity,
    createdAt: atKarachi(addDays(today, -ago), hour, minute),
  }));

  return { members, payments, checkins, products, orders };
}

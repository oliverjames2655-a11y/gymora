import { PLANS, METHOD_LABELS } from "./catalog.js";
import { gymDetails, plansFor, settingsOf } from "./gym-settings.js";
import { availability, unitsLeft } from "./products.js";
import { addDays, diffDays, karachiDateKey, karachiHour, monthKey, monthLabel, weekMonday } from "./dates.js";

const COLORS = ["#3b82f6", "#f59e0b", "#22c55e", "#14b8a6", "#ec4899", "#8b5cf6", "#ef4444", "#0ea5e9", "#f97316", "#84cc16"];

function colorFor(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

function initials(name) {
  const parts = name.split(/\s+/).filter(Boolean);
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

function countWeek(dates, monday) {
  let count = 0;
  for (let i = 0; i < 7; i += 1) if (dates.has(addDays(monday, i))) count += 1;
  return count;
}

export function buildState(db, mode, gym, isOwner = false, seesEntrance = isOwner) {
  const today = karachiDateKey();
  const month = monthKey(today);
  const stamped = db.checkins.map((checkin) => ({
    ...checkin,
    day: karachiDateKey(checkin.at),
    hour: karachiHour(checkin.at),
  }));
  const checkinsByMember = new Map();
  const countByDay = new Map();
  const countByHour = new Map();
  const since = addDays(today, -29);
  for (const checkin of stamped) {
    const list = checkinsByMember.get(checkin.memberId) ?? [];
    list.push(checkin);
    checkinsByMember.set(checkin.memberId, list);
    countByDay.set(checkin.day, (countByDay.get(checkin.day) ?? 0) + 1);
    if (checkin.day >= since && checkin.hour >= 5 && checkin.hour <= 23) {
      countByHour.set(checkin.hour, (countByHour.get(checkin.hour) ?? 0) + 1);
    }
  }

  const thisMonday = weekMonday(today);
  const doneByMember = new Map();
  for (const workout of db.workouts) {
    if (workout.date >= thisMonday) doneByMember.set(workout.memberId, { ...doneByMember.get(workout.memberId), [workout.date]: workout.done });
  }

  const members = db.members.map((member) => {
    const visits = (checkinsByMember.get(member.id) ?? []).slice().sort((a, b) => b.at.localeCompare(a.at));
    const visitDates = [...new Set(visits.map((visit) => visit.day))].sort();
    const dateSet = new Set(visitDates);
    const lastVisitAt = visits[0]?.at ?? null;
    const daysAbsent = visits[0] ? diffDays(visits[0].day, today) : null;
    const daysLeft = diffDays(today, member.endsOn);
    const status = daysLeft < 0 ? "expired" : daysLeft <= 6 ? "expiring" : "active";
    let streakWeeks = 0;
    let cursor = addDays(thisMonday, -7);
    while (countWeek(dateSet, cursor) >= 4 && streakWeeks < 52) {
      streakWeeks += 1;
      cursor = addDays(cursor, -7);
    }
    const streakThisWeek = countWeek(dateSet, thisMonday);
    if (streakThisWeek >= 4) streakWeeks += 1;

    return {
      id: member.id,
      name: member.name,
      firstName: member.name.split(" ")[0],
      initials: initials(member.name),
      color: colorFor(member.name),
      phone: member.phone,
      email: member.email,
      loginLinked: Boolean(member.authUserId),
      gender: member.gender,
      joinedOn: member.joinedOn,
      plan: member.plan,
      planLabel: PLANS[member.plan]?.label ?? member.plan,
      startsOn: member.startsOn,
      endsOn: member.endsOn,
      status,
      daysLeft,
      lastVisitAt,
      daysAbsent,
      checkedInToday: dateSet.has(today),
      atRisk: daysLeft >= 0 && (daysAbsent === null || daysAbsent >= 10),
      visitsThisMonth: visitDates.filter((date) => monthKey(date) === month).length,
      visits30: visitDates.filter((date) => diffDays(date, today) <= 30 && diffDays(date, today) >= 0).length,
      visits90: visitDates.filter((date) => diffDays(date, today) <= 90 && diffDays(date, today) >= 0).length,
      streakWeeks,
      streakThisWeek,
      visitDates,
      recentVisits: visits.slice(0, 40).map((visit) => ({ at: visit.at, source: visit.source })),
      routineId: member.routineId ?? null,
      routineAssignedOn: member.routineAssignedOn ?? null,
      trainerId: member.trainerId ?? null,
      weekDone: doneByMember.get(member.id) ?? {},
    };
  }).sort((a, b) => a.name.localeCompare(b.name));

  const memberById = new Map(members.map((member) => [member.id, member]));
  const productById = new Map(db.products.map((product) => [product.id, product]));

  const payments = db.payments.map((payment) => {
    const member = memberById.get(payment.memberId);
    return {
      id: payment.id,
      memberId: payment.memberId,
      memberName: member?.name ?? "Member",
      memberInitials: member?.initials ?? "?",
      memberColor: member?.color ?? "#64748b",
      plan: payment.plan,
      planLabel: PLANS[payment.plan]?.label ?? payment.plan,
      amount: payment.amount,
      method: payment.method,
      methodLabel: METHOD_LABELS[payment.method] ?? payment.method,
      periodStart: payment.periodStart,
      periodEnd: payment.periodEnd,
      createdAt: payment.createdAt,
    };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const orders = db.orders.map((order) => {
    const member = memberById.get(order.memberId);
    const product = productById.get(order.productId);
    return {
      id: order.id,
      memberId: order.memberId,
      memberName: member?.name ?? "Member",
      memberInitials: member?.initials ?? "?",
      memberColor: member?.color ?? "#64748b",
      productId: order.productId,
      productName: order.productName ?? product?.name ?? "Item",
      emoji: product?.emoji ?? "🛒",
      category: product?.category ?? "protein",
      quantity: order.quantity,
      note: order.note ?? "",
      status: order.status,
      amount: order.amount,
      createdAt: order.createdAt,
    };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const products = db.products.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((product) => {
    const left = unitsLeft(product, db.orders);
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      description: product.description,
      price: product.price,
      unit: product.unit,
      emoji: product.emoji,
      trackStock: product.trackStock,
      stock: product.stock,
      left,
      availability: availability(product, left, settingsOf(gym).lowStockAt),
      stockStatus: product.stockStatus ?? "auto",
      active: product.active ?? true,
      imageVersion: product.imageVersion ?? null,
    };
  });

  const checkins14 = [];
  for (let ago = 13; ago >= 0; ago -= 1) {
    const date = addDays(today, -ago);
    checkins14.push({ date, count: countByDay.get(date) ?? 0 });
  }

  const hours = [];
  for (let hour = 5; hour <= 23; hour += 1) {
    hours.push({ hour, count: countByHour.get(hour) ?? 0 });
  }

  const thisHour = karachiHour(new Date());
  const peak = Math.max(...hours.map((hour) => hour.count), 1);
  const current = hours.find((hour) => hour.hour === thisHour)?.count ?? 0;

  const memberships = payments.filter((payment) => monthKey(karachiDateKey(payment.createdAt)) === month).reduce((sum, payment) => sum + payment.amount, 0);
  const addons = orders.filter((order) => order.status === "done" && monthKey(karachiDateKey(order.createdAt)) === month).reduce((sum, order) => sum + order.amount, 0);

  const todayCheckins = stamped
    .filter((checkin) => checkin.day === today)
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((checkin) => ({ memberId: checkin.memberId, at: checkin.at, source: checkin.source }));

  return {
    mode,
    generatedAt: new Date().toISOString(),
    today,
    monthLabel: monthLabel(),
    gymQuiet: current < peak * 0.35,
    gym: gymDetails(gym, isOwner, seesEntrance),
    plans: Object.values(plansFor(gym)),
    methods: [
      { id: "cash", label: "Cash" },
      { id: "card", label: "Card" },
      { id: "jazzcash", label: "JazzCash" },
      { id: "easypaisa", label: "Easypaisa" },
    ],
    members,
    products,
    orders,
    payments,
    checkins14,
    hours,
    todayCheckins,
    routines: db.routines
      .map(({ id, name, level, note, days, updatedAt }) => ({ id, name, level, note, days, updatedAt }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    revenue: { memberships, addons, total: memberships + addons },
  };
}

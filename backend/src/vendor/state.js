import { addDays, diffDays, karachiDateKey, lastMonths, monthEnd } from "../dates.js";
import { CYCLES, ROLES, monthlyValue } from "./catalog.js";
import { publicBrand, slugOf } from "./branding.js";

const COUNTED = new Set(["active", "ended", "changed", "cancelled"]);
const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0);
const rs = (n) => `Rs ${n.toLocaleString("en-PK")}`;
const monthOf = (iso) => (iso.length === 10 ? iso : karachiDateKey(iso)).slice(0, 7);

function liveGymStats(gymDb, months, today) {
  const checkins = new Map();
  const memberships = new Map();
  const store = new Map();
  for (const checkin of gymDb.checkins) {
    const key = monthOf(checkin.at);
    checkins.set(key, (checkins.get(key) ?? 0) + 1);
  }
  for (const payment of gymDb.payments) {
    const key = monthOf(payment.createdAt);
    memberships.set(key, (memberships.get(key) ?? 0) + payment.amount);
  }
  for (const order of gymDb.orders) {
    if (order.status !== "done") continue;
    const key = monthOf(order.createdAt);
    store.set(key, (store.get(key) ?? 0) + order.amount);
  }
  return months.map((month) => {
    const last = month === today.slice(0, 7) ? today : monthEnd(month);
    const joined = gymDb.members.filter((member) => member.joinedOn <= last);
    return {
      month,
      members: joined.length,
      activeMembers: joined.filter((member) => member.endsOn >= last).length,
      checkins: checkins.get(month) ?? 0,
      membershipRevenue: memberships.get(month) ?? 0,
      storeRevenue: store.get(month) ?? 0,
    };
  });
}

function latestCheckin(gymDb) {
  let latest = null;
  for (const checkin of gymDb.checkins) if (!latest || checkin.at > latest) latest = checkin.at;
  return latest;
}

/** The license of one gym (by id), or of the live gym when no id is given. */
export function licenseFor(vdb, gymId) {
  const gym = vdb.gyms.find((item) => (gymId ? item.id === gymId : item.live));
  if (!gym) return null;
  return { gymId: gym.id, gymName: gym.name, slug: slugOf(gym), status: gym.status, blocked: gym.status === "suspended" || gym.status === "cancelled" };
}

export function buildVendorState(vdb, gymDb, actor, mode) {
  const today = karachiDateKey();
  const currentMonth = today.slice(0, 7);
  const months = lastMonths(today, 6);
  const plans = vdb.saasPlans.slice().sort((a, b) => a.sortOrder - b.sortOrder);
  const planById = new Map(plans.map((plan) => [plan.id, plan]));
  const userById = new Map(vdb.vendorUsers.map((user) => [user.id, user]));
  const gymNameById = new Map(vdb.gyms.map((gym) => [gym.id, gym.name]));

  const statsByGym = new Map();
  for (const row of vdb.gymStats) {
    const list = statsByGym.get(row.gymId) ?? [];
    list.push(row);
    statsByGym.set(row.gymId, list);
  }

  const invoices = vdb.vendorInvoices.map((invoice) => {
    const term = vdb.subscriptions.find((item) => item.id === invoice.subscriptionId);
    const overdue = invoice.status === "due" && invoice.dueOn < today;
    return {
      ...invoice,
      gymName: gymNameById.get(invoice.gymId) ?? "Removed gym",
      plan: term?.plan ?? null,
      planName: planById.get(term?.plan)?.name ?? "—",
      cycle: term?.cycle ?? null,
      state: overdue ? "overdue" : invoice.status,
      daysOverdue: overdue ? diffDays(invoice.dueOn, today) : 0,
    };
  }).sort((a, b) => b.issuedOn.localeCompare(a.issuedOn) || b.number.localeCompare(a.number));

  const subscriptions = vdb.subscriptions.map((term) => {
    let state = term.status;
    if (term.status === "active") state = term.startsOn > today ? "upcoming" : term.endsOn < today ? "ended" : "current";
    return {
      ...term,
      gymName: gymNameById.get(term.gymId) ?? "Removed gym",
      planName: planById.get(term.plan)?.name ?? term.plan,
      cycleLabel: CYCLES[term.cycle]?.label ?? term.cycle,
      createdByName: userById.get(term.createdBy)?.name ?? (term.createdBy ? "Removed user" : "Website signup or removed user"),
      state,
      monthlyValue: monthlyValue(term),
    };
  }).sort((a, b) => b.startsOn.localeCompare(a.startsOn) || b.createdAt.localeCompare(a.createdAt));

  // Rows without a gym id are the live gym's (from before per-gym data).
  const liveId = vdb.gyms.find((gym) => gym.live)?.id;
  const sliceOf = (gymId) => {
    const own = (row) => (row.gymId ?? liveId) === gymId;
    return { members: gymDb.members.filter(own), payments: gymDb.payments.filter(own), checkins: gymDb.checkins.filter(own), orders: gymDb.orders.filter(own) };
  };

  const gyms = vdb.gyms.map((gym) => {
    const terms = subscriptions.filter((term) => term.gymId === gym.id);
    const current = terms.find((term) => term.state === "current") ?? null;
    const upcoming = terms.find((term) => term.state === "upcoming") ?? null;
    const latest = current ?? terms.find((term) => term.status !== "void") ?? null;
    const plan = planById.get(latest?.plan) ?? null;
    const appData = sliceOf(gym.id);
    // Gyms using the app report their real data; demo gyms without app data keep their seeded stats.
    const real = gym.live || appData.members.length > 0 || appData.checkins.length > 0;
    const stats = real
      ? liveGymStats(appData, months, today)
      : months.map((month) => statsByGym.get(gym.id)?.find((row) => row.month === month) ?? { month, members: 0, activeMembers: 0, checkins: 0, membershipRevenue: 0, storeRevenue: 0 });
    const now = stats[stats.length - 1];
    const lastActiveAt = real ? latestCheckin(appData) ?? gym.lastActiveAt : gym.lastActiveAt;
    const daysSinceActive = lastActiveAt ? diffDays(karachiDateKey(lastActiveAt), today) : null;
    const ageDays = diffDays(karachiDateKey(gym.createdAt), today);
    const settingUp = daysSinceActive == null && ageDays <= 7;
    const usage = settingUp ? "quiet" : daysSinceActive == null ? "inactive" : daysSinceActive <= 3 ? "active" : daysSinceActive <= 14 ? "quiet" : "inactive";
    const own = invoices.filter((invoice) => invoice.gymId === gym.id);
    const outstanding = sum(own.filter((invoice) => invoice.status === "due"), (invoice) => invoice.amount);
    const overdue = sum(own.filter((invoice) => invoice.state === "overdue"), (invoice) => invoice.amount);
    const open = gym.status === "active" || gym.status === "trial";
    const lapsed = open && !current;
    const daysLeft = current ? diffDays(today, current.endsOn) : null;
    const memberLimit = plan?.memberLimit ?? null;
    const overLimit = memberLimit != null && now.members > memberLimit;

    let health = "healthy";
    let reasons = [];
    if (gym.status === "cancelled") {
      health = "churned";
      reasons = [gym.cancelReason || "Cancelled"];
    } else {
      const risk = [];
      if (gym.status === "suspended") risk.push("License suspended");
      if (overdue > 0) risk.push(`${rs(overdue)} overdue`);
      if (lapsed) risk.push("No active term");
      if (usage === "inactive") risk.push(daysSinceActive == null ? "Never used the app" : `No activity for ${daysSinceActive} days`);
      const watch = [];
      if (settingUp) watch.push("New: not set up yet");
      else if (usage === "quiet") watch.push(`Quiet for ${daysSinceActive} days`);
      if (current?.cycle === "trial") {
        if (daysLeft <= 5) watch.push(`Trial ends in ${daysLeft}d`);
      } else if (current && daysLeft <= 7 && !upcoming) watch.push(`Renews in ${daysLeft}d`);
      if (outstanding > overdue) watch.push(`${rs(outstanding - overdue)} due soon`);
      if (overLimit) watch.push("Over member limit");
      if (risk.length) {
        health = "risk";
        reasons = risk;
      } else if (watch.length) {
        health = "watch";
        reasons = watch;
      }
    }

    return {
      id: gym.id,
      name: gym.name,
      city: gym.city,
      ownerName: gym.ownerName,
      phone: gym.phone,
      email: gym.email,
      mailFrom: gym.settings?.mailbox?.email ?? null, // the app password itself never leaves the server
      branches: gym.branches,
      live: gym.live,
      brand: publicBrand(gym),
      status: gym.status,
      displayStatus: gym.status === "active" && overdue > 0 ? "past_due" : gym.status,
      createdAt: gym.createdAt,
      cancelReason: gym.cancelReason,
      cancelledAt: gym.cancelledAt,
      suspendedAt: gym.suspendedAt,
      accountManagerId: gym.accountManagerId,
      accountManagerName: userById.get(gym.accountManagerId)?.name ?? null,
      lastActiveAt,
      daysSinceActive,
      usage,
      plan: plan?.id ?? null,
      planName: plan?.name ?? "—",
      cycle: latest?.cycle ?? null,
      cycleLabel: latest ? CYCLES[latest.cycle]?.label : null,
      price: latest?.price ?? 0,
      mrr: gym.status === "active" && current ? monthlyValue(current) : 0,
      term: current ? { id: current.id, startsOn: current.startsOn, endsOn: current.endsOn, daysLeft } : null,
      upcoming: upcoming ? { startsOn: upcoming.startsOn, endsOn: upcoming.endsOn } : null,
      lapsed,
      memberLimit,
      overLimit,
      outstanding,
      overdue,
      health,
      reasons,
      stats,
      now,
      salesThisMonth: now.membershipRevenue + now.storeRevenue,
      lifetimePaid: sum(own.filter((invoice) => invoice.status === "paid"), (invoice) => invoice.amount),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));

  const series = months.map((month) => {
    const at = month === currentMonth ? today : monthEnd(month);
    const membership = sum(gyms, (gym) => gym.stats.find((row) => row.month === month)?.membershipRevenue ?? 0);
    const store = sum(gyms, (gym) => gym.stats.find((row) => row.month === month)?.storeRevenue ?? 0);
    return {
      month,
      mrr: sum(vdb.subscriptions.filter((term) => COUNTED.has(term.status) && term.startsOn <= at && term.endsOn >= at), monthlyValue),
      collected: sum(vdb.vendorInvoices.filter((invoice) => invoice.status === "paid" && invoice.paidOn?.slice(0, 7) === month), (invoice) => invoice.amount),
      billed: sum(vdb.vendorInvoices.filter((invoice) => invoice.status !== "void" && invoice.issuedOn.slice(0, 7) === month), (invoice) => invoice.amount),
      membership,
      store,
      gymSales: membership + store,
      checkins: sum(gyms, (gym) => gym.stats.find((row) => row.month === month)?.checkins ?? 0),
      newGyms: vdb.gyms.filter((gym) => monthOf(gym.createdAt) === month).length,
      churned: vdb.gyms.filter((gym) => gym.cancelledAt && monthOf(gym.cancelledAt) === month).length,
    };
  });

  const thisMonth = series[series.length - 1];
  const lastMonth = series[series.length - 2];
  const notCancelled = gyms.filter((gym) => gym.status !== "cancelled");
  const mrr = sum(gyms, (gym) => gym.mrr);

  const totals = {
    gyms: gyms.length,
    live: gyms.filter((gym) => gym.status === "active" || gym.status === "trial").length,
    active: gyms.filter((gym) => gym.status === "active").length,
    trial: gyms.filter((gym) => gym.status === "trial").length,
    suspended: gyms.filter((gym) => gym.status === "suspended").length,
    cancelled: gyms.filter((gym) => gym.status === "cancelled").length,
    pastDue: gyms.filter((gym) => gym.displayStatus === "past_due").length,
    usingActively: notCancelled.filter((gym) => gym.usage === "active").length,
    atRisk: gyms.filter((gym) => gym.health === "risk").length,
    mrr,
    arr: mrr * 12,
    mrrLastMonth: lastMonth?.mrr ?? 0,
    collectedThisMonth: thisMonth.collected,
    collectedLastMonth: lastMonth?.collected ?? 0,
    collectedAll: sum(vdb.vendorInvoices.filter((invoice) => invoice.status === "paid"), (invoice) => invoice.amount),
    outstanding: sum(invoices.filter((invoice) => invoice.status === "due"), (invoice) => invoice.amount),
    overdue: sum(invoices.filter((invoice) => invoice.state === "overdue"), (invoice) => invoice.amount),
    overdueCount: invoices.filter((invoice) => invoice.state === "overdue").length,
    gymMembershipThisMonth: thisMonth.membership,
    gymStoreThisMonth: thisMonth.store,
    gymSalesThisMonth: thisMonth.gymSales,
    gymSalesLastMonth: lastMonth?.gymSales ?? 0,
    members: sum(notCancelled, (gym) => gym.now.members),
    checkinsThisMonth: thisMonth.checkins,
  };

  const planRows = plans.map((plan) => {
    const on = notCancelled.filter((gym) => gym.plan === plan.id);
    return { ...plan, gymCount: on.length, gymNames: on.map((gym) => gym.name), mrr: sum(on, (gym) => gym.mrr) };
  });

  const users = vdb.vendorUsers
    .map(({ authUserId, ...user }) => ({
      ...user,
      loginLinked: Boolean(authUserId),
      roleLabel: ROLES[user.role]?.label ?? user.role,
      gymsManaged: vdb.gyms.filter((gym) => gym.accountManagerId === user.id && gym.status !== "cancelled").length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const activity = vdb.vendorActivity
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 300)
    .map((entry) => ({ ...entry, gymName: entry.gymId ? gymNameById.get(entry.gymId) ?? "Removed gym" : null }));

  return {
    mode,
    today,
    months,
    renewalWindow: addDays(today, 14),
    me: { ...users.find((user) => user.id === actor.id), perms: ROLES[actor.role]?.perms ?? [] },
    roles: ROLES,
    cycles: CYCLES,
    plans: planRows,
    users,
    gyms,
    subscriptions,
    invoices,
    activity,
    series,
    totals,
  };
}

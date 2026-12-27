import { HttpError } from "./errors.js";

export function staffOnly(access) {
  if (access.kind !== "staff") throw new HttpError(403, "Only gym staff can do this.");
}

export function ownerOnly(access) {
  if (access.kind !== "staff" || access.role !== "owner") throw new HttpError(403, "Only the gym owner can do this.");
}

/** Staff whose role has at least one of these screens switched on. */
export function screenOnly(access, ...screens) {
  staffOnly(access);
  if (!screens.some((screen) => access.screens.includes(screen))) throw new HttpError(403, "The gym owner has not switched this screen on for your role.");
}

/** Until the member checks in at the entrance today, the API gives them nothing but the scan. */
export function portalOpen(access) {
  if (access.locked) throw new HttpError(403, "Scan the entrance QR at the gym first.");
}

/** Adding members, renewing and app logins involve money and accounts, so a trainer never does them. */
export function notTrainer(access) {
  if (access.role === "trainer") throw new HttpError(403, "Trainers cannot do this. Ask the front desk.");
}

/** A member reaches only themselves, a trainer only the members the owner gave them. */
export function canReach(access, memberId) {
  if (access.kind === "member" && access.memberId !== memberId) throw new HttpError(403, "You can only do this for your own account.");
  if (access.role === "trainer" && !access.memberIds.has(memberId)) throw new HttpError(403, "This member is not assigned to you.");
}

/** Routines are shared, so a trainer may not change one that other people's members are on. */
export function canChangeRoutine(access, db, routineId) {
  if (access.role === "trainer" && db.members.some((member) => member.routineId === routineId && !access.memberIds.has(member.id))) {
    throw new HttpError(403, "Members you do not train are on this routine. Duplicate it and change your copy.");
  }
}

/** The gym's rows, without the members a trainer does not train. */
export function visibleRows(db, access) {
  if (access.role !== "trainer") return db;
  const mine = (row) => access.memberIds.has(row.memberId);
  return {
    ...db,
    members: db.members.filter((member) => access.memberIds.has(member.id)),
    payments: db.payments.filter(mine),
    checkins: db.checkins.filter(mine),
    workouts: db.workouts.filter(mine),
  };
}

/** What one viewer may see of the gym's state: staff get the data of their screens, a member their own rows and the items on sale. */
export function scoped(state, access) {
  const viewer = { kind: access.kind, role: access.role ?? null, staffId: access.staffId ?? null, memberId: access.memberId ?? null, demo: Boolean(access.demo), locked: Boolean(access.locked), screens: access.screens ?? [] };
  if (access.kind !== "member") {
    const on = (...screens) => screens.some((screen) => access.screens.includes(screen));
    const reach = (row) => access.role !== "trainer" || access.memberIds.has(row.memberId);
    return {
      ...state,
      viewer,
      members: on("dashboard", "members", "routines") ? state.members : [],
      routines: on("members", "routines") ? state.routines : [],
      products: on("store") ? state.products : [],
      orders: on("store") ? state.orders.filter(reach) : [],
      payments: on("payments") ? state.payments : [],
      todayCheckins: on("dashboard") ? state.todayCheckins : [],
      checkins14: on("dashboard") ? state.checkins14 : [],
      hours: on("dashboard") ? state.hours : [],
      revenue: on("payments") && access.role !== "trainer" ? state.revenue : { memberships: 0, addons: 0, total: 0 },
    };
  }
  if (access.locked) {
    const [me] = state.members.filter((member) => member.id === access.memberId);
    return {
      ...state,
      viewer: { ...viewer, firstName: me?.firstName },
      members: [],
      products: [],
      routines: [],
      orders: [],
      payments: [],
      todayCheckins: [],
      checkins14: [],
      hours: [],
      revenue: { memberships: 0, addons: 0, total: 0 },
    };
  }
  const mine = (row) => row.memberId === access.memberId;
  const members = state.members.filter((member) => member.id === access.memberId);
  return {
    ...state,
    viewer,
    members,
    products: state.products.filter((product) => product.active),
    routines: state.routines.filter((routine) => routine.id === members[0]?.routineId),
    orders: state.orders.filter(mine),
    payments: state.payments.filter(mine),
    todayCheckins: state.todayCheckins.filter(mine),
    checkins14: [],
    hours: [],
    revenue: { memberships: 0, addons: 0, total: 0 },
  };
}

import { HttpError } from "./errors.js";

export function staffOnly(access) {
  if (access.kind !== "staff") throw new HttpError(403, "Only gym staff can do this.");
}

export function ownerOnly(access) {
  if (access.kind !== "staff" || access.role !== "owner") throw new HttpError(403, "Only the gym owner can do this.");
}

export function selfOrStaff(access, memberId) {
  if (access.kind === "member" && access.memberId !== memberId) throw new HttpError(403, "You can only do this for your own account.");
}

/** What one viewer may see of the gym's state: a member gets their own rows and the items on sale. */
export function scoped(state, access) {
  const viewer = { kind: access.kind, role: access.role ?? null, staffId: access.staffId ?? null, memberId: access.memberId ?? null, demo: Boolean(access.demo) };
  if (access.kind !== "member") return { ...state, viewer };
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

import type { Brand } from "./theme";
import type { StaffRole } from "./types";
export type Perm = "gyms" | "subs" | "license" | "billing" | "plans" | "users" | "notes";
export type RoleId = "owner" | "admin" | "account_manager" | "support" | "viewer";
export type Cycle = "trial" | "monthly" | "annual";
export type GymStatus = "trial" | "active" | "suspended" | "cancelled";
export type DisplayStatus = GymStatus | "past_due";
export type Health = "healthy" | "watch" | "risk" | "churned";
export type Usage = "active" | "quiet" | "inactive";

export type MonthStats = {
  month: string;
  members: number;
  activeMembers: number;
  checkins: number;
  membershipRevenue: number;
  storeRevenue: number;
};

export type Gym = {
  id: string;
  name: string;
  city: string;
  ownerName: string;
  phone: string;
  email: string | null;
  /** The gym's own mailbox that sends its member emails; null = ours. */
  mailFrom: string | null;
  branches: number;
  live: boolean;
  brand: Brand;
  status: GymStatus;
  displayStatus: DisplayStatus;
  createdAt: string;
  cancelReason: string | null;
  cancelledAt: string | null;
  suspendedAt: string | null;
  accountManagerId: string | null;
  accountManagerName: string | null;
  lastActiveAt: string | null;
  daysSinceActive: number | null;
  usage: Usage;
  plan: string | null;
  planName: string;
  cycle: Cycle | null;
  cycleLabel: string | null;
  price: number;
  mrr: number;
  term: { id: string; startsOn: string; endsOn: string; daysLeft: number } | null;
  upcoming: { startsOn: string; endsOn: string } | null;
  lapsed: boolean;
  memberLimit: number | null;
  overLimit: boolean;
  outstanding: number;
  overdue: number;
  health: Health;
  reasons: string[];
  stats: MonthStats[];
  now: MonthStats;
  salesThisMonth: number;
  lifetimePaid: number;
};

export type SubState = "current" | "upcoming" | "ended" | "changed" | "cancelled" | "void";

export type Subscription = {
  id: string;
  gymId: string;
  gymName: string;
  plan: string;
  planName: string;
  cycle: Cycle;
  cycleLabel: string;
  price: number;
  startsOn: string;
  endsOn: string;
  status: string;
  state: SubState;
  createdBy: string | null;
  createdByName: string;
  createdAt: string;
  monthlyValue: number;
};

export type Invoice = {
  id: string;
  number: string;
  gymId: string;
  gymName: string;
  subscriptionId: string | null;
  amount: number;
  status: "due" | "paid" | "void";
  state: "due" | "paid" | "void" | "overdue";
  issuedOn: string;
  dueOn: string;
  paidOn: string | null;
  method: string | null;
  plan: string | null;
  planName: string;
  cycle: Cycle | null;
  daysOverdue: number;
};

export type Plan = {
  id: string;
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  memberLimit: number | null;
  branchLimit: number;
  features: string[];
  sortOrder: number;
  active: boolean;
  gymCount: number;
  gymNames: string[];
  mrr: number;
};

export type VendorUser = {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  roleLabel: string;
  status: "active" | "disabled";
  createdAt: string;
  lastActiveAt: string | null;
  gymsManaged: number;
  loginLinked: boolean;
};

export type GymUser = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  roleLabel: string;
  status: "active" | "disabled";
  gymId: string | null;
  loginLinked: boolean;
  createdAt: string;
};

export type Activity = {
  id: string;
  actorId: string | null;
  actorName: string;
  gymId: string | null;
  gymName: string | null;
  action: string;
  detail: string;
  createdAt: string;
};

export type SeriesPoint = {
  month: string;
  mrr: number;
  collected: number;
  billed: number;
  membership: number;
  store: number;
  gymSales: number;
  checkins: number;
  newGyms: number;
  churned: number;
};

export type Totals = {
  gyms: number;
  live: number;
  active: number;
  trial: number;
  suspended: number;
  cancelled: number;
  pastDue: number;
  usingActively: number;
  atRisk: number;
  mrr: number;
  arr: number;
  mrrLastMonth: number;
  collectedThisMonth: number;
  collectedLastMonth: number;
  collectedAll: number;
  outstanding: number;
  overdue: number;
  overdueCount: number;
  gymMembershipThisMonth: number;
  gymStoreThisMonth: number;
  gymSalesThisMonth: number;
  gymSalesLastMonth: number;
  members: number;
  checkinsThisMonth: number;
};

export type VendorState = {
  mode: "local" | "supabase";
  auth: boolean;
  today: string;
  months: string[];
  renewalWindow: string;
  me: VendorUser & { perms: Perm[] };
  roles: Record<RoleId, { label: string; perms: Perm[]; blurb: string }>;
  cycles: Record<Cycle, { label: string; days: number }>;
  plans: Plan[];
  users: VendorUser[];
  gymUsers: GymUser[];
  /** A warning from the last action, e.g. the login email could not be sent. */
  notice?: string | null;
  gyms: Gym[];
  subscriptions: Subscription[];
  invoices: Invoice[];
  activity: Activity[];
  series: SeriesPoint[];
  totals: Totals;
};

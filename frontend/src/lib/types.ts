import type { ScreenId } from "./screens";

export type PlanId = "monthly" | "quarterly" | "annual";
export type MethodId = "cash" | "card" | "jazzcash" | "easypaisa" | "demo";
export type MemberStatus = "active" | "expiring" | "expired";
export type OrderStatus = "requested" | "done" | "cancelled";
export type CheckinSource = "qr" | "app" | "desk";
export type Role = "owner" | "member";
export type MemberFilter = "all" | "active" | "expiring" | "expired";

export type Member = {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  color: string;
  phone: string;
  email: string | null;
  loginLinked: boolean;
  gender: "male" | "female";
  joinedOn: string;
  plan: PlanId;
  planLabel: string;
  startsOn: string;
  endsOn: string;
  status: MemberStatus;
  daysLeft: number;
  lastVisitAt: string | null;
  daysAbsent: number | null;
  checkedInToday: boolean;
  atRisk: boolean;
  visitsThisMonth: number;
  visits30: number;
  visits90: number;
  streakWeeks: number;
  streakThisWeek: number;
  visitDates: string[];
  recentVisits: { at: string; source: CheckinSource }[];
  routineId: string | null;
  routineAssignedOn: string | null;
  /** This week's ticked exercise ids, by date. */
  weekDone: Record<string, string[]>;
  /** The gym user who trains them. */
  trainerId: string | null;
};

export type MuscleId = "chest" | "shoulders" | "traps" | "back" | "lowerback" | "biceps" | "triceps" | "forearms" | "abs" | "obliques" | "glutes" | "quads" | "hamstrings" | "adductors" | "calves";

export type Level = "beginner" | "advanced" | "pro";

export type Exercise = { id: string; name: string; sets: number; reps: string; rest: number; note: string; /** Picked by the gym; when missing, worked out from the name. */ muscles?: MuscleId[] };

export type RoutineDay = { off: boolean; title: string; exercises: Exercise[] };

export type Routine = {
  id: string;
  name: string;
  level: Level;
  note: string;
  /** Seven days, Monday first. */
  days: RoutineDay[];
  updatedAt: string;
};

export type Product = {
  id: string;
  name: string;
  category: "pt" | "diet" | "protein" | "gear";
  description: string;
  price: number;
  unit: string;
  emoji: string;
  trackStock: boolean;
  stock: number | null;
  /** Stock minus open requests; null when the item has no stock count. */
  left: number | null;
  /** What members see, from the switches and the count. */
  availability: "in" | "low" | "out";
  stockStatus: "auto" | "low" | "out";
  active: boolean;
  imageVersion: string | null;
};

/** "desk" is shown as Manager. */
export type StaffRole = "owner" | "desk" | "trainer";

export type StaffUser = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  roleLabel: string;
  status: "active" | "disabled";
  loginLinked: boolean;
  createdAt: string;
};

export type GymDetails = {
  name: string;
  city: string;
  address: string;
  hours: string;
  deskPhone: string;
  lowStockAt: number;
  storeOpen: boolean;
  /** Both the entrance QR and the location are set, so members have to scan. */
  entranceReady: boolean;
  /** The owner's own contacts: only sent to people with the Settings screen. */
  ownerName?: string;
  phone?: string;
  email?: string | null;
  location?: { lat: number; lng: number; /** Metres it may be off; missing on older ones, 0 when typed. */ accuracy?: number; setAt: string } | null;
  entrance?: { locked: boolean; setAt: string } | null;
};

export type Order = {
  id: string;
  memberId: string;
  memberName: string;
  memberInitials: string;
  memberColor: string;
  productId: string;
  productName: string;
  emoji: string;
  category: Product["category"];
  quantity: number;
  note: string;
  status: OrderStatus;
  amount: number;
  createdAt: string;
};

export type Payment = {
  id: string;
  memberId: string;
  memberName: string;
  memberInitials: string;
  memberColor: string;
  plan: PlanId;
  planLabel: string;
  amount: number;
  method: MethodId;
  methodLabel: string;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
};

export type License = {
  gymName: string;
  status: "trial" | "active" | "suspended" | "cancelled";
  blocked: boolean;
};

export type Viewer = {
  kind: "staff" | "member";
  role: StaffRole | null;
  /** The gym screens this person may open; empty for members. */
  screens: ScreenId[];
  staffId: string | null;
  memberId: string | null;
  demo: boolean;
  /** A member who has not checked in today: the state holds none of their data yet. */
  locked: boolean;
  firstName?: string;
};

export type Session =
  | { auth: false }
  | {
      auth: true;
      email: string;
      vendor: { id: string; name: string; role: string } | null;
      staff: boolean;
      gymSlug?: string | null;
      member: { id: string; name: string } | null;
    };

export type AppState = {
  mode: "local" | "supabase";
  license: License | null;
  viewer: Viewer;
  generatedAt: string;
  today: string;
  monthLabel: string;
  gymQuiet: boolean;
  gym: GymDetails;
  /** The gym's logins: only sent to people with the Users screen. */
  users?: StaffUser[];
  /** The screens each role may open: only sent to people with the Permissions screen. */
  permissions?: Record<Exclude<StaffRole, "owner">, ScreenId[]>;
  plans: { id: PlanId; label: string; price: number; days: number }[];
  methods: { id: Exclude<MethodId, "demo">; label: string }[];
  members: Member[];
  routines: Routine[];
  products: Product[];
  orders: Order[];
  payments: Payment[];
  checkins14: { date: string; count: number }[];
  hours: { hour: number; count: number }[];
  todayCheckins: { memberId: string; at: string; source: CheckinSource }[];
  revenue: { memberships: number; addons: number; total: number };
  mail?: { sent: boolean; error?: string };
};

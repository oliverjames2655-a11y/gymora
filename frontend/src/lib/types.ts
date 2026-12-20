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
};

export type Product = {
  id: string;
  name: string;
  category: "pt" | "diet" | "protein";
  description: string;
  price: number;
  unit: string;
  emoji: string;
  trackStock: boolean;
  stock: number | null;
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
  memberId: string | null;
  demo: boolean;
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
  plans: { id: PlanId; label: string; price: number; days: number }[];
  methods: { id: Exclude<MethodId, "demo">; label: string }[];
  members: Member[];
  products: Product[];
  orders: Order[];
  payments: Payment[];
  checkins14: { date: string; count: number }[];
  hours: { hour: number; count: number }[];
  todayCheckins: { memberId: string; at: string; source: CheckinSource }[];
  revenue: { memberships: number; addons: number; total: number };
  mail?: { sent: boolean; error?: string };
};

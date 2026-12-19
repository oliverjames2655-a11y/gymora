export const DEFAULT_PLANS = [
  {
    id: "starter",
    name: "Starter",
    monthlyPrice: 4999,
    annualPrice: 49990,
    memberLimit: 150,
    branchLimit: 1,
    features: ["Members and check-ins", "Gate QR", "WhatsApp reminders"],
    sortOrder: 1,
    active: true,
  },
  {
    id: "growth",
    name: "Growth",
    monthlyPrice: 9999,
    annualPrice: 99990,
    memberLimit: 500,
    branchLimit: 1,
    features: ["Everything in Starter", "Store and stock", "Payment reports"],
    sortOrder: 2,
    active: true,
  },
  {
    id: "pro",
    name: "Pro",
    monthlyPrice: 19999,
    annualPrice: 199990,
    memberLimit: null,
    branchLimit: 5,
    features: ["Everything in Growth", "Multiple branches", "Priority support"],
    sortOrder: 3,
    active: true,
  },
];

export const CYCLES = {
  trial: { label: "Trial", days: 14 },
  monthly: { label: "Monthly", days: 30 },
  annual: { label: "Annual", days: 365 },
};

const ALL = ["gyms", "subs", "license", "billing", "plans", "users", "notes"];

export const ROLES = {
  owner: { label: "Owner", perms: ALL, blurb: "Full control, including other owners." },
  admin: { label: "Admin", perms: ALL, blurb: "Everything except changing owners." },
  account_manager: { label: "Account manager", perms: ["gyms", "subs", "billing", "notes"], blurb: "Onboards gyms, changes plans, collects payments." },
  support: { label: "Support", perms: ["notes"], blurb: "Reads everything and adds notes." },
  viewer: { label: "Viewer", perms: [], blurb: "Read-only." },
};

export const INVOICE_METHODS = ["Bank transfer", "JazzCash", "Easypaisa", "Card"];

export function termPrice(plan, cycle) {
  if (cycle === "monthly") return plan.monthlyPrice;
  if (cycle === "annual") return plan.annualPrice;
  return 0;
}

export function monthlyValue(term) {
  if (term.cycle === "annual") return Math.round(term.price / 12);
  if (term.cycle === "monthly") return term.price;
  return 0;
}

import { DEFAULT_COLORS, type BrandColors } from "./theme";

export type PublicPlan = {
  id: string;
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  memberLimit: number | null;
  branchLimit: number;
  features: string[];
};

export type Billing = "monthly" | "annual";

export type SignupResult = { slug: string; name: string; email: string; mailed: boolean; demo: boolean };

export const TRIAL_DAYS = 14; // keep in sync with backend CYCLES.trial

/** Ready-made colour sets a visitor can try on the landing page; signup starts from the same one. */
export const LOOKS: (BrandColors & { id: string; name: string })[] = [
  { id: "lime", name: "Lime", ...DEFAULT_COLORS },
  { id: "orange", name: "Orange", primaryColor: "#f97316", secondaryColor: "#eab308", surface: "stone" },
  { id: "red", name: "Red", primaryColor: "#ef4444", secondaryColor: "#f59e0b", surface: "neutral" },
  { id: "sky", name: "Sky", primaryColor: "#0ea5e9", secondaryColor: "#14b8a6", surface: "slate" },
  { id: "emerald", name: "Emerald", primaryColor: "#10b981", secondaryColor: "#84cc16", surface: "ocean" },
  { id: "pink", name: "Pink", primaryColor: "#ec4899", secondaryColor: "#8b5cf6", surface: "soho" },
];

/** Carries what the visitor already chose into the signup form. */
export function signupHref(choice: { plan?: string; billing?: Billing; name?: string; look?: string }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(choice)) if (value) query.set(key, value);
  return `/signup${query.size ? `?${query}` : ""}`;
}

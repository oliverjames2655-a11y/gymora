import { CreditCard, Dumbbell, LayoutGrid, QrCode, Settings, ShieldCheck, Store, UserCog, Users, type LucideIcon } from "lucide-react";

export type ScreenId = "dashboard" | "members" | "routines" | "store" | "payments" | "entrance" | "users" | "settings" | "permissions";

type Screen = { id: ScreenId; label: string; hint: string; Icon: LucideIcon };

/** In the bottom bar on a phone. Same ids as backend/src/permissions.js. */
export const MAIN_SCREENS: Screen[] = [
  { id: "dashboard", label: "Dashboard", hint: "Today's check-ins, who is at risk or expiring, and the entrance QR on screen", Icon: LayoutGrid },
  { id: "members", label: "Members", hint: "Member list, details, check-in and renewals", Icon: Users },
  { id: "routines", label: "Routines", hint: "Make exercise routines and assign them", Icon: Dumbbell },
  { id: "store", label: "Store", hint: "Products, stock, requests and purchase history", Icon: Store },
  { id: "payments", label: "Payments", hint: "Payment history and the gym's revenue", Icon: CreditCard },
];

/** In the sidebar on a computer; behind the gear button on a phone, where the bottom bar is full. */
export const ADMIN_SCREENS: Screen[] = [
  { id: "entrance", label: "Entrance QR", hint: "Scan, lock and change the QR code that members scan", Icon: QrCode },
  { id: "users", label: "Users", hint: "See who can sign in, and add or edit trainers", Icon: UserCog },
  { id: "settings", label: "Settings", hint: "Gym details, fees, look and store options", Icon: Settings },
  { id: "permissions", label: "Permissions", hint: "This page. They can only switch screens they have themselves", Icon: ShieldCheck },
];

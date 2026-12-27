"use client";

import { api } from "@/lib/api";
import { ADMIN_SCREENS, MAIN_SCREENS } from "@/lib/screens";
import { useState } from "react";
import { useGym } from "./GymProvider";
import { Card, Switch } from "./ui";

const ROLES = [
  ["desk", "Manager", "Managers see every member of the gym."],
  ["trainer", "Trainer", "Trainers only see the members you assign to them in Users. They cannot add members, renew plans or create app logins."],
] as const;

/** Which screens each role gets in its menu. The API refuses the switched-off ones too. */
export function PermissionsView() {
  const { data, pending, run, can } = useGym();
  const [role, setRole] = useState<"desk" | "trainer">("desk");
  if (!data?.permissions) return null;
  const allowed = data.permissions[role];
  const [, roleLabel, hint] = ROLES.find(([id]) => id === role)!;

  return (
    <div className="space-y-4 lg:max-w-2xl">
      <div>
        <h1 className="text-4xl font-black tracking-tight">Permissions</h1>
        <p className="text-white/50">Pick a role, then switch on the screens it can open</p>
      </div>
      <div className="flex gap-2" role="group" aria-label="Role">
        {ROLES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={role === id} onClick={() => setRole(id)} className={`rounded-2xl px-5 py-3 ${role === id ? "bg-brand text-on-brand" : "bg-surface-5 text-white/75"}`}>
            <span className="text-sm font-bold">{label}</span>
          </button>
        ))}
      </div>
      <p className="text-sm text-white/55">{hint}</p>
      <Card className="divide-y divide-white/8 px-4 py-1">
        {[...MAIN_SCREENS, ...ADMIN_SCREENS].map((screen) => {
          const on = allowed.includes(screen.id);
          return (
            <Switch key={screen.id} label={screen.label} hint={screen.hint} checked={on} disabled={pending || !can(screen.id)}
              onChange={(next) => void run(() => api.setPermission({ role, screen: screen.id, on: next }), `${screen.label} is ${next ? "on" : "off"} for ${roleLabel.toLowerCase()}s`)} />
          );
        })}
      </Card>
      <p className="text-xs text-white/40">The owner always has every screen. A change shows in their menu the next time they open or refresh the app.</p>
    </div>
  );
}

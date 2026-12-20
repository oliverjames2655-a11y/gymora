"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { BrandProvider } from "./BrandProvider";
import { GymProvider } from "./GymProvider";
import { RequireAuth } from "./RequireAuth";

/** Everything under /<gym-slug>: the gym's theme and logo, then sign-in and app data. */
export function GymShell({ children }: { children: ReactNode }) {
  const { gym } = useParams<{ gym: string }>();
  return (
    <BrandProvider slug={decodeURIComponent(gym).toLowerCase()} fallback={<div className="min-h-dvh bg-surface-0" />}>
      <Gate>{children}</Gate>
    </BrandProvider>
  );
}

function Gate({ children }: { children: ReactNode }) {
  return (
    <RequireAuth portal="gym">
      <GymProvider>{children}</GymProvider>
    </RequireAuth>
  );
}

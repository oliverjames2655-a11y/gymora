import { Suspense } from "react";
import { GymShell } from "@/components/GymShell";

export default function GymLayout({ children }: LayoutProps<"/[gym]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-surface-0" />}>
      <GymShell>{children}</GymShell>
    </Suspense>
  );
}

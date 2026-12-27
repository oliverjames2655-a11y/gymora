import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { VendorProvider } from "@/components/vendor/VendorProvider";
import { VendorShell } from "@/components/vendor/VendorShell";

export const metadata: Metadata = {
  title: "GymManagement · Vendor console",
  description: "Manage every gym on GymManagement: licenses, plans, billing and the team.",
};

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth portal="vendor">
      <VendorProvider>
        <Suspense fallback={<div className="min-h-dvh bg-surface-0" />}>
          <VendorShell>{children}</VendorShell>
        </Suspense>
      </VendorProvider>
    </RequireAuth>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { VendorProvider } from "@/components/vendor/VendorProvider";
import { VendorShell } from "@/components/vendor/VendorShell";

export const metadata: Metadata = {
  title: "Gymora · Vendor console",
  description: "Manage every gym on Gymora: licenses, plans, billing and the team.",
};

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth portal="vendor">
      <VendorProvider>
        <Suspense fallback={<div className="min-h-dvh bg-[#0b0d10]" />}>
          <VendorShell>{children}</VendorShell>
        </Suspense>
      </VendorProvider>
    </RequireAuth>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginScreen } from "@/components/LoginScreen";
import { PRODUCT } from "@/lib/company";

export const metadata: Metadata = { title: `Sign in · ${PRODUCT}` };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}

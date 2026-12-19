import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginScreen } from "@/components/LoginScreen";

export const metadata: Metadata = { title: "Sign in · Gymora" };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}

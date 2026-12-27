import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupScreen } from "@/components/landing/SignupScreen";
import { PRODUCT } from "@/lib/company";

export const metadata: Metadata = {
  title: `Create your gym · ${PRODUCT}`,
  description: "Pick a plan, enter your gym's details and choose its look. Free for 14 days.",
};

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-surface-0" />}>
      <SignupScreen />
    </Suspense>
  );
}

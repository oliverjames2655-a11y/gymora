import { Suspense } from "react";
import { LiveGymRedirect } from "@/components/LiveGymRedirect";

export default function LegacyPage() {
  return <Suspense><LiveGymRedirect path="/check-in" /></Suspense>;
}

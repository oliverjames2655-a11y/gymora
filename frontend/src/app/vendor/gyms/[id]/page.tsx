import { Suspense } from "react";
import { GymDetailView } from "@/components/vendor/GymDetailView";

export default function VendorGymPage() {
  return (
    <Suspense>
      <GymDetailView />
    </Suspense>
  );
}

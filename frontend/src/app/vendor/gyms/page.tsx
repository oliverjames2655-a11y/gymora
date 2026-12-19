import { Suspense } from "react";
import { GymsView } from "@/components/vendor/GymsView";

export default function VendorGymsPage() {
  return (
    <Suspense>
      <GymsView />
    </Suspense>
  );
}

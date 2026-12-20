import { Suspense } from "react";
import { CheckInScreen } from "@/components/CheckInScreen";
import { Splash } from "@/components/ui";

export default function CheckInPage() {
  return (
    <Suspense fallback={<Splash />}>
      <CheckInScreen />
    </Suspense>
  );
}

import { GymProvider } from "@/components/GymProvider";
import { RequireAuth } from "@/components/RequireAuth";

export default function GymLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth portal="gym">
      <GymProvider>{children}</GymProvider>
    </RequireAuth>
  );
}

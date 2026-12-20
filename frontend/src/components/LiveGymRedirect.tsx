"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Splash } from "./ui";

/** Old single-gym links (/, /check-in, /gate) open the same page at the live gym's own address. */
export function LiveGymRedirect({ path = "" }: { path?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.brand().then(
      (brand) => router.replace(`/${brand.slug}${path}${window.location.search}`),
      (err) => setError(err instanceof Error ? err.message : "Could not reach the API"),
    );
  }, [path, router]);
  if (!error) return <Splash />;
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <p className="text-sm text-white/60">{error}</p>
    </div>
  );
}

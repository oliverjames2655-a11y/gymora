"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { PublicPlan } from "@/lib/signup";

export function usePlans() {
  const [plans, setPlans] = useState<PublicPlan[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => api.plans().then(setPlans, () => setFailed(true)), []);
  useEffect(() => void load(), [load]);
  const retry = () => {
    setFailed(false);
    void load();
  };
  return { plans, failed, retry };
}

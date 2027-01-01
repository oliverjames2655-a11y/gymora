"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AttendanceCircle } from "@/components/EntranceScan";
import { useGym } from "@/components/GymProvider";
import { useGymHref } from "@/components/BrandProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Frame, Logo, Splash } from "@/components/ui";

/** Opened by a phone's own camera from a QR code made in the app: the whole address is the code. */
export function CheckInScreen() {
  const router = useRouter();
  const home = useGymHref()();
  const { data, error, isMember } = useGym();
  const member = isMember ? data?.members[0] : undefined;
  const open = Boolean(member) && (member!.checkedInToday || !data!.gym.entranceReady || !window.location.search);
  useEffect(() => {
    if (open) router.replace(home);
  }, [open, home, router]);

  if (error && !data) return <Frame>
    <p role="alert" className="pt-6">{error}</p>
    <Link href={home} className="mt-4 inline-block text-brand-ink">Back to the gym app</Link>
  </Frame>;
  if (!data || open) return <Splash />;

  return (
    <Frame>
      <header className="flex items-center justify-between gap-3 py-4"><Logo /><ThemeToggle /></header>
      {member ? (
        <>
          <AttendanceCircle member={member} initialCode={window.location.href} />
          <Link href={home} className="mt-6 block text-center font-bold text-brand-ink">Back to the gym app</Link>
        </>
      ) : (
        <>
          <p>This page is for members. Check someone in from their page in the Members tab.</p>
          <Link href={home} className="mt-4 inline-block font-bold text-brand-ink">Back to the gym app</Link>
        </>
      )}
    </Frame>
  );
}

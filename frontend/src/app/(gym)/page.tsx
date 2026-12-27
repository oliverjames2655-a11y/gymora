import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";
import { PRODUCT } from "@/lib/company";

export const metadata: Metadata = {
  title: `${PRODUCT} · Your gym's own app`,
  description: "Memberships, QR check-ins, WhatsApp reminders and a small store, in your gym's name and colours. Free for 14 days.",
};

export default function Home() {
  return <Landing />;
}

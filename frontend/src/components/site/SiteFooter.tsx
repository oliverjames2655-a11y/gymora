import Link from "next/link";
import { AGENCY, PRODUCT } from "@/lib/company";
import { ThemeToggle } from "../ThemeToggle";
import { Logo } from "../ui";
import { Detail } from "./Detail";

const GROUPS = [
  ["Product", [["How it works", "/#how"], ["Pricing", "/#pricing"], ["Start free", "/signup"], ["Gym and member login", "/login"]]],
  ["Company", [["About", "/about"], ["Contact", "/contact"], ["Complaints", "/contact#complaints"]]],
  ["Policies", [["Terms and conditions", "/terms"], ["Privacy policy", "/privacy"], ["Refunds and cancellation", "/refund-policy"], ["Service delivery", "/service-policy"]]],
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.07] bg-surface-1">
      <div className="mx-auto w-full max-w-6xl px-5 pt-14 pb-8">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs leading-relaxed text-white/70">Memberships, check-ins and a small store, in your gym&apos;s own name.</p>
            <address className="mt-6 space-y-2 text-sm leading-relaxed text-white/80 not-italic">
              <p><Detail of="phone" /></p>
              <p><Detail of="email" /></p>
              <p className="max-w-xs"><Detail of="address" /></p>
            </address>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-3">
            {GROUPS.map(([title, links]) => (
              <div key={title}>
                <h2 className="font-black">{title}</h2>
                <ul className="mt-2 text-[15px] text-white/70">
                  {links.map(([label, href]) => <li key={href}><Link href={href} className="inline-block py-2 hover:text-white hover:underline hover:underline-offset-4">{label}</Link></li>)}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-12 flex items-center justify-between gap-4 border-t border-white/10 pt-6 text-sm text-white/70">
          <p>© 2026 {PRODUCT}. Made by <a href={AGENCY.url} target="_blank" rel="noreferrer" className="font-bold text-white underline underline-offset-4">{AGENCY.name}</a></p>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}

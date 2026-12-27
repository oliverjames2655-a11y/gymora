import Link from "next/link";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Logo } from "@/components/ui";
import { PRODUCT } from "@/lib/company";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-0">
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-surface-0/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-5">
          <Link href="/" aria-label={`${PRODUCT} home`}><Logo /></Link>
          <nav aria-label="Main" className="ml-auto flex items-center gap-1 text-sm font-bold">
            <Link href="/#pricing" className="hidden rounded-xl px-3 py-3 text-white/70 hover:text-white sm:block">Pricing</Link>
            <Link href="/login" className="rounded-xl px-3 py-3 whitespace-nowrap hover:bg-white/10">Log in</Link>
          </nav>
          <Link href="/signup" className="hidden min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-black text-on-brand sm:inline-flex">Start free</Link>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}

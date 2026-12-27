import { COMPANY, PLACEHOLDERS } from "@/lib/company";

/** One company detail, or a clearly marked placeholder while it is not confirmed. */
export function Detail({ of }: { of: keyof typeof PLACEHOLDERS }) {
  const value = COMPANY[of];
  if (!value) return <mark className="rounded bg-amber-300 px-1 font-semibold text-[#000] [html[data-mode=light]_&]:bg-[#fcd34d]">[{PLACEHOLDERS[of]}]</mark>;
  const link = "font-bold underline underline-offset-4 break-words";
  if (of === "email") return <a href={`mailto:${value}`} className={link}>{value}</a>;
  if (of === "phone") return <a href={`tel:${value.replace(/[^+\d]/g, "")}`} className={link}>{value}</a>;
  return <>{value}</>;
}

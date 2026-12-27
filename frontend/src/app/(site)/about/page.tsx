import type { Metadata } from "next";
import Link from "next/link";
import { Detail } from "@/components/site/Detail";
import { Section, SitePage } from "@/components/site/SitePage";
import { PRODUCT } from "@/lib/company";
import { TRIAL_DAYS } from "@/lib/signup";

export const metadata: Metadata = {
  title: `About ${PRODUCT} · ${PRODUCT}`,
  description: `What ${PRODUCT} does, who it is for and who runs it.`,
};

export default function AboutPage() {
  return (
    <SitePage title={`About ${PRODUCT}`} intro={<>{PRODUCT} is web software for gyms. Each gym gets its own app, with its own name, logo and colours.</>}>
      <Section title="What a gym gets">
        <ul>
          <li>Member records, membership plans and renewal dates.</li>
          <li>QR check-in at the door, which counts only at the gym&apos;s location.</li>
          <li>A list of members who have stopped coming, with a WhatsApp message ready to send.</li>
          <li>Exercise routines, and a small store for training sessions, diet plans and supplements.</li>
          <li>A record of the payments the gym takes at its own desk.</li>
        </ul>
      </Section>
      <Section title="How we earn">
        <p>Gyms pay us a monthly or yearly subscription in Pakistani rupees. The current prices are on the <Link href="/#pricing">pricing section</Link>, and every plan starts with {TRIAL_DAYS} free days.</p>
        <p>We sell software only. Memberships, training and products inside a gym&apos;s app are sold by that gym, and its members pay the gym directly.</p>
      </Section>
      <Section title={`Who runs ${PRODUCT}`}>
        <p>{PRODUCT} is run by <Detail of="legalName" />, <Detail of="address" />.</p>
        <p>To talk to us, see the <Link href="/contact">contact page</Link>.</p>
      </Section>
    </SitePage>
  );
}

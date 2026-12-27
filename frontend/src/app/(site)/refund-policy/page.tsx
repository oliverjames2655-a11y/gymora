import type { Metadata } from "next";
import Link from "next/link";
import { Detail } from "@/components/site/Detail";
import { Section, SitePage } from "@/components/site/SitePage";
import { PRODUCT } from "@/lib/company";
import { TRIAL_DAYS } from "@/lib/signup";

export const metadata: Metadata = {
  title: `Refunds and cancellation · ${PRODUCT}`,
  description: `How to cancel a ${PRODUCT} plan and when a payment is refunded.`,
};

export default function RefundPolicyPage() {
  return (
    <SitePage policy title="Refunds and cancellation" intro={<>This policy covers what gyms pay us for {PRODUCT}. Fees and orders paid to a gym are refunded by that gym, under its own rules.</>}>
      <Section title="Free trial">
        <p>The first {TRIAL_DAYS} days are free, so there is nothing to refund. If you do not want to continue, you do not have to do anything: the trial does not turn into a paid plan by itself.</p>
      </Section>
      <Section title="Cancelling a paid plan">
        <p>Call <Detail of="phone" /> or email <Detail of="email" /> from the address on your account, with your gym&apos;s name.</p>
        <p><Detail of="cancelNotice" /></p>
      </Section>
      <Section title="When we refund">
        <p><Detail of="refundRule" /></p>
      </Section>
      <Section title="How to ask for a refund">
        <p>Contact us with your gym&apos;s name, the invoice number and the reason. If the service did not work as described, tell us what happened so we can check it.</p>
        <p>An approved refund goes back by the method you paid with, within <Detail of="refundTime" /> of approval. Your bank may take extra time to show it.</p>
      </Section>
      <Section title="If you disagree">
        <p>You can make a complaint. The steps and our time limit are on the <Link href="/contact#complaints">contact page</Link>.</p>
      </Section>
    </SitePage>
  );
}

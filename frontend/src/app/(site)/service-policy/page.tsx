import type { Metadata } from "next";
import Link from "next/link";
import { ContactList, Section, SitePage } from "@/components/site/SitePage";
import { PRODUCT } from "@/lib/company";

export const metadata: Metadata = {
  title: `Service delivery · ${PRODUCT}`,
  description: `How and when a gym receives ${PRODUCT} after signing up.`,
};

export default function ServicePolicyPage() {
  return (
    <SitePage policy title="Service delivery" intro={<>{PRODUCT} is online software. Nothing is shipped, and there are no delivery charges.</>}>
      <Section title="When you get access">
        <p>Your gym&apos;s app is created as soon as you finish the signup form, and its web address is shown on the screen. We send your login to the email you entered.</p>
        <p>If the email has not arrived, check your spam folder, then use <Link href="/reset-password">reset password</Link> or contact us.</p>
      </Section>
      <Section title="What you need">
        <p>A phone or computer with an up-to-date browser and an internet connection. There is nothing to install.</p>
      </Section>
      <Section title="Moving to a paid plan">
        <p>Our team contacts you on the mobile number you gave to arrange the plan and payment. Your gym&apos;s address, members and history stay as they are.</p>
      </Section>
      <Section title="If something does not work">
        <p>Contact us and we will look into it. If you paid for a service you did not receive, see the <Link href="/refund-policy">refund and cancellation policy</Link>.</p>
      </Section>
      <ContactList />
    </SitePage>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Detail } from "@/components/site/Detail";
import { ContactList, Section, SitePage } from "@/components/site/SitePage";
import { PRODUCT } from "@/lib/company";
import { TRIAL_DAYS } from "@/lib/signup";

export const metadata: Metadata = {
  title: `Terms and conditions · ${PRODUCT}`,
  description: `The terms for using ${PRODUCT}.`,
};

export default function TermsPage() {
  return (
    <SitePage policy title="Terms and conditions" intro={<>These terms are between you and <Detail of="legalName" />, registered at <Detail of="address" />. By creating a gym on {PRODUCT} you accept them.</>}>
      <Section title="The service">
        <p>{PRODUCT} is web software that a gym uses to manage its members, check-ins, routines, store and payment records. What each plan includes, and its limits on members and branches, is shown with its price on the <Link href="/#pricing">pricing section</Link>.</p>
      </Section>
      <Section title="Your account">
        <ul>
          <li>You must be 18 or older and allowed to act for the gym you sign up.</li>
          <li>Give correct contact details and keep them up to date.</li>
          <li>Keep your password private. You are responsible for what your gym&apos;s users do in the app.</li>
          <li>Add a member&apos;s details only if you are allowed to hold them.</li>
        </ul>
      </Section>
      <Section title="Free trial, prices and payment">
        <ul>
          <li>Every new gym starts with {TRIAL_DAYS} free days. No card is needed, and the trial does not turn into a paid plan by itself.</li>
          <li>Paid plans are billed monthly or yearly in Pakistani rupees (PKR).</li>
          <li>This website does not take card payments at present. Our team contacts you to arrange payment for your plan.</li>
          <li>Refunds and cancellation are covered by the <Link href="/refund-policy">refund and cancellation policy</Link>.</li>
        </ul>
      </Section>
      <Section title="Your members and your sales">
        <p>Memberships, training and products listed in your gym&apos;s app are sold by your gym, not by us. Your gym sets the prices, collects the money and deals with its members&apos; refunds.</p>
      </Section>
      <Section title="What is not allowed">
        <ul>
          <li>Using {PRODUCT} for anything unlawful, or to sell unlawful products.</li>
          <li>Trying to open another gym&apos;s data, or to break or overload the service.</li>
          <li>Uploading a logo, photo or text you have no right to use.</li>
        </ul>
        <p>We may suspend a gym that does this, or whose plan is unpaid. While a gym is suspended it cannot make changes in the app.</p>
      </Section>
      <Section title="Ownership">
        <p>Your gym&apos;s records, logo and photos stay yours. The {PRODUCT} software and name stay ours.</p>
      </Section>
      <Section title="Availability and responsibility">
        <p>We work to keep {PRODUCT} running, but we cannot promise that it will never be interrupted. Nothing in these terms removes a right the law gives you.</p>
      </Section>
      <Section title="Changes and law">
        <p>When we change these terms we publish the new version here with its date. These terms follow the laws of Pakistan.</p>
      </Section>
      <Section title="Contact">
        <ContactList />
      </Section>
    </SitePage>
  );
}

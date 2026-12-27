import type { Metadata } from "next";
import { Detail } from "@/components/site/Detail";
import { ContactList, Section, SitePage } from "@/components/site/SitePage";
import { MAP, PRODUCT } from "@/lib/company";

export const metadata: Metadata = {
  title: `Contact us · ${PRODUCT}`,
  description: `Phone, email and address for ${PRODUCT}, and how to make a complaint.`,
};

export default function ContactPage() {
  return (
    <SitePage title="Contact us" intro={<>Call or email us about your plan, your login, a payment or anything that is not working.</>}>
      <ContactList />
      <Section title="Find us">
        <iframe src={MAP.embed} title="Map of our office" loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="h-80 w-full rounded-3xl border border-white/12 sm:h-96" />
        <p><a href={MAP.link} target="_blank" rel="noreferrer">Open in Google Maps</a></p>
      </Section>
      <Section title="If you are a gym member">
        <p>Your gym handles your membership, fees and store orders, so contact its front desk first. We can help if the app itself is not working.</p>
      </Section>
      <Section title="Complaints" id="complaints">
        <p>Call <Detail of="phone" /> or email <Detail of="email" /> and tell us:</p>
        <ul>
          <li>your name, your gym&apos;s name and a number we can reach you on;</li>
          <li>what went wrong and when;</li>
          <li>the invoice number, if it is about a payment.</li>
        </ul>
        <p>We give you a decision or a solution within <Detail of="complaintTime" /> of receiving your complaint.</p>
      </Section>
    </SitePage>
  );
}

import type { Metadata } from "next";
import { Detail } from "@/components/site/Detail";
import { Section, SitePage } from "@/components/site/SitePage";
import { PRODUCT } from "@/lib/company";

export const metadata: Metadata = {
  title: `Privacy policy · ${PRODUCT}`,
  description: `What personal data ${PRODUCT} holds, why, and who can see it.`,
};

export default function PrivacyPage() {
  return (
    <SitePage policy title="Privacy policy" intro={<>This policy explains what personal data <Detail of="legalName" /> holds through {PRODUCT}, why we hold it and who can see it.</>}>
      <Section title="What we hold">
        <ul>
          <li><b>Gym owners and staff:</b> name, email, role, and for the gym its name, city, mobile number, location, logo and plan. If a gym chooses to give an app password for its own mailbox, we keep it encrypted and use it only to send that gym&apos;s emails.</li>
          <li><b>Gym members:</b> name, mobile number, email, gender, membership dates, check-in times, routine and workout progress, store orders, and the payments the gym records.</li>
          <li><b>Website visitors who sign up:</b> a scrambled code made from your internet address, used to limit repeated signups. We do not save the address itself with it.</li>
        </ul>
        <p>When a member scans the entrance QR, the app asks for their phone&apos;s location to check that they are at the gym. We use it for that check and do not save it. The camera picture stays on the phone.</p>
        <p>We do not ask for or store card numbers.</p>
      </Section>
      <Section title="Where it comes from">
        <p>Owners give us their details when they sign up. A member&apos;s details are entered by their gym, and members add to them when they check in, order or tick off a workout.</p>
      </Section>
      <Section title="Why we use it">
        <ul>
          <li>To run each gym&apos;s app and let the right people sign in.</li>
          <li>To email logins and password resets.</li>
          <li>To arrange plans, invoices and support.</li>
          <li>To stop misuse of the service.</li>
        </ul>
        <p>We do not sell personal data.</p>
      </Section>
      <Section title="Who can see it">
        <ul>
          <li>A gym&apos;s own users see that gym&apos;s records. A member sees only their own.</li>
          <li>Our team sees each gym&apos;s account details and totals, and may open its records to give support or fix a problem.</li>
          <li>The companies that host our website, store our database and deliver our email process data for us. Their servers may be outside Pakistan.</li>
          <li>Authorities, when the law requires it.</li>
        </ul>
      </Section>
      <Section title="How we protect it">
        <p>Access needs a login, and our server checks every request against the user&apos;s gym and role. No online service can promise complete security, so use a strong password and keep it private.</p>
      </Section>
      <Section title="On your device">
        <p>Your browser stores your sign-in and your dark or light setting so the app works. We do not use advertising or tracking cookies. The map on our contact page comes from Google, which may set its own cookies.</p>
      </Section>
      <Section title="How long we keep it">
        <p>We keep a gym&apos;s records while its account is open. We delete them <Detail of="dataRetention" /> after it closes, except records the law requires us to keep.</p>
      </Section>
      <Section title="Seeing, correcting or deleting your data">
        <p>Gym members should ask their gym, which controls their record. Owners and staff can contact us at <Detail of="email" /> or <Detail of="phone" />.</p>
      </Section>
      <Section title="Other websites and changes">
        <p>Links such as WhatsApp open services with their own privacy policies. When this policy changes, we publish the new version here with its date.</p>
      </Section>
    </SitePage>
  );
}

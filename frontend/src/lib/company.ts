/** The product's name on the public pages and in the logo. Emails, the gym app and the vendor console still spell it out. */
export const PRODUCT = "GymManagement";

/** The agency that makes the product. */
export const AGENCY = { name: "BranndX", url: "https://branndx.com" };

/**
 * The business behind the product, as the public pages and policies show it.
 * null = not confirmed yet: the site shows a highlighted placeholder. Fill every one before publishing.
 */
export const COMPANY: Record<keyof typeof PLACEHOLDERS, string | null> = {
  legalName: "GymManagement", // exactly as on the registration and the bank account
  address: "Near Shahrah-e-Faisal, 2 Block, PIB Colony, Karachi, 75350, Pakistan",
  phone: "+92 322 8257686",
  email: "gymora22@gmail.com",
  hours: "Monday to Saturday, 10 am to 6 pm",
  complaintTime: "7 working days",
  refundRule: "If you ask within 7 days of a payment, we refund it in full. After 7 days, we give a refund only if the service did not work because of a fault on our side.",
  refundTime: "10 working days",
  cancelNotice: "You can cancel at any time. Your plan keeps working until the end of the period you have paid for. Unused days are not refunded, except where the refund rules below apply.",
  dataRetention: "90 days",
  policyDate: "27 December 2026", // the day the site went live with these policies
};

export const MAP = {
  link: "https://maps.app.goo.gl/YteSvKv4tdTkYiV48",
  embed: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3619.0285255771696!2d67.0584808!3d24.8970086!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3eb33f74bf729fe3%3A0xcbb8dbc9b9193084!2sBranndX%20Digital%20Marketing%20Agency!5e0!3m2!1sen!2s!4v1798285642641!5m2!1sen!2s",
};

export const PLACEHOLDERS = {
  legalName: "Registered business name",
  address: "Registered business address",
  phone: "Support phone number",
  email: "Support email",
  hours: "Support days and hours",
  complaintTime: "Number of days",
  refundRule: "Refund rule: when a paid plan is refunded and when it is not",
  refundTime: "Number of days",
  cancelNotice: "Cancellation rule: notice needed and what happens to days already paid for",
  dataRetention: "Number of days",
  policyDate: "Date",
};

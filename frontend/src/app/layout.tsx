import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { PRODUCT } from "@/lib/company";
import { MODE_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: PRODUCT,
  description: "Gym check-ins, memberships and the store.",
  applicationName: PRODUCT,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0d10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`} data-mode="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MODE_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-page font-sans text-white">
        {children}
      </body>
    </html>
  );
}

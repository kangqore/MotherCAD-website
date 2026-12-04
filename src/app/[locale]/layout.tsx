import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { Archivo, JetBrains_Mono, Noto_Sans_Devanagari } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import Navbar from "@/components/Navbar";
import SoundFab from "@/components/SoundFab";
import EmailLinkHandler from "@/components/EmailLinkHandler";
import Footer from "@/components/Footer";
import EqoreAssistant from "@/components/EqoreAssistant";
import HideOn from "@/components/HideOn";
import { brand } from "@/lib/brand";
import "../globals.css";

// Display font: Archivo Expanded as a free stand-in for "Epic Pro".
// To use real Epic Pro: add the licensed .woff2 to src/fonts and switch to next/font/local.
const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-display" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-jb" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-deva" });

const description =
  "Laser marking software for fiber, MOPA, UV and CO₂ lasers. Design, mark, print the matching label and log every part in one press. Drives JCZ / EZCAD2 LMC galvo boards, Ruida, Epilog and GRBL.";

const base: Metadata = {
  metadataBase: new URL(brand.url),
  title: { default: "MotherCAD: Laser Marking Software for Fiber, MOPA, UV and CO₂", template: "%s | MotherCAD" },
  description,
  applicationName: "MotherCAD",
  openGraph: { type: "website", siteName: "MotherCAD", title: "MotherCAD: laser marking software", description },
  twitter: { card: "summary_large_image", title: "MotherCAD: laser marking software", description },
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    ...base,
    alternates: alternatesFor(locale),
    openGraph: { ...base.openGraph, locale: locale === "hi" ? "hi_IN" : "en_IN" },
  };
}

// Render every page on request. The host (GoDaddy Node.js) keeps the previous build's pre-made pages
// through a redeploy, so pre-made copies could show old code after an update. The pages are light;
// the 3D and community load in the browser anyway.
export const dynamic = "force-dynamic";

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale} className={`${display.variable} ${mono.variable} ${deva.variable}`}>
      <body className="font-sans">
        <NextIntlClientProvider>
          <Navbar />
          <main className="pt-[62px]">{children}</main>
          <Footer />
          <HideOn paths={["/approve", "/activate", "/checkout"]}><SoundFab /></HideOn>
          <EmailLinkHandler />
          <HideOn paths={["/approve", "/activate", "/checkout"]}><EqoreAssistant /></HideOn>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

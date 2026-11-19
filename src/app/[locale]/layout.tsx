import type { Metadata } from "next";
import { Archivo, JetBrains_Mono, Noto_Sans_Devanagari } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import EqoreAssistant from "@/components/EqoreAssistant";
import "../globals.css";

// Display font: Archivo Expanded as a free stand-in for "Epic Pro".
// To use real Epic Pro: add the licensed .woff2 to src/fonts and switch to next/font/local.
const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-display" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-jb" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-deva" });

export const metadata: Metadata = {
  title: { default: "MotherCAD — Laser Marking & Galvo Control Software", template: "%s | MotherCAD" },
  description: "MotherCAD is laser marking, engraving and galvo control software for fiber, CO₂ and UV lasers.",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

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
          <EqoreAssistant />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

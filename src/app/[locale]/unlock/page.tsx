import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import UnlockPanel from "@/components/UnlockPanel";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "unlock" });
  return { title: t("title"), description: t("intro"), robots: { index: false } };
}

// Linked from the app's offline screen (text and QR code: /unlock?m=MACHINE-CODE).
export default async function UnlockPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <UnlockPanel />;
}

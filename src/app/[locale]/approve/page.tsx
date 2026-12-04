import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ApprovePanel from "@/components/ApprovePanel";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "approve" });
  // "Add to Home Screen" opens straight on this page, like an app (needed for notifications on iPhone).
  return { title: t("title"), description: t("intro"), robots: { index: false }, manifest: "/approve.webmanifest",
    appleWebApp: { capable: true, title: t("title"), statusBarStyle: "black-translucent" } };
}

// Linked from the approval email (/approve?id=REQUEST-ID): supervisors decide what a station asked for.
export default async function ApprovePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ApprovePanel />;
}

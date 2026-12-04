import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ActivatePanel from "@/components/ActivatePanel";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "activate" });
  return { title: t("title"), description: t("intro"), robots: { index: false } };
}

// For a MotherCAD computer with no internet: upload its activation request, download its activation file.
export default async function ActivatePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ActivatePanel />;
}

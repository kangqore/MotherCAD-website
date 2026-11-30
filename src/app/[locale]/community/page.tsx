import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { getTranslations, setRequestLocale } from "next-intl/server";
import CommunityHub from "@/components/community/CommunityHub";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "community" });
  return { title: t("title"), description: t("intro"), alternates: alternatesFor(locale, "/community") };
}

export default async function CommunityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <CommunityHub />;
}

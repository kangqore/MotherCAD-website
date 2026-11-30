import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import PostView from "@/components/community/PostView";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "community" });
  return { title: t("title") };
}

export default async function TopicPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <PostView id={id} />;
}

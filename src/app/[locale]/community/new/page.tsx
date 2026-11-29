import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import CommunityHub from "@/components/community/CommunityHub";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "community" });
  return { title: t("title"), robots: { index: false } };
}

// The app's Help menu opens /community/new?type=problem|feature|feedback&title=…&body=… : the community
// with the composer already filled in.
export default async function NewTopicPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string; title?: string; body?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const q = await searchParams;
  return <CommunityHub prefill={{ type: q.type, title: q.title, body: q.body }} />;
}

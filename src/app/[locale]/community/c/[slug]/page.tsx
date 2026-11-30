import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import CommunityHub from "@/components/community/CommunityHub";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: `c/${slug}`, alternates: { canonical: `/community/c/${slug}` } };
}

// A member-made community: its header, join/leave, and its own feed and composer.
export default async function GroupPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <CommunityHub groupSlug={slug} />;
}

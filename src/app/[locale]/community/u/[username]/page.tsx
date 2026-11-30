import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import CommunityHub from "@/components/community/CommunityHub";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${username}`, robots: { index: false } };
}

// A member's public profile (private profiles show only the header; anonymous members can't be opened).
export default async function MemberPage({ params }: { params: Promise<{ locale: string; username: string }> }) {
  const { locale, username } = await params;
  setRequestLocale(locale);
  return <CommunityHub userSlug={username} />;
}

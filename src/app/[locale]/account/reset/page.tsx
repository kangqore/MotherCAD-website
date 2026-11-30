import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ResetPassword from "@/components/ResetPassword";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account.reset" });
  return { title: t("title"), robots: { index: false } };
}

// Opened from the reset-password email: choose a new password.
export default async function ResetPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ResetPassword />;
}

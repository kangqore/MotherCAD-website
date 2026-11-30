import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import LoginPanel from "@/components/LoginPanel";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("title"), description: t("lede"), robots: { index: false }, alternates: { canonical: `/${locale}/account` } };
}

// Log in with the same MotherCAD account as the app.
export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LoginPanel />;
}

import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { Check, Download, Laptop, Mail, MonitorDown } from "lucide-react";
import HeroArt from "@/components/HeroArt";
import { CtaBand } from "@/components/Sections";
import { brand, mail } from "@/lib/brand";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "download" });
  return { title: t("title"), description: t("subtitle"), alternates: { canonical: `/${locale}/download`, languages: { en: "/en/download", hi: "/hi/download" } } };
}

export default async function DownloadPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("download");
  const req = t.raw("req") as string[];
  const reqWin = t.raw("reqWin") as string[];
  const reqMac = t.raw("reqMac") as string[];
  return (
    <>
      <section className="relative overflow-hidden">
        <HeroArt />
        <div className="container-k relative py-24">
          <h1 className="text-[clamp(2.6rem,6vw,5rem)] font-semibold tracking-tight">{t("title")}</h1>
          <p className="mt-4 max-w-xl text-xl text-white/85">{t("subtitle")}</p>
          <div className="mt-12 grid max-w-4xl gap-3 md:grid-cols-2">
            {[
              { title: t("winTitle"), sub: t("windows"), btn: t("button"), url: brand.downloads.windows, Icon: MonitorDown },
              { title: t("macTitle"), sub: t("mac"), btn: t("buttonMac"), url: brand.downloads.mac, Icon: Laptop },
            ].map(({ title, sub, btn, url, Icon }) => (
              <div key={title} className="rounded-xl bg-black/40 p-8 ring-1 ring-white/10 backdrop-blur-md">
                <div className="flex items-center gap-4">
                  <Icon size={44} strokeWidth={1.2} />
                  <div>
                    <p className="text-2xl font-semibold">{title}</p>
                    {!url && <p className="text-sm text-white/70">{t("latest")}: {t("status")}</p>}
                  </div>
                </div>
                <p className="mt-4 text-white/85">{sub}</p>
                {/* Installer links live in src/lib/brand.ts; until then the button asks for early access by email. */}
                {url ? (
                  <a href={url} className="btn btn-logo mt-8 w-full justify-center"><Download /> {btn}</a>
                ) : (
                  <a href={mail(`MotherCAD early access: ${title}`)} className="btn btn-logo mt-8 w-full justify-center"><Mail /> {t("request")}</a>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="bg-white py-20 text-ink">
        <div className="container-k grid gap-14 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold">{t("requirements")}</h2>
            {[{ h: t("winTitle"), list: reqWin }, { h: t("macTitle"), list: reqMac }, { h: "", list: req }].map(({ h, list }, i) => (
              <div key={i} className="mt-6">
                {h && <h3 className="text-lg font-semibold">{h}</h3>}
                <ul className="mt-2 space-y-3 text-lg">
                  {list.map((r) => <li key={r} className="flex gap-3"><Check className="mt-1 shrink-0 text-brand" /> {r}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <div>
            <h2 className="text-3xl font-semibold">{t("drivers")}</h2>
            <p className="mt-6 text-lg leading-relaxed">{t("driversBody")}</p>
            <a href={mail("MotherCAD controller question")} className="btn btn-dark mt-8">{t("archive")}</a>
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  );
}

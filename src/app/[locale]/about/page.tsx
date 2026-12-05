import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ClipboardList, Cpu, Mail, MapPin, PenTool, PlugZap, Printer, Smartphone } from "lucide-react";
import { CtaBand } from "@/components/Sections";
import { brand, mail } from "@/lib/brand";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "about" });
  return { title: t("title"), description: t("intro"), alternates: alternatesFor(locale, "/about") };
}

// The product names are brand names: the same in every language.
const products = [
  { key: "mothercad", name: "MotherCAD", Icon: PenTool },
  { key: "motherlmc", name: "MotherLMC", Icon: Cpu },
  { key: "motherlpsc", name: "MotherLPSC", Icon: Printer },
] as const;
const strengths = [
  { key: "records", Icon: ClipboardList },
  { key: "approvals", Icon: Smartphone },
  { key: "connect", Icon: PlugZap },
] as const;

/** mothercad.com/about: what MotherCAD is, the product family, and who makes it. */
export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const heading = "text-[13px] font-medium uppercase tracking-[0.2em] text-white/50";
  return (
    <>
      <section className="container-k py-20">
        <p className="flex items-center gap-3 text-[12px] font-medium uppercase tracking-[0.42em] [:lang(hi)_&]:tracking-normal">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#489ff1] shadow-[0_0_12px_#489ff1]" />
          <span className="bg-[linear-gradient(to_right,#2e67f0,#489ff1,#62d4f5)] bg-clip-text text-transparent">{t("eyebrow")}</span>
        </p>
        <h1 className="mt-6 text-[clamp(2.4rem,5vw,4rem)] font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-4 max-w-2xl text-xl leading-relaxed text-white/70">{t("intro")}</p>

        <h2 className={`mt-16 ${heading}`}>{t("familyTitle")}</h2>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {products.map(({ key, name, Icon }) => (
            <div key={key} className="rounded-xl bg-black/40 p-7 ring-1 ring-white/10">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2e67f0]/15 text-[#7fc4ff] ring-1 ring-[#489ff1]/25"><Icon size={20} /></span>
              <h3 className="mt-5 text-xl font-semibold">{name}</h3>
              <p className="mt-2 text-[15.5px] leading-relaxed text-white/65">{t(key)}</p>
            </div>
          ))}
        </div>

        <h2 className={`mt-16 ${heading}`}>{t("strengthsTitle")}</h2>
        <ul className="mt-5 grid gap-3 md:grid-cols-3">
          {strengths.map(({ key, Icon }) => (
            <li key={key} className="flex gap-4 rounded-xl bg-white/[.04] p-6 ring-1 ring-white/[.06]">
              <Icon size={20} className="mt-0.5 shrink-0 text-[#7fc4ff]" />
              <span className="text-[15.5px] leading-relaxed text-white/75">{t(key)}</span>
            </li>
          ))}
        </ul>

        <h2 className={`mt-16 ${heading}`}>{t("makerTitle")}</h2>
        <div className="mt-5 flex flex-col gap-5 rounded-xl bg-black/40 p-7 ring-1 ring-white/10 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xl font-semibold">Kangqore Global Private Limited</p>
            <p className="mt-1.5 flex items-center gap-2 text-white/65"><MapPin size={16} className="shrink-0" /> {t("place")}</p>
          </div>
          <a href={mail("About MotherCAD")} className="btn btn-outline-light self-start !px-5 !py-[8px] !text-[16px] md:self-auto">
            <Mail size={17} /> {brand.email}
          </a>
        </div>
      </section>
      <CtaBand />
    </>
  );
}

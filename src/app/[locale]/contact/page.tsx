import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, BookOpen, Factory, LifeBuoy, Mail, MapPin, ShoppingCart, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CtaBand } from "@/components/Sections";
import { brand, mail } from "@/lib/brand";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return { title: t("title"), description: t("intro"), alternates: alternatesFor(locale, "/contact") };
}

// Each way in is an email with its own subject line, so it reaches the right person.
const ways = [
  { key: "help", subject: "MotherCAD support", Icon: LifeBuoy },
  { key: "buy", subject: "MotherCAD sales enquiry", Icon: ShoppingCart },
  { key: "pilot", subject: "MotherCAD factory pilot", Icon: Factory },
] as const;
const pages = [
  { key: "community", href: "/community", Icon: Users },
  { key: "docs", href: "/docs", Icon: BookOpen },
] as const;

/** mothercad.com/contact: how to reach MotherCAD. The app links here (Help ▸ About, and the Diagnostic System). */
export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const about = await getTranslations("about");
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

        <div className="mt-14 grid gap-3 md:grid-cols-3">
          {ways.map(({ key, subject, Icon }) => (
            <div key={key} className="flex flex-col rounded-xl bg-black/40 p-7 ring-1 ring-white/10">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2e67f0]/15 text-[#7fc4ff] ring-1 ring-[#489ff1]/25"><Icon size={20} /></span>
              <h2 className="mt-5 text-xl font-semibold">{t(`${key}.title`)}</h2>
              <p className="mt-2 flex-1 text-[15.5px] leading-relaxed text-white/65">{t(`${key}.text`)}</p>
              <a href={mail(subject)} className="btn btn-outline-light mt-6 self-start !px-5 !py-[8px] !text-[16px]">
                <Mail size={17} /> {t(`${key}.button`)}
              </a>
            </div>
          ))}
        </div>

        <h2 className={`mt-16 ${heading}`}>{t("selfTitle")}</h2>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {pages.map(({ key, href, Icon }) => (
            <Link key={key} href={href} className="group flex gap-4 rounded-xl bg-white/[.04] p-6 ring-1 ring-white/[.06] transition hover:ring-[#489ff1]/40">
              <Icon size={20} className="mt-0.5 shrink-0 text-[#7fc4ff]" />
              <span>
                <span className="flex items-center gap-2 text-lg font-semibold">
                  {t(`${key}.title`)} <ArrowRight size={16} className="text-white/40 transition group-hover:translate-x-0.5 group-hover:text-[#7fc4ff]" />
                </span>
                <span className="mt-1 block text-[15.5px] leading-relaxed text-white/65">{t(`${key}.text`)}</span>
              </span>
            </Link>
          ))}
        </div>

        <h2 className={`mt-16 ${heading}`}>{about("makerTitle")}</h2>
        <div className="mt-5 flex flex-col gap-5 rounded-xl bg-black/40 p-7 ring-1 ring-white/10 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xl font-semibold">Kangqore Global Private Limited</p>
            <p className="mt-1.5 flex items-center gap-2 text-white/65"><MapPin size={16} className="shrink-0" /> {about("place")}</p>
          </div>
          <a href={mail("MotherCAD enquiry")} className="btn btn-outline-light self-start !px-5 !py-[8px] !text-[16px] md:self-auto">
            <Mail size={17} /> {brand.email}
          </a>
        </div>
      </section>
      <CtaBand />
    </>
  );
}

import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import HeroArt from "@/components/HeroArt";
import { CtaBand } from "@/components/Sections";
import { mail } from "@/lib/brand";

type Plan = { name: string; price: string; note: string; features: string[] };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return { title: t("title"), description: t("subtitle"), alternates: { canonical: `/${locale}/pricing`, languages: { en: "/en/pricing", hi: "/hi/pricing" } } };
}

export default async function PricingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const plans = t.raw("plans") as Plan[];
  const faq = t.raw("faq") as { q: string; a: string }[];
  return (
    <>
      <section className="relative overflow-hidden">
        <HeroArt />
        <div className="container-k relative py-24">
          <h1 className="text-[clamp(2.6rem,6vw,5rem)] font-semibold tracking-tight">{t("title")}</h1>
          <p className="mt-4 max-w-2xl text-xl text-white/85">{t("subtitle")}</p>
          <div className="mt-14 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {plans.map((p, i) => {
              const featured = i === 2;
              const cta = i === 0 ? { label: t("trial"), href: "/download" } : i === 3 ? { label: t("contact"), href: mail("MotherCAD Enterprise enquiry") } : { label: t("buy"), href: mail(`MotherCAD ${p.name} licence`) };
              return (
                <div key={p.name} className={`flex flex-col rounded-xl p-7 backdrop-blur ${featured ? "bg-white/[.12] ring-2 ring-[#00dcfd]/70" : "bg-black/40 ring-1 ring-white/10"}`}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-semibold">{p.name}</h2>
                    {featured && <span className="rounded-full bg-white px-3 py-1 text-xs text-ink">{t("popular")}</span>}
                  </div>
                  <p className="mt-6 text-4xl font-semibold">{p.price}</p>
                  <p className="text-sm text-white/70">{p.note}</p>
                  <ul className="mt-8 flex-1 space-y-3">
                    {p.features.map((f) => <li key={f} className="flex gap-2"><Check size={18} className="mt-1 shrink-0" /> {f}</li>)}
                  </ul>
                  {cta.href.startsWith("mailto:") ? (
                    <a href={cta.href} className={`btn mt-8 justify-center ${featured ? "btn-white" : "btn-outline-light"}`}>{cta.label}</a>
                  ) : (
                    <Link href={cta.href} className={`btn mt-8 justify-center ${featured ? "btn-white" : "btn-outline-light"}`}>{cta.label}</Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <section id="faq" className="scroll-mt-20 bg-white py-20 text-ink">
        <div className="container-k max-w-3xl">
          <h2 className="text-3xl font-semibold">{t("faqTitle")}</h2>
          <div className="mt-8 divide-y divide-black/10 border-y border-black/10">
            {faq.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="cursor-pointer list-none text-lg font-medium">{f.q}</summary>
                <p className="mt-3 text-black/70">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  );
}

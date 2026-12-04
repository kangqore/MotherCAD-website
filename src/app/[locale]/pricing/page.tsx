import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import HeroArt from "@/components/HeroArt";
import { CtaBand } from "@/components/Sections";
import { mail } from "@/lib/brand";
import PricingPlans from "@/components/PricingPlans";

type Plan = { name: string; price: string; note: string; features: string[] };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return { title: t("title"), description: t("subtitle"), alternates: alternatesFor(locale, "/pricing") };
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
          <PricingPlans />
          {/* the trial and Enterprise stay as before */}
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {plans.filter((_, i) => i === 0 || i === 3).map((p, i) => (
              <div key={p.name} className="flex flex-col rounded-xl bg-black/40 p-7 ring-1 ring-white/10 backdrop-blur">
                <h2 className="text-xl font-semibold">{p.name}</h2>
                <p className="mt-4 text-3xl font-semibold">{p.price}</p>
                <p className="text-sm text-white/70">{p.note}</p>
                <ul className="mt-6 flex-1 space-y-2.5">
                  {p.features.map((f) => <li key={f} className="flex gap-2"><Check size={18} className="mt-1 shrink-0" /> {f}</li>)}
                </ul>
                {i === 0 ? (
                  <Link href="/download" className="btn btn-outline-light mt-8 justify-center">{t("trial")}</Link>
                ) : (
                  <a href={mail("MotherCAD Enterprise enquiry")} className="btn btn-outline-light mt-8 justify-center">{t("contact")}</a>
                )}
              </div>
            ))}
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

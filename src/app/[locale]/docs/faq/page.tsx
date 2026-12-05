import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronDown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getFaq, slug } from "@/lib/faq";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "faq" });
  return { title: t("title"), description: t("intro"), alternates: alternatesFor(locale, "/docs/faq") };
}

/** mothercad.com/docs/faq: 100 common questions, answered from the user guide. */
export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("faq");
  const faq = getFaq();
  const total = faq.reduce((n, s) => n + s.items.length, 0);
  // structured data, so search engines can show the answers
  const ld = { "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: faq.flatMap((s) => s.items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } }))) };
  return (
    <section className="container-k py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Link href="/docs" className="text-[15px] text-[#7fc4ff] hover:underline">← {t("back")}</Link>
      <h1 className="mt-4 text-[clamp(2.4rem,5vw,4rem)] font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-4 max-w-2xl text-xl text-white/70">{t("intro", { n: total })}</p>
      {locale !== "en" && <p className="mt-3 text-[15px] text-white/50">{t("englishOnly")}</p>}
      <div className="mt-14 grid gap-12 lg:grid-cols-[260px_1fr]">
        <nav aria-label={t("contents")} className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/50 [:lang(hi)_&]:tracking-normal">{t("contents")}</p>
          <ol className="mt-4 space-y-1.5 text-[15px]">
            {faq.map((s) => (
              <li key={s.section}><a href={`#${slug(s.section)}`} className="block rounded-lg px-2 py-1 text-white/70 hover:bg-white/[.05] hover:text-white">{s.section} <span className="text-white/35">{s.items.length}</span></a></li>
            ))}
          </ol>
        </nav>
        <div className="min-w-0">
          {faq.map((s) => (
            <div key={s.section} className="mb-12">
              <h2 id={slug(s.section)} className="scroll-mt-24 text-[1.6rem] font-semibold">{s.section}</h2>
              <div className="mt-4 divide-y divide-white/10 border-y border-white/10">
                {s.items.map(([q, a]) => (
                  <details key={q} id={slug(q)} className="group scroll-mt-24">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-[17px] text-white/90 hover:text-white [&::-webkit-details-marker]:hidden">
                      <span>{q}</span>
                      <ChevronDown size={20} className="mt-1 shrink-0 text-white/40 transition group-open:rotate-180" />
                    </summary>
                    <p className="pb-5 pr-10 text-[16px] leading-relaxed text-white/70">{a}</p>
                  </details>
                ))}
              </div>
            </div>
          ))}
          <p className="text-white/60">{t("more")} <a href="mailto:support@mothercad.com" className="text-[#7fc4ff] hover:underline">support@mothercad.com</a></p>
        </div>
      </div>
    </section>
  );
}

import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getGuide } from "@/lib/docs";
import { Link } from "@/i18n/navigation";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "docs" });
  return { title: t("title"), description: t("intro"), alternates: alternatesFor(locale, "/docs") };
}

/** mothercad.com/docs: the MotherCAD User Guide (the app's Help → Online Documentation opens this). */
export default async function DocsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("docs");
  const { html, chapters } = getGuide();
  return (
    <section className="container-k py-20">
      <h1 className="text-[clamp(2.4rem,5vw,4rem)] font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-4 max-w-2xl text-xl text-white/70">{t("intro")}</p>
      {locale !== "en" && <p className="mt-3 text-[15px] text-white/50">{t("englishOnly")}</p>}
      <Link href="/docs/faq" className="btn btn-outline-light mt-6 !px-5 !py-[8px] !text-[16px]">{t("faqLink")}</Link>
      <div className="mt-14 grid gap-12 lg:grid-cols-[260px_1fr]">
        <nav aria-label={t("contents")} className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/50">{t("contents")}</p>
          <ol className="mt-4 space-y-1.5 text-[15px]">
            {chapters.map((c) => (
              <li key={c.id}><a href={`#${c.id}`} className="block rounded-lg px-2 py-1 text-white/70 hover:bg-white/[.05] hover:text-white">{c.title}</a></li>
            ))}
          </ol>
        </nav>
        <article className="docs-prose min-w-0" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </section>
  );
}

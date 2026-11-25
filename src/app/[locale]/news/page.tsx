import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getAllNews } from "@/lib/news";
import { CtaBand } from "@/components/Sections";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "news" });
  return { title: t("title"), description: t("intro"), alternates: { canonical: `/${locale}/news`, languages: { en: "/en/news", hi: "/hi/news" } } };
}

export default async function NewsIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("news");
  const posts = getAllNews(locale);
  const fmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-GB", { dateStyle: "long" });
  return (
    <>
      <section className="container-k py-20">
        <h1 className="text-[clamp(2.4rem,5vw,4rem)] font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-4 max-w-xl text-xl text-white/70">{t("intro")}</p>
        <ul className="mt-14 divide-y divide-white/10 border-y border-white/10">
          {posts.map((n) => (
            <li key={n.slug}>
              <Link href={`/news/${n.slug}`} className="group grid gap-3 py-8 md:grid-cols-[200px_1fr_auto] md:items-start md:gap-10">
                <div className="text-sm text-white/55">
                  <p>{fmt.format(new Date(n.date))}</p>
                  <p className="mt-2 w-fit rounded-full border border-white/15 px-3 py-0.5 text-xs text-white/70">{n.tag}</p>
                </div>
                <div>
                  <h2 className="text-2xl font-semibold leading-snug transition group-hover:text-[#62d4f5]">{n.title}</h2>
                  <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-white/70">{n.excerpt}</p>
                </div>
                <ArrowRight className="hidden text-white/50 transition group-hover:translate-x-1 group-hover:text-white md:block" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <CtaBand />
    </>
  );
}

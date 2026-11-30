import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getAllNews, getNews } from "@/lib/news";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => getAllNews(locale).map((n) => ({ locale, slug: n.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const post = getNews(locale, slug);
  if (!post) return {};
  return { title: post.meta.title, description: post.meta.excerpt, alternates: alternatesFor(locale, `/news/${slug}`), openGraph: { type: "article", title: post.meta.title, description: post.meta.excerpt, publishedTime: post.meta.date } };
}

export default async function NewsPost({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const post = getNews(locale, slug);
  if (!post) notFound();
  const t = await getTranslations("news");
  return (
    <article className="bg-white text-ink">
      <div className="container-k max-w-3xl py-20">
        <Link href="/news" className="text-brand hover:underline">← {t("back")}</Link>
        <p className="mt-8 text-sm text-black/60">{post.meta.date} · {post.meta.tag}</p>
        <h1 className="mt-3 text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight">{post.meta.title}</h1>
        <div className="mt-10 space-y-5 text-lg leading-relaxed [&_a]:text-brand [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_h2]:pt-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_code]:rounded [&_code]:bg-black/5 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.9em] [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-[#0e0e10] [&_pre]:p-5 [&_pre]:text-[15px] [&_pre]:text-[#bcbec4] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:w-full [&_table]:text-left [&_th]:border-b [&_th]:border-black/15 [&_th]:py-2 [&_td]:border-b [&_td]:border-black/10 [&_td]:py-2 [&_td]:pr-4">
          <MDXRemote source={post.content} />
        </div>
      </div>
    </article>
  );
}

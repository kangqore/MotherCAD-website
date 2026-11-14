import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getAllNews, getNews } from "@/lib/news";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => getAllNews(locale).map((n) => ({ locale, slug: n.slug })));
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
        <Link href="/" className="text-brand hover:underline">← {t("back")}</Link>
        <p className="mt-8 text-sm text-black/60">{post.meta.date} · {post.meta.tag}</p>
        <h1 className="mt-3 text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight">{post.meta.title}</h1>
        <div className="mt-10 space-y-5 text-lg leading-relaxed [&_a]:text-brand [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6">
          <MDXRemote source={post.content} />
        </div>
      </div>
    </article>
  );
}

import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";
import { routing } from "@/i18n/routing";
import { getAllNews } from "@/lib/news";

// Every page in every language, with its translations linked.
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/download", "/pricing", "/news", "/community", ...getAllNews("en").map((n) => `/news/${n.slug}`)];
  const news = new Map(getAllNews("en").map((n) => [`/news/${n.slug}`, n.date]));
  return pages.flatMap((page) =>
    routing.locales.map((locale) => ({
      url: `${brand.url}/${locale}${page}`,
      lastModified: news.get(page) ?? undefined,
      changeFrequency: page.startsWith("/news/") ? ("yearly" as const) : ("weekly" as const),
      priority: page === "" ? 1 : page.startsWith("/news/") ? 0.5 : 0.8,
      alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, `${brand.url}/${l}${page}`])) },
    })),
  );
}

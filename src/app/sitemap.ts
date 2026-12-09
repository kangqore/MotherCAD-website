import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";
import { getAllNews } from "@/lib/news";

// Built on every request, so a host's cached copy from an older build can never be served.
export const dynamic = "force-dynamic";

// Every page once (English and Hindi share each address).
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/about", "/download", "/pricing", "/docs", "/docs/faq", "/news", "/community", "/contact", ...getAllNews("en").map((n) => `/news/${n.slug}`)];
  const news = new Map(getAllNews("en").map((n) => [`/news/${n.slug}`, n.date]));
  // one address per page; the language is chosen by the visitor, not the URL
  return pages.map((page) => ({
    url: brand.url + page,
    lastModified: news.get(page) ?? undefined,
    changeFrequency: page.startsWith("/news/") ? ("yearly" as const) : ("weekly" as const),
    priority: page === "" ? 1 : page.startsWith("/news/") ? 0.5 : 0.8,
  }));
}

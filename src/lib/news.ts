import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export type NewsMeta = { slug: string; title: string; date: string; excerpt: string; tag: string };
const dir = (locale: string) => path.join(process.cwd(), "content", "news", locale);

function readDir(locale: string): NewsMeta[] {
  if (!fs.existsSync(dir(locale))) return [];
  return fs
    .readdirSync(dir(locale))
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => {
      const { data } = matter(fs.readFileSync(path.join(dir(locale), f), "utf8"));
      return { slug: f.replace(/\.mdx$/, ""), ...(data as Omit<NewsMeta, "slug">) };
    });
}

// Translated posts override English; untranslated posts fall back to English.
export function getAllNews(locale: string): NewsMeta[] {
  const map = new Map(readDir("en").map((n) => [n.slug, n]));
  if (locale !== "en") readDir(locale).forEach((n) => map.set(n.slug, n));
  return [...map.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getNews(locale: string, slug: string) {
  for (const l of [locale, "en"]) {
    const file = path.join(dir(l), `${slug}.mdx`);
    if (fs.existsSync(file)) {
      const { data, content } = matter(fs.readFileSync(file, "utf8"));
      return { meta: { slug, ...(data as Omit<NewsMeta, "slug">) }, content };
    }
  }
  return null;
}

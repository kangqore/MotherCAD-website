import fs from "node:fs";
import path from "node:path";

export type FaqSection = { section: string; items: [string, string][] };
/** The 100 common questions with answers from the user guide (content/docs/faq.json). */
export function getFaq(): FaqSection[] {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "docs", "faq.json"), "utf8"));
}
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

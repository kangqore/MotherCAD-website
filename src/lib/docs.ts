import fs from "node:fs";
import path from "node:path";

export type DocChapter = { id: string; title: string };

/**
 * The MotherCAD User Guide, the same file the app shows under Help (copied from the software repo's
 * app/help/guide.html). Inline colours and Qt resource paths are removed so the site's own styles apply.
 */
export function getGuide(): { html: string; chapters: DocChapter[] } {
  let html = fs.readFileSync(path.join(process.cwd(), "content", "docs", "guide.html"), "utf8");
  html = html.slice(html.indexOf("<body"), html.lastIndexOf("</body>")).replace(/^<body[^>]*>/, "");
  html = html
    .replace(/\sstyle="[^"]*"/g, "")
    .replace(/\s(width|cellpadding|cellspacing|border|align)="[^"]*"/g, "")
    .replace(/qrc:\/help\//g, "/docs/")
    .replace(/<a name="([^"]+)"><\/a>/g, '<span id="$1" class="docs-anchor"></span>')
    .replace(/<h1>[\s\S]*?<\/h1>/, "")                       // the page draws its own title
    .replace(/<h2>Contents<\/h2>\s*<ol>[\s\S]*?<\/ol>/, "")   // and its own contents list
    .replace(/<p><a href="#top">Back to contents<\/a><\/p>/g, "");
  const chapters: DocChapter[] = [];
  const re = /<span id="([^"]+)" class="docs-anchor"><\/span>\s*<h2>([^<]+)<\/h2>/g;
  for (let m; (m = re.exec(html)); ) if (m[1] !== "top") chapters.push({ id: m[1], title: m[2].replace(/&amp;/g, "&") });
  return { html, chapters };
}

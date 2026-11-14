import { useTranslations } from "next-intl";
import { Code2, Mail, MessageCircle, PlayCircle, Rss, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LogoMark } from "./Logo";

export default function Footer() {
  const t = useTranslations("footer");
  const links = t.raw("links") as string[];
  const social = [Code2, PlayCircle, Users, MessageCircle, Rss, Mail];
  return (
    <footer className="bg-footer py-20 text-white/85">
      <div className="container-k">
        <div className="flex flex-wrap items-center gap-6">
          <span className="text-lg">{t("stay")}</span>
          {social.map((Icon, i) => <a key={i} href="#" className="hover:text-white" aria-label="social link"><Icon size={26} /></a>)}
        </div>
        <ul className="mt-8 flex flex-wrap gap-y-2 text-lg">
          {links.map((l, i) => (
            <li key={l} className={i ? "border-l border-white/20 pl-4 ml-4" : ""}><Link href="/" className="hover:text-white">{l}</Link></li>
          ))}
        </ul>
        <div className="mt-20 flex items-center gap-3"><LogoMark className="h-10 w-10" /><span className="text-2xl font-semibold text-white">Cadcom</span></div>
        <p className="mt-4">{t("copy")} © {new Date().getFullYear()}</p>
      </div>
    </footer>
  );
}

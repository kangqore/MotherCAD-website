import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { brand, mail } from "@/lib/brand";
import Logo from "./Logo";

type Col = { title: string; links: [string, string][] };

// Simple social marks (outline style). Only profiles filled in at brand.social are shown.
const SOCIAL = [
  { key: "youtube", label: "YouTube", d: "M3 8.5a3 3 0 0 1 2.6-3C7.4 5.2 9.7 5 12 5s4.6.2 6.4.5a3 3 0 0 1 2.6 3v7a3 3 0 0 1-2.6 3c-1.8.3-4.1.5-6.4.5s-4.6-.2-6.4-.5a3 3 0 0 1-2.6-3zM10 9.2v5.6l4.8-2.8z" },
  { key: "facebook", label: "Facebook", d: "M14 8h2.5V4.5H14c-2.2 0-3.5 1.5-3.5 3.7V10H8v3.5h2.5V20H14v-6.5h2.4L17 10h-3V8.6c0-.4.3-.6.6-.6z" },
  { key: "linkedin", label: "LinkedIn", d: "M5 9h3v10H5zM6.5 4.5a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4zM10.5 9h2.9v1.4c.5-.9 1.6-1.6 3.1-1.6 3 0 3.5 2 3.5 4.5V19h-3v-5c0-1.2 0-2.6-1.6-2.6s-1.9 1.2-1.9 2.5V19h-3z" },
  { key: "instagram", label: "Instagram", d: "M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4zm4 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM17 6.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z" },
] as const;

// Footer link targets: page paths, or "mailto" / "mailto:sales" / "mailto:early" for email.
const MAIL: Record<string, string> = {
  mailto: mail("MotherCAD enquiry"),
  "mailto:sales": mail("MotherCAD sales enquiry"),
  "mailto:early": mail("MotherCAD early access"),
};

export default function Footer() {
  const t = useTranslations("footer");
  const cols = t.raw("cols") as Col[];
  const social = SOCIAL.filter((s) => brand.social[s.key]);
  const cls = "text-[17px] text-white/80 transition hover:text-[#9bbfff]";
  return (
    <footer className="relative overflow-hidden bg-[#050507] text-white">
      <div className="container-k relative z-10 pt-20">
        <div className="grid gap-14 lg:grid-cols-[1.1fr_1.9fr]">
          <div>
            <Logo />
            <p className="mt-8 text-[26px] font-medium leading-tight">{t("tagline")}</p>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-white/60">{t("about")}</p>
            <a href={MAIL.mailto} className="mt-6 inline-block text-[17px] text-[#9bbfff] hover:text-white">{brand.email}</a>
            {social.length > 0 && (
              <div className="mt-8 flex gap-3">
                {social.map((s) => (
                  <a key={s.key} href={brand.social[s.key]} aria-label={s.label} rel="noopener" className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 text-white/75 transition hover:border-[#7baaff] hover:text-white">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d={s.d} fillRule="evenodd" /></svg>
                  </a>
                ))}
              </div>
            )}
          </div>
          <div className="grid gap-10 sm:grid-cols-3">
            {cols.map((c) => (
              <div key={c.title}>
                <p className="font-mono text-[12px] uppercase tracking-[0.28em] text-white/50">{c.title}</p>
                <ul className="mt-6 space-y-4">
                  {c.links.map(([label, href]) => (
                    <li key={label}>
                      {MAIL[href] ? <a href={MAIL[href]} className={cls}>{label}</a> : <Link href={href} className={cls}>{label}</Link>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-20 border-t border-white/10 py-8">
          <p className="text-[15px] text-white/50">{t("copy")}</p>
        </div>
      </div>
      {/* giant outlined wordmark */}
      <div className="pointer-events-none relative -mt-2 select-none overflow-hidden" aria-hidden>
        <p className="footer-giant translate-y-[18%] text-center font-semibold leading-none">MOTHERCAD</p>
      </div>
    </footer>
  );
}

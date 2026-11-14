import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

type Col = { title: string; links: [string, string][] };

// Simple social marks (outline style, links to Cadcom's own channels)
const SOCIAL = [
  { label: "YouTube", d: "M3 8.5a3 3 0 0 1 2.6-3C7.4 5.2 9.7 5 12 5s4.6.2 6.4.5a3 3 0 0 1 2.6 3v7a3 3 0 0 1-2.6 3c-1.8.3-4.1.5-6.4.5s-4.6-.2-6.4-.5a3 3 0 0 1-2.6-3zM10 9.2v5.6l4.8-2.8z" },
  { label: "Facebook", d: "M14 8h2.5V4.5H14c-2.2 0-3.5 1.5-3.5 3.7V10H8v3.5h2.5V20H14v-6.5h2.4L17 10h-3V8.6c0-.4.3-.6.6-.6z" },
  { label: "LinkedIn", d: "M5 9h3v10H5zM6.5 4.5a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4zM10.5 9h2.9v1.4c.5-.9 1.6-1.6 3.1-1.6 3 0 3.5 2 3.5 4.5V19h-3v-5c0-1.2 0-2.6-1.6-2.6s-1.9 1.2-1.9 2.5V19h-3z" },
  { label: "Instagram", d: "M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4zm4 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM17 6.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z" },
];
const PAYMENTS = ["UPI", "RuPay", "VISA", "Mastercard", "AMEX", "PayPal", "NetBanking"];

export default function Footer() {
  const t = useTranslations("footer");
  const cols = t.raw("cols") as Col[];
  const legal = t.raw("legal") as string[];
  return (
    <footer className="relative overflow-hidden bg-[#050507] text-white">
      <div className="container-k relative z-10 pt-20">
        <div className="grid gap-14 lg:grid-cols-[1.1fr_1.9fr]">
          <div>
            <Image src="/brand/cadcom-wordmark.png" alt="Cadcom" width={464} height={96} className="h-10 w-auto" />
            <p className="mt-8 text-[26px] font-medium leading-tight">{t("tagline")}</p>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-white/60">{t("about")}</p>
            <div className="mt-8 flex gap-3">
              {SOCIAL.map((s) => (
                <a key={s.label} href="#" aria-label={s.label} className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 text-white/75 transition hover:border-[#9b7bff] hover:text-white">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d={s.d} fillRule="evenodd" /></svg>
                </a>
              ))}
            </div>
          </div>
          <div className="grid gap-10 sm:grid-cols-3">
            {cols.map((c) => (
              <div key={c.title}>
                <p className="font-mono text-[12px] uppercase tracking-[0.28em] text-white/50">{c.title}</p>
                <ul className="mt-6 space-y-4">
                  {c.links.map(([label, href]) => (
                    <li key={label}><Link href={href} className="text-[17px] text-white/80 transition hover:text-[#b49bff]">{label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-20 flex flex-col gap-6 border-t border-white/10 py-8 xl:flex-row xl:items-center xl:justify-between">
          <p className="whitespace-nowrap text-[15px] text-white/50">{t("copy")}</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 whitespace-nowrap text-[15px] text-white/55">
            {legal.map((l) => <li key={l}><Link href="/" className="hover:text-white">{l}</Link></li>)}
          </ul>
          <ul className="flex flex-wrap gap-1.5 xl:max-w-[420px] xl:justify-end" aria-label="Accepted payment methods">
            {PAYMENTS.map((p) => (
              <li key={p} className="rounded-md border border-white/12 bg-white/[.04] px-2.5 py-1.5 text-[11px] font-semibold tracking-wide text-white/70">{p}</li>
            ))}
          </ul>
        </div>
      </div>
      {/* giant outlined wordmark */}
      <div className="pointer-events-none relative -mt-2 select-none overflow-hidden" aria-hidden>
        <p className="footer-giant translate-y-[18%] text-center font-semibold leading-none">CADCOM</p>
      </div>
    </footer>
  );
}

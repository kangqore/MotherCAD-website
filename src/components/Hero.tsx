import { useTranslations } from "next-intl";
import Image from "next/image";
import { ArrowRight, Cpu, Layers, ScanLine, Zap } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LogoMark } from "./Logo";

export default function Hero() {
  const t = useTranslations("hero");
  const cards = [
    { k: "marking", icon: ScanLine, href: "/#solutions" },
    { k: "engraving", icon: Layers, href: "/#solutions" },
    { k: "fiber", icon: Zap, href: "/#hardware" },
    { k: "automation", icon: Cpu, href: "/#solutions" },
  ] as const;

  return (
    <section id="solutions" className="container-k grid gap-12 pb-[68px] pt-14 md:pt-[72px] lg:grid-cols-[1fr_428px] lg:gap-6">
      <div className="pt-2">
        <h1 className="-ml-[0.055em] text-[clamp(3.2rem,8.2vw,8.6rem)] leading-[1] tracking-[-0.035em]">Mother<span className="text-[#38bdf8]">CAD</span></h1>
        <p className="mt-3 text-[clamp(1.6rem,2.9vw,2.65rem)] leading-tight">{t("tagline")}</p>
        {/* Kotlin-style "Developed by [mark] WORDMARK" line */}
        <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[22px] font-medium text-white">
          {t("byPre") && <span>{t("byPre")}</span>}
          <a href="#" aria-label="Kangqore" className="flex items-center gap-2.5">
            <Image src="/brand/kangqore-mark.png" alt="" width={192} height={256} className="h-7 w-auto" />
            <span>Kangqore</span>
          </a>
          {t("byPost") && <span>{t("byPost")}</span>}
        </p>
        <Link href="/download" className="btn btn-logo mt-11 !px-8 !py-[13px] !text-[21px]">{t("cta")}</Link>
      </div>

      <div className="flex flex-col gap-2">
        {cards.map(({ k, icon: Icon, href }) => (
          <Link key={k} href={href} className="group flex items-center gap-6 rounded-xl bg-black/40 px-7 py-[22px] ring-1 ring-white/10 backdrop-blur-md transition hover:bg-black/55 hover:ring-white/25">
            <Icon size={42} strokeWidth={1.1} className="text-white/85" />
            <span className="flex-1 text-[17px]">{t(`cards.${k}`)}</span>
            <ArrowRight className="transition group-hover:translate-x-1" />
          </Link>
        ))}
        <Link href="/#why" className="group flex items-center gap-6 rounded-xl bg-white/[.12] px-7 py-[22px] ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/20 hover:ring-white/40">
          <LogoMark className="h-[42px] w-[42px]" />
          <span className="flex-1 text-[17px]">{t("cards.tour")}</span>
          <ArrowRight className="transition group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}

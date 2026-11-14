import { useTranslations } from "next-intl";
import Image from "next/image";
import { ArrowRight, Cpu, Layers, ScanLine, Zap } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { brand } from "@/lib/brand";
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
        <h1 className="-ml-[0.055em] text-[clamp(4rem,10vw,9.4rem)] leading-[1] tracking-[-0.035em]">{brand.name}</h1>
        <p className="mt-3 text-[clamp(1.6rem,2.9vw,2.65rem)] leading-tight">{t("tagline")}</p>
        {/* Kotlin-style "Developed by [mark] WORDMARK" line */}
        <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[22px] font-medium text-white">
          {t("byPre") && <span>{t("byPre")}</span>}
          <a href="#" aria-label="Kangqore" className="flex items-center gap-3">
            <Image src="/brand/kangqore-mark.png" alt="" width={192} height={256} className="h-10 w-auto" />
            <span className="text-[30px] font-extrabold uppercase leading-none tracking-[-0.02em]">Kangqore</span>
          </a>
          {t("byPost") && <span>{t("byPost")}</span>}
        </p>
        <Link href="/download" className="btn btn-brand mt-11 !px-8 !py-[13px] !text-[21px]">{t("cta")}</Link>
      </div>

      <div className="flex flex-col gap-2">
        {cards.map(({ k, icon: Icon, href }) => (
          <Link key={k} href={href} className="group flex items-center gap-6 rounded-xl bg-[#150d5c]/55 px-7 py-[22px] backdrop-blur-[3px] transition hover:bg-[#22149a]/70">
            <Icon size={42} strokeWidth={1.1} className="text-white/85" />
            <span className="flex-1 text-[17px]">{t(`cards.${k}`)}</span>
            <ArrowRight className="transition group-hover:translate-x-1" />
          </Link>
        ))}
        <Link href="/#why" className="group flex items-center gap-6 rounded-xl bg-[#6a45f0]/55 px-7 py-[22px] backdrop-blur-[3px] transition hover:bg-[#7f52ff]/80">
          <LogoMark className="h-[42px] w-[42px]" />
          <span className="flex-1 text-[17px]">{t("cards.tour")}</span>
          <ArrowRight className="transition group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}

import { useTranslations } from "next-intl";
import Image from "next/image";
import { ArrowRight, Cpu, Layers, ScanLine, Zap } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LogoMark } from "./Logo";
import { hasDownloads } from "@/lib/brand";

export default function Hero() {
  const t = useTranslations("hero");
  const cards = [
    { k: "marking", icon: ScanLine, href: "/#story" },
    { k: "engraving", icon: Layers, href: "/#story" },
    { k: "fiber", icon: Zap, href: "/#hardware" },
    { k: "automation", icon: Cpu, href: "/#story" },
  ] as const;

  return (
    <section id="solutions" className="container-k grid [--hero-title:clamp(3.2rem,8.2vw,8.6rem)] gap-12 pb-[68px] pt-14 md:pt-[72px] lg:grid-cols-[1fr_300px] lg:gap-6">
      <div className="pt-2">
        <h1 className="-ml-[0.055em] text-[length:var(--hero-title)] leading-[1] tracking-[-0.035em]">Mother<span className="text-[#38bdf8]">CAD</span></h1>
        <p className="mt-3 text-[clamp(1.6rem,2.9vw,2.65rem)] leading-tight">{t("tagline")}</p>
        <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[17.6px] font-medium text-white">
          {t("byPre") && <span>{t("byPre")}</span>}
          <span className="flex items-center gap-2">
            <Image src="/brand/kangqore-mark.png" alt="" width={192} height={256} className="h-[22px] w-auto" />
            <span>Kangqore</span>
          </span>
          {t("byPost") && <span>{t("byPost")}</span>}
        </p>
        <Link href="/download" className="btn btn-logo mt-11 !px-8 !py-[13px] !text-[16.8px]">{hasDownloads ? t("cta") : t("ctaEarly")}</Link>
      </div>

      {/* Side by side, the first card's top lines up with the top of the "MotherCAD" letters: the title column's 0.5 rem
          padding plus where Archivo's tallest letters start, 0.157 of the title size below its line top. From 1280 px,
          where the 3D machine shows, the column keeps the hero 462 px tall so the machine and its "Live" label stay
          clear of the box below. */}
      <div className="flex flex-col gap-2 lg:pt-[calc(0.5rem_+_0.157*var(--hero-title))] xl:min-h-[462px]">
        {cards.map(({ k, icon: Icon, href }) => (
          <Link key={k} href={href} className="group flex items-center gap-4 rounded-xl bg-black/40 px-5 py-[16.4px] ring-1 ring-white/10 backdrop-blur-md transition hover:bg-black/55 hover:ring-white/25">
            <Icon size={36} strokeWidth={1.1} className="text-white/85" />
            <span className="flex-1 text-[16px]">{t(`cards.${k}`)}</span>
            <ArrowRight size={20} className="transition group-hover:translate-x-1" />
          </Link>
        ))}
        <Link href="/#why" className="group flex items-center gap-4 rounded-xl bg-white/[.12] px-5 py-[16.4px] ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/20 hover:ring-white/40">
          <LogoMark className="h-9 w-9" />
          <span className="flex-1 text-[16px]">{t("cards.tour")}</span>
          <ArrowRight size={20} className="transition group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}

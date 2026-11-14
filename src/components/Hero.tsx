import { useTranslations } from "next-intl";
import { ArrowRight, Boxes, Cpu, Layers, ScanLine, Zap } from "lucide-react";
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
    <section id="solutions" className="container-k grid min-h-[640px] gap-12 py-20 md:py-24 lg:grid-cols-[1fr_520px] lg:items-center">
      <div>
        <h1 className="text-[clamp(4rem,11vw,9.5rem)] font-semibold leading-[.95] tracking-[-0.04em]">{brand.name}</h1>
        <p className="mt-8 text-[clamp(1.6rem,3vw,3rem)] font-light">{t("tagline")}</p>
        <p className="mt-6 flex flex-wrap items-center gap-2 text-lg text-white/90">
          {t("by")} <Boxes size={22} className="text-brand-light" /> <b className="font-semibold">{t("byWho")}</b>
        </p>
        <Link href="/download" className="btn btn-brand mt-10 !text-xl">{t("cta")}</Link>
      </div>

      <div className="flex flex-col gap-2">
        {cards.map(({ k, icon: Icon, href }) => (
          <Link key={k} href={href} className="group flex items-center gap-6 rounded-xl bg-[#1d1660]/70 px-8 py-7 backdrop-blur transition hover:bg-[#2b1f8a]/80">
            <Icon size={40} strokeWidth={1.2} className="text-white/85" />
            <span className="flex-1 text-lg">{t(`cards.${k}`)}</span>
            <ArrowRight className="transition group-hover:translate-x-1" />
          </Link>
        ))}
        <Link href="/#why" className="group flex items-center gap-6 rounded-xl bg-[#6d3df5]/70 px-8 py-7 backdrop-blur transition hover:bg-[#7f52ff]/85">
          <LogoMark className="h-10 w-10" />
          <span className="flex-1 text-lg">{t("cards.tour")}</span>
          <ArrowRight className="transition group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}

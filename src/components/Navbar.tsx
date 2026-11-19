"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Globe, Menu, Search, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import Logo from "./Logo";
import SoundToggle from "./SoundToggle";

export default function Navbar() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const other = locale === "en" ? "hi" : "en";

  const items = [
    { label: t("solutions"), href: "/#solutions", drop: true },
    { label: t("cases"), href: "/#cases" },
    { label: t("docs"), href: "/#docs", drop: true },
    { label: t("hardware"), href: "/#hardware" },
    { label: t("community"), href: "/#community", wide: true },
    { label: t("pricing"), href: "/pricing" },
    { label: t("download"), href: "/download" },
  ];

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-[62px] bg-[#19191c]">
      <div className="flex h-full items-center justify-between px-4 md:px-7">
        <Link href="/" aria-label="MotherCAD home"><Logo /></Link>

        <nav className="hidden items-center gap-5 xl:ml-6 xl:flex 2xl:gap-6">
          {items.map((i) => (
            <Link key={i.label} href={i.href} className={`${i.wide ? "hidden 2xl:flex" : "flex"} items-center gap-1.5 whitespace-nowrap text-[17px] text-white/85 transition hover:text-white`}>
              {i.label}{i.drop && <ChevronDown size={20} strokeWidth={1.75} />}
            </Link>
          ))}
          <Link href={pathname} locale={other} className="flex items-center gap-1.5 text-[17px] text-white/85 hover:text-white" aria-label="Change language">
            <Globe size={18} /> {other === "hi" ? "हिन्दी" : "English"}
          </Link>
          <SoundToggle />
          <button aria-label="Search" className="hidden 2xl:block text-white/80 hover:text-white"><Search size={24} strokeWidth={1.75} /></button>
          <Link href="/download" className="btn btn-brand whitespace-nowrap !px-5 xl:!px-8 !py-[9px] !text-[16px] xl:!text-[17px]">{t("getStarted")}</Link>
        </nav>

        <div className="flex items-center gap-3 xl:hidden"><SoundToggle className="!px-3" />
        <button className="text-white" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X /> : <Menu />}
        </button></div>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-[#19191c] px-4 pb-6 xl:hidden">
          {items.map((i) => (
            <Link key={i.label} href={i.href} onClick={() => setOpen(false)} className="block py-3 text-white/85">{i.label}</Link>
          ))}
          <Link href={pathname} locale={other} className="flex items-center gap-2 py-3 text-white/85"><Globe size={18} /> {other === "hi" ? "हिन्दी" : "English"}</Link>
          <Link href="/download" className="btn btn-brand mt-3 w-full justify-center">{t("getStarted")}</Link>
        </div>
      )}
    </header>
  );
}

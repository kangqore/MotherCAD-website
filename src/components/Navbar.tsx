"use client";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Globe, Menu, User, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import Logo from "./Logo";
import { currentSession } from "@/lib/auth";

export default function Navbar() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const other = locale === "en" ? "hi" : "en";
  // signed in → "Profile" (with an icon) instead of "Log in"; re-checked on every page change
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const check = () => currentSession().then((s) => setSignedIn(!!s));
    check();
    window.addEventListener("mothercad-auth", check);
    return () => window.removeEventListener("mothercad-auth", check);
  }, [pathname]);
  const account = signedIn ? <><User size={17} /> {t("profile")}</> : t("login");

  const items = [
    { label: t("about"), href: "/about" },
    { label: t("features"), href: "/#story" },
    { label: t("pricing"), href: "/pricing" },
    { label: t("docs"), href: "/docs" },
    { label: t("news"), href: "/news" },
    { label: t("community"), href: "/community" },
  ];
  const contact = "/contact";  // the contact page: every way to reach us (email, sales, factory pilot)

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-[62px] bg-[#19191c]">
      <div className="flex h-full items-center justify-between px-4 md:px-7">
        <Link href="/" aria-label="MotherCAD home"><Logo /></Link>

        <nav className="hidden items-center gap-6 xl:ml-6 xl:flex">
          {items.map((i) => (
            <Link key={i.label} href={i.href} className="whitespace-nowrap text-[17px] text-white/85 transition hover:text-white">{i.label}</Link>
          ))}
          <Link href={contact} className="whitespace-nowrap text-[17px] text-white/85 transition hover:text-white">{t("contact")}</Link>
          <Link href={pathname} locale={other} className="flex items-center gap-1.5 text-[17px] text-white/85 hover:text-white" aria-label={t("language")}>
            <Globe size={18} /> {other === "hi" ? "हिन्दी" : "English"}
          </Link>
          <Link href="/account" className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/25 px-5 py-[7px] text-[16px] text-white/85 transition hover:border-white/50 hover:text-white">{account}</Link>
          <Link href="/download" className="btn btn-logo whitespace-nowrap !px-5 !py-[8px] !text-[16px]">{t("getStarted")}</Link>
        </nav>

        <div className="flex items-center gap-3 xl:hidden">
          <Link href="/account" className="flex items-center gap-1 rounded-full border border-white/25 px-3 py-[5px] text-[14px] text-white/85">{account}</Link>
          <button className="text-white" onClick={() => setOpen(!open)} aria-label={t("menu")} aria-expanded={open}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-[#19191c] px-4 pb-6 xl:hidden">
          {items.map((i) => (
            <Link key={i.label} href={i.href} onClick={() => setOpen(false)} className="block py-3 text-white/85">{i.label}</Link>
          ))}
          <Link href={contact} onClick={() => setOpen(false)} className="block py-3 text-white/85">{t("contact")}</Link>
          <Link href={pathname} locale={other} className="flex items-center gap-2 py-3 text-white/85"><Globe size={18} /> {other === "hi" ? "हिन्दी" : "English"}</Link>
          <Link href="/download" className="btn btn-logo mt-3 w-full justify-center">{t("getStarted")}</Link>
        </div>
      )}
    </header>
  );
}

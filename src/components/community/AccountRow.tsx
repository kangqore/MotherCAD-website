"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { LogOut, MoreHorizontal, Settings, User } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { signOut, type Session } from "@/lib/auth";
import { Avatar } from "./bits";

/** "@demo" from demo@mothercad.com: a short handle shown under the name, like X */
export const handleOf = (email: string) => "@" + (email.split("@")[0] || "member").toLowerCase().replace(/[^a-z0-9._-]/g, "");

/** X-style account row at the bottom of the sidebar: avatar, bold name, grey @handle and a ⋯ menu. */
export default function AccountRow({ session, name, onProfile, onLogin }: {
  session: Session | null | undefined; name: string; onProfile: () => void; onLogin: () => void;
}) {
  const t = useTranslations("community");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);

  if (session === undefined) return null; // still checking
  if (session === null) {
    return (
      <button onClick={onLogin} className="flex w-full items-center gap-3 rounded-full p-3 text-left transition hover:bg-white/[.06]">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10"><User size={20} /></span>
        <span className="font-semibold">{t("login")}</span>
      </button>
    );
  }

  const handle = handleOf(session.email);
  return (
    <div ref={box} className="relative">
      {open && (
        <div className="absolute bottom-full left-0 mb-2 w-full min-w-[240px] overflow-hidden rounded-2xl bg-[#121317] py-2 shadow-[0_10px_40px_rgba(0,0,0,.8)] ring-1 ring-white/15">
          <button onClick={() => { setOpen(false); onProfile(); }} className="flex w-full items-center gap-3 px-4 py-3 text-left font-semibold hover:bg-white/[.06]"><User size={18} /> {t("viewProfile")}</button>
          <Link href="/account" className="flex w-full items-center gap-3 px-4 py-3 font-semibold hover:bg-white/[.06]"><Settings size={18} /> {t("account")}</Link>
          <button onClick={async () => { setOpen(false); await signOut(session); location.reload(); }} className="flex w-full items-center gap-3 px-4 py-3 text-left font-semibold hover:bg-white/[.06]">
            <LogOut size={18} /> {t("logoutAs", { handle })}
          </button>
        </div>
      )}
      <button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-full p-3 text-left transition hover:bg-white/[.06]">
        <Avatar name={name || session.email} size={40} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate font-bold">{name || session.email}</span>
          <span className="block truncate text-white/50">{handle}</span>
        </span>
        <MoreHorizontal size={20} className="shrink-0 text-white/80" />
      </button>
    </div>
  );
}

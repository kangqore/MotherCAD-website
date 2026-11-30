"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import type { Session } from "@/lib/auth";
import { createGroup, slugify, validSlug } from "@/lib/community";
import { field } from "./bits";

/** "Start a community" window: name, its c/address (filled in from the name), and what it's about. */
export default function StartCommunity({ session, onClose }: { session: Session; onClose: () => void }) {
  const t = useTranslations("community.groups");
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 3) return setErr(t("needName"));
    if (!validSlug(slug)) return setErr(t("badSlug"));
    setBusy(true); setErr("");
    try {
      const g = await createGroup(session, { slug, name, description: about });
      router.push(`/community/c/${g.slug}`);
      onClose();
    } catch (x) {
      const m = (x as Error).message;
      setErr(/duplicate|unique|already exists|23505/i.test(m) ? t("taken", { slug }) : m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="start-title" noValidate
        className="relative w-full max-w-lg rounded-3xl bg-[#121317] p-7 shadow-[0_40px_80px_-20px_rgba(0,0,0,.9)] ring-1 ring-white/10 sm:p-9">
        <button type="button" onClick={onClose} aria-label={t("close")} className="absolute right-5 top-5 rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white"><X size={20} /></button>
        <h2 id="start-title" className="text-2xl font-semibold">{t("startTitle")}</h2>
        <p className="mt-1 text-[15px] text-white/55">{t("startSub")}</p>

        <label className="mt-6 block text-[14px] text-white/60">{t("name")}</label>
        <input autoFocus className={`${field} mt-1.5`} maxLength={60} placeholder={t("namePh")} value={name}
          onChange={(e) => { setName(e.target.value); if (!slugEdited) setSlug(slugify(e.target.value)); setErr(""); }} />

        <label className="mt-4 block text-[14px] text-white/60">{t("address")}</label>
        <div className="mt-1.5 flex items-center rounded-xl border border-white/15 bg-[#1a1c21] pl-4 focus-within:border-[#489ff1] focus-within:ring-2 focus-within:ring-[#489ff1]/30">
          <span className="text-white/45">c/</span>
          <input className="w-full bg-transparent px-1 py-3 text-[16px] text-white outline-none" maxLength={30} value={slug}
            onChange={(e) => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); setSlugEdited(true); setErr(""); }} />
        </div>
        <p className="mt-1 text-[13px] text-white/40">{t("slugHint")}</p>

        <label className="mt-4 block text-[14px] text-white/60">{t("about")}</label>
        <textarea rows={3} maxLength={300} className={`${field} mt-1.5 resize-none`} placeholder={t("aboutPh")} value={about} onChange={(e) => setAbout(e.target.value)} />
        <p className="mt-1 text-right text-[13px] text-white/40">{about.length}/300</p>

        {err && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
        <button type="submit" disabled={busy} className="btn btn-logo mt-5 w-full justify-center disabled:opacity-50">{busy ? t("creating") : t("create")}</button>
      </form>
    </div>
  );
}

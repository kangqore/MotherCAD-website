"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Session } from "@/lib/auth";
import { createPost, tagsFrom, TOPIC_TYPES, type Post, type TopicType } from "@/lib/community";
import { Avatar, field, TYPE_META } from "./bits";

const SHORT = 280; // X-style posts stay short; questions and reports can be long

/** X-style box at the top of the feed: a quick post, or a titled question / problem / feature / feedback. */
export default function Composer({ session, name, type, setType, prefill, onPosted }: {
  session: Session | null | undefined; name: string; type: TopicType; setType: (t: TopicType) => void;
  prefill?: { title?: string; body?: string }; onPosted: (p: Post) => void;
}) {
  const t = useTranslations("community");
  const [title, setTitle] = useState(prefill?.title?.replace(/^(Problem|Feature|Feedback):\s*$/i, "") ?? "");
  const [body, setBody] = useState(prefill?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const short = type === "post";
  const left = SHORT - body.length;
  const tags = tagsFrom(body);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    if (!short && title.trim().length < 3) return setErr(t("needTitle"));
    if (body.trim().length < (short ? 1 : 10)) return setErr(short ? t("needText") : t("needBody"));
    if (short && left < 0) return setErr(t("tooLong", { n: SHORT }));
    setBusy(true); setErr("");
    try {
      onPosted(await createPost(session, { type, title, body, tags }));
      setTitle(""); setBody("");
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (session === null) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#2e67f0]/15 to-[#62d4f5]/5 p-5 ring-1 ring-[#489ff1]/25">
        <p className="text-white/80">{t("loginToPost")}</p>
        <Link href="/account?next=%2Fcommunity" className="btn btn-logo !py-2.5 !text-[16px]">{t("login")}</Link>
      </div>
    );
  }

  return (
    <form id="composer" onSubmit={submit} className="rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/10 sm:p-5">
      <div className="flex flex-wrap gap-1.5">
        {TOPIC_TYPES.map((k) => {
          const { Icon } = TYPE_META[k];
          return (
            <button key={k} type="button" onClick={() => { setType(k); setErr(""); }} aria-pressed={type === k}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] transition ${type === k ? "bg-gradient-to-r from-[#2e67f0] to-[#62d4f5] text-white" : "text-white/60 ring-1 ring-white/10 hover:text-white"}`}>
              <Icon size={15} /> {t(`badge.${k}`)}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex gap-3">
        <Avatar name={name} size={40} />
        <div className="min-w-0 flex-1 space-y-3">
          {!short && <input className={field} placeholder={t(`titlePh.${type}`)} value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setErr(""); }} />}
          <textarea rows={short ? 2 : 5} placeholder={t(`bodyPh.${type}`)} value={body} onChange={(e) => { setBody(e.target.value); setErr(""); }}
            className={`${field} resize-y ${short ? "border-transparent bg-transparent px-1 text-[19px] focus:ring-0" : ""}`} />
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">{tags.map((g) => <span key={g} className="rounded-full bg-[#2e67f0]/15 px-2.5 py-0.5 text-[13px] text-[#7fc4ff]">#{g}</span>)}</div>
          )}
        </div>
      </div>
      {err && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2.5 text-[14px] text-red-300">{err}</p>}
      <div className="mt-3 flex items-center justify-end gap-4 border-t border-white/10 pt-3">
        <span className="mr-auto text-[13px] text-white/40">{t("tagHint")}</span>
        {short && <span className={`text-[13px] tabular-nums ${left < 0 ? "text-red-400" : left < 20 ? "text-amber-300" : "text-white/40"}`}>{left}</span>}
        <button type="submit" disabled={busy || !session} className="btn btn-logo !px-6 !py-2 !text-[16px] disabled:opacity-50">{busy ? t("posting") : t(`postBtn.${type}`)}</button>
      </div>
    </form>
  );
}

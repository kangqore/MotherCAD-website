"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Session } from "@/lib/auth";
import { createPost, mediaKind, tagsFrom, TOPIC_TYPES, uploadMedia, type Media, type Post, type TopicType } from "@/lib/community";
import { Avatar, field, PhotoIcon, SmileyIcon, TYPE_META } from "./bits";

const SHORT = 280; // X-style posts stay short; questions and reports can be long

// a small emoji palette that fits a workshop: no library, no network
const EMOJI = ["😀", "😂", "😍", "🤩", "😎", "🤔", "😮", "😅", "🙏", "👏", "👍", "👎", "🙌", "💪", "🔥", "✨",
  "⚡", "💡", "🎯", "✅", "❌", "⚠️", "❓", "❗", "🚀", "🛠️", "🔧", "⚙️", "🔩", "📐", "📏", "🖨️",
  "💻", "🖥️", "📷", "🎥", "🏭", "🔦", "💎", "💍", "🥇", "🏆", "❤️", "💙", "🎉", "📦", "🇮🇳", "👋"];

type Pending = { id: string; kind: Media["kind"]; preview: string; media?: Media; failed?: boolean };

/** X-style box at the top of the feed: a quick post, or a titled question / problem / feature / feedback. */
export default function Composer({ session, name, type, setType, prefill, onPosted, groupId, avatar }: {
  session: Session | null | undefined; name: string; type: TopicType; setType: (t: TopicType) => void;
  prefill?: { title?: string; body?: string }; onPosted: (p: Post) => void; groupId?: string; avatar?: string | null;
}) {
  const t = useTranslations("community");
  const [title, setTitle] = useState(prefill?.title?.replace(/^(Problem|Feature|Feedback):\s*$/i, "") ?? "");
  const [body, setBody] = useState(prefill?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [files, setFiles] = useState<Pending[]>([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const uploading = files.some((f) => !f.media && !f.failed);

  // close the emoji palette when clicking elsewhere
  useEffect(() => {
    if (!emojiOpen) return;
    const off = (e: MouseEvent) => { if (!emojiRef.current?.contains(e.target as Node)) setEmojiOpen(false); };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [emojiOpen]);
  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  function insertEmoji(e: string) {
    const el = textRef.current;
    const at = el ? el.selectionStart : body.length, end = el ? el.selectionEnd : body.length;
    setBody(body.slice(0, at) + e + body.slice(end));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + e.length, at + e.length); });
  }

  // pick up to 4 pictures, or 1 video; each uploads straight away with a preview
  async function addFiles(list: FileList | null) {
    if (!list || !session) return;
    setErr("");
    const picked = [...list];
    const hasVideo = files.some((f) => f.kind === "video") || picked.some((f) => mediaKind(f) === "video");
    if (picked.some((f) => !mediaKind(f))) return setErr(t("media.unsupported"));
    if (hasVideo && files.length + picked.length > 1) return setErr(t("media.oneVideo"));
    if (files.length + picked.length > 4) return setErr(t("media.max"));
    const items: Pending[] = picked.map((f) => ({ id: crypto.randomUUID(), kind: mediaKind(f)!, preview: URL.createObjectURL(f) }));
    setFiles((x) => [...x, ...items]);
    await Promise.all(picked.map(async (f, i) => {
      try {
        const m = await uploadMedia(session, f);
        setFiles((x) => x.map((y) => (y.id === items[i].id ? { ...y, media: m } : y)));
      } catch (x) {
        setFiles((xs) => xs.map((y) => (y.id === items[i].id ? { ...y, failed: true } : y)));
        setErr(t(`media.${(x as Error).message === "tooBig" ? "tooBig" : "failed"}`));
      }
    }));
  }
  const short = type === "post";
  const left = SHORT - body.length;
  const tags = tagsFrom(body);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    if (!short && title.trim().length < 3) return setErr(t("needTitle"));
    const media = files.flatMap((f) => (f.media ? [f.media] : []));
    if (uploading) return setErr(t("media.wait"));
    if (body.trim().length < (short ? (media.length ? 0 : 1) : 10)) return setErr(short ? t("needText") : t("needBody"));
    if (short && left < 0) return setErr(t("tooLong", { n: SHORT }));
    setBusy(true); setErr("");
    try {
      onPosted(await createPost(session, { type, title, body: body.trim() || "📷", tags, media, groupId }));
      setTitle(""); setBody(""); setFiles([]);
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
        <Avatar name={name} url={avatar} size={40} />
        <div className="min-w-0 flex-1 space-y-3">
          {!short && <input className={field} placeholder={t(`titlePh.${type}`)} value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setErr(""); }} />}
          <textarea ref={textRef} rows={short ? 2 : 5} placeholder={t(`bodyPh.${type}`)} value={body} onChange={(e) => { setBody(e.target.value); setErr(""); }}
            className={`${field} resize-y ${short ? "border-transparent bg-transparent px-1 text-[19px] focus:ring-0" : ""}`} />
          {files.length > 0 && (
            <div className={`grid gap-2 ${files.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
              {files.map((f) => (
                <div key={f.id} className="relative overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
                  {f.kind === "video"
                    ? <video src={f.preview} className="max-h-72 w-full object-cover" muted playsInline controls />
                    // eslint-disable-next-line @next/next/no-img-element -- local previews / uploaded files, not optimisable
                    : <img src={f.preview} alt="" className="max-h-72 w-full object-cover" />}
                  {!f.media && !f.failed && <span className="absolute inset-0 flex items-center justify-center bg-black/50"><Loader2 className="animate-spin" /></span>}
                  {f.failed && <span className="absolute inset-0 flex items-center justify-center bg-red-900/60 text-[13px]">{t("media.failedShort")}</span>}
                  <button type="button" onClick={() => setFiles((x) => x.filter((y) => y.id !== f.id))} aria-label={t("media.remove")}
                    className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white hover:bg-black"><X size={15} /></button>
                </div>
              ))}
            </div>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">{tags.map((g) => <span key={g} className="rounded-full bg-[#2e67f0]/15 px-2.5 py-0.5 text-[13px] text-[#7fc4ff]">#{g}</span>)}</div>
          )}
        </div>
      </div>
      {err && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2.5 text-[14px] text-red-300">{err}</p>}
      <div className="mt-3 flex items-center justify-end gap-4 border-t border-white/10 pt-3">
        <div className="relative mr-auto flex items-center gap-1" ref={emojiRef}>
          <input ref={fileInput} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          <button type="button" onClick={() => fileInput.current?.click()} aria-label={t("media.add")} title={t("media.add")}
            className="rounded-full p-1.5 transition hover:scale-110 hover:bg-white/[.08]"><PhotoIcon size={26} /></button>
          <button type="button" onClick={() => setEmojiOpen(!emojiOpen)} aria-label={t("media.emoji")} title={t("media.emoji")} aria-expanded={emojiOpen}
            className="rounded-full p-1.5 transition hover:scale-110 hover:bg-white/[.08]"><SmileyIcon size={26} /></button>
          {emojiOpen && (
            <div className="absolute bottom-12 left-0 z-30 grid w-[300px] grid-cols-8 gap-0.5 rounded-2xl bg-[#1a1c21] p-2 shadow-2xl ring-1 ring-white/15">
              {EMOJI.map((e) => (
                <button key={e} type="button" onClick={() => insertEmoji(e)} className="rounded-lg p-1.5 text-[20px] leading-none hover:bg-white/10">{e}</button>
              ))}
            </div>
          )}
          <span className="ml-2 hidden text-[13px] text-white/40 sm:inline">{t("tagHint")}</span>
        </div>
        {short && <span className={`text-[13px] tabular-nums ${left < 0 ? "text-red-400" : left < 20 ? "text-amber-300" : "text-white/40"}`}>{left}</span>}
        <button type="submit" disabled={busy || uploading || !session} className="btn btn-logo !px-6 !py-2 !text-[16px] disabled:opacity-50">{busy ? t("posting") : t(`postBtn.${type}`)}</button>
      </div>
    </form>
  );
}

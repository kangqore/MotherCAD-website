"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, CheckCircle2, Trash2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { acceptReply, getPublicProfiles, type PublicProfile, ago, createReply, deletePost, deleteReply, getPost, isMine, listReplies, myVotes, type Post, type Reply, type Votes } from "@/lib/community";
import { Avatar, field, MediaGrid, TypeBadge, useSession, VoteBox } from "./bits";

/** One topic: the post, then answers ranked by votes with the accepted one pinned on top (Quora). */
export default function PostView({ id }: { id: string }) {
  const t = useTranslations("community");
  const router = useRouter();
  const session = useSession();
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [votes, setVotes] = useState<Votes>({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [people, setPeople] = useState<Map<string, PublicProfile>>(new Map());

  useEffect(() => {
    if (session === undefined) return; // wait for the sign-in check: an anonymous author sees their own posts as theirs only when signed in
    getPost(id, session).then(setPost).catch(() => setPost(null));
    listReplies(id, session).then(setReplies).catch(() => {});
  }, [id, session]);
  useEffect(() => { if (session) myVotes(session).then(setVotes).catch(() => {}); }, [session]);
  useEffect(() => {
    const ids = [post?.author_id ?? "", ...replies.map((r) => r.author_id)].filter((id) => id && !people.has(id));
    if (ids.length) getPublicProfiles(ids).then((m) => setPeople((old) => new Map([...old, ...m])));
  }, [post, replies]); // eslint-disable-line react-hooks/exhaustive-deps

  if (post === undefined) return <div className="container-k py-16"><div className="h-64 animate-pulse rounded-2xl bg-white/[.04]" /></div>;
  if (post === null) {
    return (
      <div className="container-k py-24 text-center">
        <p className="text-2xl font-semibold">{t("gone")}</p>
        <Link href="/community" className="btn btn-logo mt-8">{t("backToCommunity")}</Link>
      </div>
    );
  }

  const p = post;
  const mine = isMine(session ?? null, p.author_id);
  const isQuestion = p.type === "question" || p.type === "problem";
  const ordered = [...replies].sort((a, b) => (b.id === p.accepted_reply ? 1 : 0) - (a.id === p.accepted_reply ? 1 : 0) || b.score - a.score);
  const toLogin = () => router.push(`/account?next=${encodeURIComponent(location.pathname.replace(/^\/(en|hi)(?=\/|$)/, "") + location.search)}`);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return toLogin();
    if (text.trim().length < 2) return setErr(t("needReply"));
    setBusy(true); setErr("");
    try {
      const r = await createReply(session, p.id, text);
      setReplies((x) => [...x, r]);
      setPost({ ...p, reply_count: p.reply_count + 1 });
      setText("");
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  async function accept(r: Reply) {
    if (!session) return;
    const next = p.accepted_reply === r.id ? null : r.id;
    setPost({ ...p, accepted_reply: next });
    try { await acceptReply(session, p.id, next); } catch { setPost(p); }
  }
  async function removePost() {
    if (!session || !confirm(t("confirmDelete"))) return;
    await deletePost(session, p.id, p.media);
    router.push("/community");
  }
  async function removeReply(r: Reply) {
    if (!session || !confirm(t("confirmDeleteReply"))) return;
    await deleteReply(session, r.id);
    setReplies((x) => x.filter((y) => y.id !== r.id));
    setPost({ ...p, reply_count: Math.max(0, p.reply_count - 1), accepted_reply: p.accepted_reply === r.id ? null : p.accepted_reply });
  }

  return (
    <div className="container-k max-w-4xl py-10">
      <Link href="/community" className="inline-flex items-center gap-2 text-[15px] text-white/55 hover:text-white"><ArrowLeft size={16} /> {t("title")}</Link>

      <article className="mt-6 flex gap-4 rounded-3xl bg-white/[.03] p-5 ring-1 ring-white/10 sm:p-7">
        <VoteBox kind="post" id={p.id} score={p.score} mine={votes[`post:${p.id}`] ?? 0} session={session} onNeedLogin={toLogin} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-white/50">
            <TypeBadge type={p.type} /><span>·</span><span>{ago(p.created_at)}</span>{p.edited_at && <span>· {t("edited")}</span>}
          </div>
          {p.title && <h1 className="mt-3 text-[clamp(1.6rem,3.2vw,2.3rem)] font-semibold leading-tight tracking-tight">{p.title}</h1>}
          <div className="mt-4 flex items-center gap-3">
            <Avatar name={p.author_name} url={people.get(p.author_id)?.avatar_url} size={40} />
            {people.get(p.author_id)?.username
              ? <Link href={`/community/u/${people.get(p.author_id)!.username}`} className="hover:underline"><span className="font-medium">{p.author_name}</span> <span className="text-white/45">@{people.get(p.author_id)!.username}</span></Link>
              : <p className="font-medium">{p.author_name}</p>}
          </div>
          <p className={`mt-5 whitespace-pre-line break-words leading-relaxed text-white/85 ${p.type === "post" ? "text-[20px]" : "text-[17px]"}`}>{p.body}</p>
          <MediaGrid media={p.media} big />
          {p.tags.length > 0 && <div className="mt-5 flex flex-wrap gap-1.5">{p.tags.map((g) => <span key={g} className="rounded-full bg-[#2e67f0]/15 px-2.5 py-0.5 text-[13px] text-[#7fc4ff]">#{g}</span>)}</div>}
          {mine && <button onClick={removePost} className="mt-5 inline-flex items-center gap-1.5 text-[14px] text-white/45 hover:text-red-300"><Trash2 size={15} /> {t("delete")}</button>}
        </div>
      </article>

      <h2 className="mt-10 text-xl font-semibold">{t(isQuestion ? "answers" : "replies", { n: replies.length })}</h2>

      <form onSubmit={send} className="mt-4 rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/10">
        {session === null ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-white/70">{t(isQuestion ? "loginToAnswer" : "loginToReply")}</p>
            <Link href={`/account?next=${encodeURIComponent(`/community/p/${id}`)}`} className="btn btn-logo !py-2 !text-[15px]">{t("login")}</Link>
          </div>
        ) : (
          <>
            <textarea rows={4} className={`${field} resize-y`} placeholder={t(isQuestion ? "answerPh" : "replyPh")} value={text} onChange={(e) => { setText(e.target.value); setErr(""); }} />
            {err && <p role="alert" className="mt-2 text-[14px] text-red-300">{err}</p>}
            <div className="mt-3 flex justify-end"><button disabled={busy} className="btn btn-logo !px-6 !py-2 !text-[15px] disabled:opacity-50">{busy ? t("posting") : t(isQuestion ? "answerBtn" : "replyBtn")}</button></div>
          </>
        )}
      </form>

      <div className="mt-6 space-y-3">
        {ordered.map((r) => {
          const accepted = r.id === p.accepted_reply;
          return (
            <div key={r.id} className={`flex gap-4 rounded-2xl p-5 ring-1 ${accepted ? "bg-green-500/[.06] ring-green-500/40" : "bg-white/[.03] ring-white/10"}`}>
              <VoteBox kind="reply" id={r.id} score={r.score} mine={votes[`reply:${r.id}`] ?? 0} session={session} onNeedLogin={toLogin} />
              <div className="min-w-0 flex-1">
                {accepted && <p className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#4ade80]"><CheckCircle2 size={15} /> {t("accepted")}</p>}
                <div className="flex items-center gap-2.5 text-[14px] text-white/50">
                  <Avatar name={r.author_name} url={people.get(r.author_id)?.avatar_url} size={28} />
                  {people.get(r.author_id)?.username
                    ? <Link href={`/community/u/${people.get(r.author_id)!.username}`} className="font-medium text-white/85 hover:underline">{r.author_name}</Link>
                    : <span className="font-medium text-white/85">{r.author_name}</span>}
                  {!!r.author_id && r.author_id === p.author_id && <span className="rounded bg-white/10 px-1.5 text-[11px] uppercase tracking-wider text-white/70">{t("op")}</span>}
                  <span>· {ago(r.created_at)}</span>
                </div>
                <p className="mt-3 whitespace-pre-line break-words leading-relaxed text-white/85">{r.body}</p>
                <div className="mt-3 flex gap-4 text-[14px]">
                  {mine && isQuestion && (
                    <button onClick={() => accept(r)} className={`inline-flex items-center gap-1.5 ${accepted ? "text-[#4ade80]" : "text-white/50 hover:text-[#4ade80]"}`}>
                      <CheckCircle2 size={15} /> {accepted ? t("unaccept") : t("accept")}
                    </button>
                  )}
                  {isMine(session ?? null, r.author_id) && <button onClick={() => removeReply(r)} className="inline-flex items-center gap-1.5 text-white/45 hover:text-red-300"><Trash2 size={15} /> {t("delete")}</button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

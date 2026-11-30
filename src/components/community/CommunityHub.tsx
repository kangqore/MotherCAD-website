"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, CheckCircle2, Flame, Hash, Home, Link2, MessageSquare, Search, Sparkles, TrendingUp } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { loadAccount } from "@/lib/auth";
import { mail } from "@/lib/brand";
import { ago, listPosts, myVotes, TOPIC_TYPES, type Post, type Sort, type TopicType, type Votes } from "@/lib/community";
import { Avatar, TypeBadge, TYPE_META, useSession, VoteBox } from "./bits";
import Composer from "./Composer";

const ASK_CARDS: TopicType[] = ["question", "problem", "feature", "feedback"];

/** The community home: Reddit's voted feed and sorting, Quora's questions and accepted answers, X's quick posts. */
export default function CommunityHub({ prefill }: { prefill?: { type?: string; title?: string; body?: string } }) {
  const t = useTranslations("community");
  const router = useRouter();
  const session = useSession();
  const [name, setName] = useState("");
  const [feed, setFeed] = useState<TopicType | "all">("all");
  const [sort, setSort] = useState<Sort>("hot");
  const [tag, setTag] = useState<string>("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState("");
  const [votes, setVotes] = useState<Votes>({});
  const initialType = (TOPIC_TYPES as readonly string[]).includes(prefill?.type ?? "") ? (prefill!.type as TopicType) : "post";
  const [composeType, setComposeType] = useState<TopicType>(initialType);

  useEffect(() => {
    if (!session) return;
    loadAccount(session).then((a) => setName(a.profile.full_name || session.email));
    myVotes(session).then(setVotes).catch(() => {});
  }, [session]);

  const load = useCallback(() => {
    setPosts(null); setError("");
    listPosts({ type: feed, sort, tag, q: query })
      .then(setPosts)
      .catch((e: Error) => { setPosts([]); setError(/relation|does not exist|404|schema cache/i.test(e.message) ? "setup" : e.message); });
  }, [feed, sort, tag, query]);
  useEffect(load, [load]);

  const trending = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of posts ?? []) for (const g of p.tags) n.set(g, (n.get(g) ?? 0) + 1 + Math.max(0, p.score) * 0.2);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([g]) => g);
  }, [posts]);

  const toLogin = () => router.push(`/account?next=${encodeURIComponent(location.pathname.replace(/^\/(en|hi)(?=\/|$)/, "") + location.search)}`);
  const startTopic = (k: TopicType) => {
    setComposeType(k);
    document.getElementById("composer")?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (session === null) toLogin();
  };

  const feeds: { key: TopicType | "all"; label: string; Icon: typeof Home }[] = [
    { key: "all", label: t("feeds.all"), Icon: Home },
    ...(["question", "problem", "feature", "feedback", "post"] as TopicType[]).map((k) => ({ key: k, label: t(`feeds.${k}`), Icon: TYPE_META[k].Icon })),
  ];

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-[#2e67f0]/12 blur-[130px]" />
      <div className="container-k relative grid gap-8 py-10 lg:grid-cols-[220px_minmax(0,1fr)_300px]">

        {/* ---------- left: feeds and trending tags (Reddit / X sidebar) ---------- */}
        <aside className="hidden lg:block">
          <div className="sticky top-[86px] space-y-8">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-[#62d4f5]">{t("eyebrow")}</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t("title")}</h1>
            </div>
            <nav className="space-y-1">
              {feeds.map(({ key, label, Icon }) => (
                <button key={key} onClick={() => { setFeed(key); setTag(""); }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[16px] transition ${feed === key && !tag ? "bg-white/[.08] font-semibold text-white" : "text-white/70 hover:bg-white/[.05] hover:text-white"}`}>
                  <Icon size={19} /> {label}
                </button>
              ))}
            </nav>
            {trending.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-2 text-[13px] font-medium uppercase tracking-[0.15em] text-white/45"><TrendingUp size={15} /> {t("trending")}</p>
                <div className="flex flex-wrap gap-1.5">
                  {trending.map((g) => (
                    <button key={g} onClick={() => { setTag(tag === g ? "" : g); setFeed("all"); }}
                      className={`rounded-full px-2.5 py-1 text-[13px] transition ${tag === g ? "bg-[#2e67f0] text-white" : "bg-white/[.06] text-white/70 hover:text-white"}`}>#{g}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* ---------- centre: search, composer, sort, feed ---------- */}
        <main className="min-w-0 space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight lg:hidden">{t("title")}</h1>
          <form onSubmit={(e) => { e.preventDefault(); setQuery(q); }} className="relative">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setQuery(q)} placeholder={t("search")}
              className="w-full rounded-full border border-white/10 bg-white/[.04] py-3 pl-11 pr-4 text-[16px] text-white placeholder-white/40 outline-none focus:border-[#489ff1]" />
          </form>

          {/* mobile feed chips */}
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
            {feeds.map(({ key, label }) => (
              <button key={key} onClick={() => setFeed(key)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[14px] ${feed === key ? "bg-white text-black" : "bg-white/[.06] text-white/75"}`}>{label}</button>
            ))}
          </div>

          <Composer session={session} name={name || "MotherCAD"} type={composeType} setType={setComposeType}
            prefill={prefill} onPosted={(p) => { setPosts((x) => [p, ...(x ?? [])]); router.push(`/community/p/${p.id}`); }} />

          <div className="flex items-center gap-1 border-b border-white/10">
            {([["hot", Flame], ["new", Sparkles], ["top", TrendingUp]] as const).map(([k, Icon]) => (
              <button key={k} onClick={() => setSort(k)}
                className={`relative flex items-center gap-1.5 px-4 py-3 text-[15px] transition ${sort === k ? "font-semibold text-white" : "text-white/55 hover:text-white"}`}>
                <Icon size={16} /> {t(`sort.${k}`)}
                {sort === k && <span className="absolute inset-x-3 -bottom-px h-[3px] rounded-full bg-gradient-to-r from-[#2e67f0] to-[#62d4f5]" />}
              </button>
            ))}
            {tag && <button onClick={() => setTag("")} className="ml-auto flex items-center gap-1 rounded-full bg-[#2e67f0]/20 px-3 py-1 text-[13px] text-[#9bd3ff]"><Hash size={13} />{tag} ✕</button>}
          </div>

          {posts === null && Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-white/[.04]" />)}
          {error === "setup" && <p className="rounded-2xl bg-white/[.04] p-6 text-white/70 ring-1 ring-white/10">{t("notReady")}</p>}
          {error && error !== "setup" && <p className="rounded-2xl bg-red-500/10 p-5 text-red-300">{error}</p>}
          {posts?.length === 0 && !error && (
            <div className="rounded-2xl bg-white/[.03] p-10 text-center ring-1 ring-white/10">
              <p className="text-xl font-semibold">{query || tag ? t("noMatch") : t("empty")}</p>
              <p className="mt-2 text-white/55">{t("emptySub")}</p>
            </div>
          )}
          {posts?.map((p) => <PostCard key={p.id} p={p} mine={votes[`post:${p.id}`] ?? 0} session={session} onNeedLogin={toLogin} onTag={(g) => { setTag(g); setFeed("all"); }} />)}
        </main>

        {/* ---------- right: start-a-topic cards, rules, email ---------- */}
        <aside className="space-y-4">
          <div className="sticky top-[86px] space-y-4">
            <div className="rounded-2xl bg-white/[.03] p-2 ring-1 ring-white/10">
              <p className="px-3 pb-1 pt-2 text-[13px] font-medium uppercase tracking-[0.15em] text-white/45">{t("start")}</p>
              {ASK_CARDS.map((k) => {
                const { Icon } = TYPE_META[k];
                return (
                  <button key={k} onClick={() => startTopic(k)} className="group flex w-full items-start gap-3 rounded-xl p-3 text-left transition hover:bg-white/[.05]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2e67f0] to-[#62d4f5] text-white shadow-[0_8px_24px_-10px_rgba(46,103,240,.9)]"><Icon size={19} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{t(`types.${k}.title`)}</span>
                      <span className="block text-[14px] leading-snug text-white/55">{t(`types.${k}.text`)}</span>
                    </span>
                    <ArrowRight size={18} className="mt-1 text-white/35 transition group-hover:translate-x-0.5 group-hover:text-white" />
                  </button>
                );
              })}
            </div>
            <div className="rounded-2xl bg-white/[.03] p-5 ring-1 ring-white/10">
              <p className="font-semibold">{t("rulesTitle")}</p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[14px] text-white/65">
                {(t.raw("rules") as string[]).map((r) => <li key={r}>{r}</li>)}
              </ol>
            </div>
            <a href={mail("MotherCAD community")} className="block rounded-2xl p-4 text-center text-[14px] text-white/50 ring-1 ring-white/10 hover:text-white">{t("preferEmail")}</a>
          </div>
        </aside>
      </div>
    </div>
  );
}

function PostCard({ p, mine, session, onNeedLogin, onTag }: {
  p: Post; mine: 1 | -1 | 0; session: ReturnType<typeof useSession>; onNeedLogin: () => void; onTag: (g: string) => void;
}) {
  const t = useTranslations("community");
  const [copied, setCopied] = useState(false);
  const href = `/community/p/${p.id}`;
  const isShort = p.type === "post";
  const excerpt = isShort ? p.body : p.body.length > 260 ? p.body.slice(0, 260).trimEnd() + "…" : p.body;
  function share() {
    navigator.clipboard?.writeText(`${location.origin}${location.pathname.replace(/\/community.*$/, "")}${href}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  }
  return (
    <article className="flex gap-3 rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/10 transition hover:bg-white/[.05] hover:ring-white/20 sm:gap-4 sm:p-5">
      <VoteBox kind="post" id={p.id} score={p.score} mine={mine} session={session} onNeedLogin={onNeedLogin} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-white/50">
          <Avatar name={p.author_name} size={24} />
          <span className="font-medium text-white/85">{p.author_name}</span>
          <span>·</span><span>{ago(p.created_at)}</span>
          <TypeBadge type={p.type} />
          {p.accepted_reply && <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4ade80]"><CheckCircle2 size={14} /> {t("answered")}</span>}
        </div>
        <Link href={href} className="block">
          {p.title && <h2 className="mt-2 text-[19px] font-semibold leading-snug hover:text-[#9bd3ff]">{p.title}</h2>}
          <p className={`mt-1.5 whitespace-pre-line break-words ${isShort ? "text-[17px] text-white/90" : "text-[15px] text-white/65"}`}>{excerpt}</p>
        </Link>
        {p.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">{p.tags.map((g) => <button key={g} onClick={() => onTag(g)} className="rounded-full bg-[#2e67f0]/15 px-2.5 py-0.5 text-[13px] text-[#7fc4ff] hover:bg-[#2e67f0]/30">#{g}</button>)}</div>
        )}
        <div className="mt-3 flex items-center gap-1 text-[14px] text-white/55">
          <Link href={href} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 hover:bg-white/[.06] hover:text-white">
            <MessageSquare size={16} /> {t(p.type === "question" ? "answers" : "replies", { n: p.reply_count })}
          </Link>
          <button onClick={share} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 hover:bg-white/[.06] hover:text-white"><Link2 size={16} /> {copied ? t("copied") : t("share")}</button>
        </div>
      </div>
    </article>
  );
}

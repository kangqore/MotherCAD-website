"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, CheckCircle2, CircleArrowOutUpRight, Flame, Hash, Home, Link2, MessageSquare, Plus, Search, Sparkles, TrendingUp, User, Users } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { loadAccount, userId } from "@/lib/auth";
import { mail } from "@/lib/brand";
import { ago, getGroup, joinGroup, leaveGroup, listGroups, listPosts, myGroupIds, myVotes, TOPIC_TYPES, type Group, type Post, type Sort, type TopicType, type Votes } from "@/lib/community";
import { Avatar, MediaGrid, TypeBadge, TYPE_META, useSession, VoteBox } from "./bits";
import Composer from "./Composer";
import AccountRow from "./AccountRow";
import StartCommunity from "./StartCommunity";

const ASK_CARDS: TopicType[] = ["question", "problem", "feature", "feedback"];

/** The community home: Reddit's voted feed and sorting, Quora's questions and accepted answers, X's quick posts. */
export default function CommunityHub({ prefill, groupSlug }: { prefill?: { type?: string; title?: string; body?: string }; groupSlug?: string }) {
  const t = useTranslations("community");
  const router = useRouter();
  const session = useSession();
  const [name, setName] = useState("");
  const [feed, setFeed] = useState<TopicType | "all" | "mine" | "popular">("all");
  // communities: all of them (for the sidebar and post labels), the ones I joined, and the one being viewed
  const [groups, setGroups] = useState<Group[]>([]);
  const [joined, setJoined] = useState<Set<string>>(new Set());
  const [group, setGroup] = useState<Group | null | undefined>(groupSlug ? undefined : null);
  const [starting, setStarting] = useState(false);
  const [sort, setSort] = useState<Sort>("hot");
  const [tag, setTag] = useState<string>("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState("");
  const [votes, setVotes] = useState<Votes>({});
  const initialType = (TOPIC_TYPES as readonly string[]).includes(prefill?.type ?? "") ? (prefill!.type as TopicType) : "post";
  const [composeType, setComposeType] = useState<TopicType>(initialType);

  useEffect(() => { listGroups().then(setGroups).catch(() => setGroups([])); }, []);
  // /community?feed=popular (or mine) opens that feed, e.g. when coming from a community page
  useEffect(() => {
    const f = new URLSearchParams(location.search).get("feed");
    if (f === "popular" || f === "mine") setFeed(f);
  }, []);
  useEffect(() => { if (groupSlug) getGroup(groupSlug).then(setGroup).catch(() => setGroup(null)); }, [groupSlug]);
  useEffect(() => { if (session) myGroupIds(session).then(setJoined).catch(() => {}); }, [session]);
  const groupById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const isMember = !!group && joined.has(group.id);

  async function toggleJoin() {
    if (!group) return;
    if (!session) return toLogin();
    const was = isMember;
    setJoined((x) => { const n = new Set(x); if (was) n.delete(group.id); else n.add(group.id); return n; });
    setGroup({ ...group, member_count: group.member_count + (was ? -1 : 1) });
    try { await (was ? leaveGroup(session, group.id) : joinGroup(session, group.id)); }
    catch { setJoined((x) => { const n = new Set(x); if (was) n.add(group.id); else n.delete(group.id); return n; }); setGroup(group); }
  }

  useEffect(() => {
    if (!session) return;
    loadAccount(session).then((a) => setName(a.profile.full_name || session.email));
    myVotes(session).then(setVotes).catch(() => {});
  }, [session]);

  const load = useCallback(() => {
    setPosts(null); setError("");
    if (feed === "mine" && !session) { setPosts([]); return; }
    if (groupSlug && group === undefined) return; // wait for the community to load
    if (groupSlug && group === null) { setPosts([]); return; }
    listPosts({
      type: feed === "mine" || feed === "popular" ? "all" : feed, sort, tag, q: query,
      author: feed === "mine" && session ? decodeURIComponent(userId(session)) : undefined,
      popular: feed === "popular", group: group?.id,
    })
      .then(setPosts)
      .catch((e: Error) => { setPosts([]); setError(/relation|does not exist|404|schema cache/i.test(e.message) ? "setup" : e.message); });
  }, [feed, sort, tag, query, session, group, groupSlug]);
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

  const feeds: { key: TopicType | "all" | "mine" | "popular"; label: string; Icon: typeof Home }[] = [
    { key: "all", label: t("feeds.all"), Icon: Home },
    { key: "popular", label: t("feeds.popular"), Icon: CircleArrowOutUpRight },
    ...(["question", "problem", "feature", "feedback", "post"] as TopicType[]).map((k) => ({ key: k, label: t(`feeds.${k}`), Icon: TYPE_META[k].Icon })),
    { key: "mine", label: t("feeds.mine"), Icon: User },
  ];

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-[#2e67f0]/12 blur-[130px]" />
      <div className="container-k relative grid gap-8 py-10 lg:grid-cols-[220px_minmax(0,1fr)_300px]">

        {/* ---------- left: feeds and trending tags (Reddit / X sidebar) ---------- */}
        <aside className="hidden lg:block">
          <div className="sticky top-[86px] flex h-[calc(100vh-110px)] flex-col gap-8">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-[#62d4f5]">{t("eyebrow")}</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t("title")}</h1>
            </div>
            <nav className="space-y-1">
              {feeds.map(({ key, label, Icon }) => (
                <button key={key} onClick={() => { if (key === "mine" && session === null) return toLogin(); if (groupSlug) return router.push(key === "all" ? "/community" : `/community?feed=${key}`); setFeed(key); setTag(""); }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[16px] transition ${feed === key && !tag && !groupSlug ? "bg-white/[.08] font-semibold text-white" : "text-white/70 hover:bg-white/[.05] hover:text-white"}`}>
                  <Icon size={key === "mine" ? 21 : 19} fill={key === "mine" && feed === "mine" ? "currentColor" : "none"} /> {label}
                </button>
              ))}
            </nav>
            <div className="-mt-4 space-y-1">
              <button onClick={() => (session ? setStarting(true) : toLogin())}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[16px] text-white/70 transition hover:bg-white/[.05] hover:text-white">
                <Plus size={21} /> {t("groups.start")}
              </button>
            </div>
            {groups.length > 0 && (
              <div className="min-h-0 overflow-y-auto">
                <p className="mb-2 px-3 text-[13px] font-medium uppercase tracking-[0.15em] text-white/45">{t("groups.title")}</p>
                {[...groups].sort((a, b) => Number(joined.has(b.id)) - Number(joined.has(a.id)) || b.member_count - a.member_count).slice(0, 8).map((g) => (
                  <Link key={g.id} href={`/community/c/${g.slug}`}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 transition ${group?.id === g.id ? "bg-white/[.08] text-white" : "text-white/70 hover:bg-white/[.05] hover:text-white"}`}>
                    <Avatar name={g.name} size={26} />
                    <span className="min-w-0 flex-1 truncate text-[15px]">c/{g.slug}</span>
                    {joined.has(g.id) && <span className="h-1.5 w-1.5 rounded-full bg-[#62d4f5]" title={t("groups.joined")} />}
                  </Link>
                ))}
              </div>
            )}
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
            {/* X-style account row at the bottom: avatar, name, @handle, ⋯ menu */}
            <div className="mt-auto pb-2">
              <AccountRow session={session} name={name} onLogin={toLogin} onProfile={() => { setFeed("mine"); setTag(""); }} />
            </div>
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
              <button key={key} onClick={() => { if (key === "mine" && session === null) return toLogin(); setFeed(key); }} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[14px] ${feed === key ? "bg-white text-black" : "bg-white/[.06] text-white/75"}`}>{label}</button>
            ))}
          </div>

          {groupSlug && group === null && (
            <div className="rounded-2xl bg-white/[.03] p-10 text-center ring-1 ring-white/10">
              <p className="text-xl font-semibold">{t("groups.notFound", { slug: groupSlug })}</p>
              <Link href="/community" className="btn btn-logo mt-6">{t("backToCommunity")}</Link>
            </div>
          )}
          {group && (
            <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
              <div className="h-20 bg-gradient-to-r from-[#2e67f0] via-[#489ff1] to-[#62d4f5]" />
              <div className="flex flex-wrap items-end gap-4 bg-white/[.03] px-5 pb-5">
                <div className="-mt-8 rounded-full ring-4 ring-[#07080b]"><Avatar name={group.name} size={72} /></div>
                <div className="min-w-0 flex-1 pt-3">
                  <h1 className="truncate text-2xl font-semibold">{group.name}</h1>
                  <p className="text-[14px] text-white/55">c/{group.slug} · <Users size={13} className="inline -mt-0.5" /> {t("groups.members", { n: group.member_count })}</p>
                </div>
                <button onClick={toggleJoin}
                  className={`rounded-full px-6 py-2 text-[15px] font-semibold transition ${isMember ? "ring-1 ring-white/30 hover:bg-red-500/10 hover:text-red-300 hover:ring-red-400/50" : "bg-white text-black hover:bg-white/90"}`}>
                  {isMember ? t("groups.joinedBtn") : t("groups.join")}
                </button>
                {group.description && <p className="w-full whitespace-pre-line text-white/75">{group.description}</p>}
              </div>
            </div>
          )}

          {feed === "mine" && session && (
            <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-[#2e67f0]/15 to-transparent p-5 ring-1 ring-white/10">
              <Avatar name={name || session.email} size={56} />
              <div className="min-w-0">
                <p className="truncate text-xl font-semibold">{name || session.email}</p>
                <p className="text-[14px] text-white/55">{t("profileSub", { n: posts?.length ?? 0 })}</p>
              </div>
              <Link href="/account" className="ml-auto shrink-0 rounded-full px-4 py-2 text-[14px] ring-1 ring-white/20 hover:bg-white/10">{t("account")}</Link>
            </div>
          )}

          {group && session && !isMember ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/[.03] p-5 ring-1 ring-white/10">
              <p className="text-white/75">{t("groups.joinToPost", { slug: group.slug })}</p>
              <button onClick={toggleJoin} className="btn btn-logo !py-2 !text-[15px]">{t("groups.join")}</button>
            </div>
          ) : groupSlug && group === null ? null : (
            <Composer session={session} name={name || "MotherCAD"} type={composeType} setType={setComposeType} groupId={group?.id}
              prefill={prefill} onPosted={(p) => { setPosts((x) => [p, ...(x ?? [])]); router.push(`/community/p/${p.id}`); }} />
          )}

          {feed === "popular" && <p className="px-1 text-[14px] text-white/50">{t("popularSub")}</p>}
          <div className={`flex items-center gap-1 border-b border-white/10 ${feed === "popular" ? "hidden" : ""}`}>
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
          {posts?.map((p) => <PostCard key={p.id} p={p} group={!group && p.group_id ? groupById.get(p.group_id) : undefined} mine={votes[`post:${p.id}`] ?? 0} session={session} onNeedLogin={toLogin} onTag={(g) => { setTag(g); setFeed("all"); }} />)}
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
      {starting && session && <StartCommunity session={session} onClose={() => setStarting(false)} />}
    </div>
  );
}

function PostCard({ p, group, mine, session, onNeedLogin, onTag }: {
  p: Post; group?: Group; mine: 1 | -1 | 0; session: ReturnType<typeof useSession>; onNeedLogin: () => void; onTag: (g: string) => void;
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
          {group && <Link href={`/community/c/${group.slug}`} className="font-medium text-[#7fc4ff] hover:underline">c/{group.slug}</Link>}
          {p.accepted_reply && <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4ade80]"><CheckCircle2 size={14} /> {t("answered")}</span>}
        </div>
        <Link href={href} className="block">
          {p.title && <h2 className="mt-2 text-[19px] font-semibold leading-snug hover:text-[#9bd3ff]">{p.title}</h2>}
          <p className={`mt-1.5 whitespace-pre-line break-words ${isShort ? "text-[17px] text-white/90" : "text-[15px] text-white/65"}`}>{excerpt}</p>
        </Link>
        <MediaGrid media={p.media} />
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

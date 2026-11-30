"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Session } from "@/lib/auth";
import { follow, myFollowing, suggestedPeople, unfollow, type PublicProfile } from "@/lib/community";
import { Avatar } from "./bits";

/** "Pages to follow" in the left sidebar, under "Start a community": a few members with a Follow button. */
export default function PagesToFollow({ session, onNeedLogin }: { session: Session | null | undefined; onNeedLogin: () => void }) {
  const t = useTranslations("community.follow");
  const [people, setPeople] = useState<PublicProfile[] | null>(null);
  const [following, setFollowing] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (session === undefined) return;
    myFollowing(session).then((f) => { setFollowing(f); suggestedPeople(session, f).then(setPeople); });
  }, [session]);

  async function toggle(p: PublicProfile) {
    if (!session) return onNeedLogin();
    const was = following.has(p.user_id);
    setFollowing((x) => { const n = new Set(x); if (was) n.delete(p.user_id); else n.add(p.user_id); return n; });
    try { await (was ? unfollow(session, p.user_id) : follow(session, p.user_id)); }
    catch { setFollowing((x) => { const n = new Set(x); if (was) n.add(p.user_id); else n.delete(p.user_id); return n; }); }
  }

  if (!people?.length) return null;
  return (
    <div>
      <p className="mb-2 px-3 text-[13px] font-medium uppercase tracking-[0.15em] text-white/45">{t("title")}</p>
      <div className="space-y-0.5">
        {people.map((p) => {
          const on = following.has(p.user_id);
          return (
            <div key={p.user_id} className="flex items-center gap-2.5 rounded-xl px-3 py-2 transition hover:bg-white/[.04]">
              <Link href={`/community/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                <Avatar name={p.full_name ?? p.username ?? ""} url={p.avatar_url} size={32} />
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-[14px] font-semibold">{p.full_name}</span>
                  <span className="block truncate text-[13px] text-white/45">@{p.username}</span>
                </span>
              </Link>
              <button onClick={() => toggle(p)} aria-pressed={on}
                className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-white/40 ${on ? "ring-1 ring-white/30 text-white hover:bg-red-500/10 hover:text-red-300 hover:ring-red-400/50" : "bg-white text-black hover:bg-white/90"}`}>
                {on ? t("following") : t("follow")}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

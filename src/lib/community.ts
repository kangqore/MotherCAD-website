"use client";
import { rest, userId, type Session } from "./auth";

export const TOPIC_TYPES = ["question", "problem", "feature", "feedback", "post"] as const;
export type TopicType = (typeof TOPIC_TYPES)[number];
export type Sort = "hot" | "new" | "top";

export type Post = {
  id: string; author_id: string; author_name: string; type: TopicType; title: string | null; body: string;
  tags: string[]; score: number; reply_count: number; accepted_reply: string | null; created_at: string; edited_at: string | null;
};
export type Reply = { id: string; post_id: string; author_id: string; author_name: string; body: string; score: number; created_at: string; edited_at: string | null };
export type Votes = Record<string, 1 | -1>; // "post:<id>" / "reply:<id>" → my vote

const POST_COLS = "id,author_id,author_name,type,title,body,tags,score,reply_count,accepted_reply,created_at,edited_at";

/** Reddit-style "hot": votes matter, but newer posts rise above old ones */
export function hotness(p: Post) {
  const hours = (Date.now() - new Date(p.created_at).getTime()) / 3.6e6;
  return (p.score + p.reply_count * 0.5 + 1) / Math.pow(hours + 2, 1.5);
}

export async function listPosts(opts: { type?: TopicType | "all"; sort: Sort; tag?: string; q?: string }) {
  const f: string[] = [`select=${POST_COLS}`, "limit=100"];
  if (opts.type && opts.type !== "all") f.push(`type=eq.${opts.type}`);
  if (opts.tag) f.push(`tags=cs.${encodeURIComponent(`{${opts.tag}}`)}`);
  if (opts.q?.trim()) {
    const w = encodeURIComponent(`*${opts.q.trim().replace(/[*,()]/g, " ")}*`);
    f.push(`or=(title.ilike.${w},body.ilike.${w})`);
  }
  f.push(opts.sort === "top" ? "order=score.desc,created_at.desc" : "order=created_at.desc");
  const rows = await rest<Post[]>("GET", "community_posts?" + f.join("&"));
  return opts.sort === "hot" ? [...rows].sort((a, b) => hotness(b) - hotness(a)) : rows;
}

export const getPost = async (id: string) =>
  (await rest<Post[]>("GET", `community_posts?select=${POST_COLS}&id=eq.${encodeURIComponent(id)}`))[0] ?? null;

export const listReplies = (postId: string) =>
  rest<Reply[]>("GET", `community_replies?select=*&post_id=eq.${encodeURIComponent(postId)}&order=score.desc,created_at.asc`);

export async function createPost(s: Session, p: { type: TopicType; title?: string; body: string; tags: string[] }) {
  const rows = await rest<Post[]>("POST", "community_posts", { type: p.type, title: p.type === "post" ? null : p.title?.trim(), body: p.body.trim(), tags: p.tags }, s, { Prefer: "return=representation" });
  return rows[0];
}

export async function createReply(s: Session, postId: string, body: string) {
  const rows = await rest<Reply[]>("POST", "community_replies", { post_id: postId, body: body.trim() }, s, { Prefer: "return=representation" });
  return rows[0];
}

export const deletePost = (s: Session, id: string) => rest("DELETE", `community_posts?id=eq.${encodeURIComponent(id)}`, undefined, s);
export const deleteReply = (s: Session, id: string) => rest("DELETE", `community_replies?id=eq.${encodeURIComponent(id)}`, undefined, s);
export const acceptReply = (s: Session, postId: string, replyId: string | null) =>
  rest("PATCH", `community_posts?id=eq.${encodeURIComponent(postId)}`, { accepted_reply: replyId }, s);

export async function myVotes(s: Session | null): Promise<Votes> {
  if (!s) return {};
  const rows = await rest<{ target_type: string; target_id: string; value: 1 | -1 }[]>("GET", `community_votes?select=target_type,target_id,value&user_id=eq.${userId(s)}`, undefined, s);
  return Object.fromEntries(rows.map((r) => [`${r.target_type}:${r.target_id}`, r.value]));
}

/** set my vote on a post or reply to +1, -1 or 0 (remove) */
export async function vote(s: Session, type: "post" | "reply", id: string, value: 1 | -1 | 0) {
  if (value === 0) return rest("DELETE", `community_votes?user_id=eq.${userId(s)}&target_type=eq.${type}&target_id=eq.${encodeURIComponent(id)}`, undefined, s);
  return rest("POST", "community_votes", { target_type: type, target_id: id, value }, s, { Prefer: "resolution=merge-duplicates" });
}

export const isMine = (s: Session | null, authorId: string) => !!s && decodeURIComponent(userId(s)) === authorId;

export function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 24 * 60) return `${Math.round(m / 60)}h`;
  if (m < 30 * 24 * 60) return `${Math.round(m / 1440)}d`;
  return new Date(iso).toLocaleDateString();
}

/** #tags typed in the text become the post's tags (up to 5) */
export const tagsFrom = (text: string) =>
  [...new Set([...text.matchAll(/(?:^|\s)#([\p{L}\d_-]{2,24})/gu)].map((m) => m[1].toLowerCase()))].slice(0, 5);

"use client";
import { AUTH_URL, AUTH_KEY, rest, userId, type Session } from "./auth";

export const TOPIC_TYPES = ["question", "problem", "feature", "feedback", "post"] as const;
export type TopicType = (typeof TOPIC_TYPES)[number];
export type Sort = "hot" | "new" | "top";
export type Group = { id: string; slug: string; name: string; description: string; created_by: string; member_count: number; created_at: string };

export type Post = {
  id: string; author_id: string; author_name: string; type: TopicType; title: string | null; body: string;
  tags: string[]; score: number; reply_count: number; accepted_reply: string | null; created_at: string; edited_at: string | null;
  media?: Media[];
  group_id?: string | null;
};
export type Media = { url: string; kind: "image" | "video" };
export type Reply = { id: string; post_id: string; author_id: string; author_name: string; body: string; score: number; created_at: string; edited_at: string | null };
export type Votes = Record<string, 1 | -1>; // "post:<id>" / "reply:<id>" → my vote

const POST_COLS = "id,author_id,author_name,type,title,body,tags,score,reply_count,accepted_reply,created_at,edited_at,media,group_id";

/** Reddit-style "hot": votes matter, but newer posts rise above old ones */
export function hotness(p: Post) {
  const hours = (Date.now() - new Date(p.created_at).getTime()) / 3.6e6;
  return (p.score + p.reply_count * 0.5 + 1) / Math.pow(hours + 2, 1.5);
}

export async function listPosts(opts: { type?: TopicType | "all"; sort: Sort; tag?: string; q?: string; author?: string; group?: string; popular?: boolean }) {
  const f: string[] = [`select=${POST_COLS}`, "limit=100"];
  if (opts.type && opts.type !== "all") f.push(`type=eq.${opts.type}`);
  if (opts.group) f.push(`group_id=eq.${encodeURIComponent(opts.group)}`);
  // Popular: the most voted and discussed posts of the last 30 days, across all communities
  if (opts.popular) f.push(`created_at=gte.${new Date(Date.now() - 30 * 864e5).toISOString()}`);
  if (opts.author) f.push(`author_id=eq.${encodeURIComponent(opts.author)}`);
  if (opts.tag) f.push(`tags=cs.${encodeURIComponent(`{${opts.tag}}`)}`);
  if (opts.q?.trim()) {
    const w = encodeURIComponent(`*${opts.q.trim().replace(/[*,()]/g, " ")}*`);
    f.push(`or=(title.ilike.${w},body.ilike.${w})`);
  }
  f.push(opts.popular ? "order=score.desc,reply_count.desc,created_at.desc" : opts.sort === "top" ? "order=score.desc,created_at.desc" : "order=created_at.desc");
  const rows = await rest<Post[]>("GET", "community_posts?" + f.join("&"));
  return opts.sort === "hot" && !opts.popular ? [...rows].sort((a, b) => hotness(b) - hotness(a)) : rows;
}

export const getPost = async (id: string) =>
  (await rest<Post[]>("GET", `community_posts?select=${POST_COLS}&id=eq.${encodeURIComponent(id)}`))[0] ?? null;

export const listReplies = (postId: string) =>
  rest<Reply[]>("GET", `community_replies?select=*&post_id=eq.${encodeURIComponent(postId)}&order=score.desc,created_at.asc`);

export async function createPost(s: Session, p: { type: TopicType; title?: string; body: string; tags: string[]; media?: Media[]; groupId?: string }) {
  const row: Record<string, unknown> = { type: p.type, title: p.type === "post" ? null : p.title?.trim(), body: p.body.trim(), tags: p.tags };
  if (p.media?.length) row.media = p.media;
  if (p.groupId) row.group_id = p.groupId;
  const rows = await rest<Post[]>("POST", "community_posts", row, s, { Prefer: "return=representation" });
  return rows[0];
}

export async function createReply(s: Session, postId: string, body: string) {
  const rows = await rest<Reply[]>("POST", "community_replies", { post_id: postId, body: body.trim() }, s, { Prefer: "return=representation" });
  return rows[0];
}

/** deletes the post, then its pictures and videos from storage */
export async function deletePost(s: Session, id: string, media?: Media[]) {
  await rest("DELETE", `community_posts?id=eq.${encodeURIComponent(id)}`, undefined, s);
  const paths = safeMedia(media).map((m) => m.url.slice(MEDIA_PREFIX.length));
  if (paths.length) {
    await fetch(`${AUTH_URL}/storage/v1/object/community`, {
      method: "DELETE",
      headers: { apikey: AUTH_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: paths }),
    }).catch(() => {});
  }
}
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

// ---------------------------------------------------------------- pictures and videos
export const MEDIA_PREFIX = `${AUTH_URL}/storage/v1/object/public/community/`;
export const MAX_IMAGE = 10 * 1024 * 1024, MAX_VIDEO = 50 * 1024 * 1024;
const TYPES: Record<string, Media["kind"]> = {
  "image/png": "image", "image/jpeg": "image", "image/webp": "image", "image/gif": "image",
  "video/mp4": "video", "video/webm": "video", "video/quicktime": "video",
};
export const mediaKind = (f: File) => TYPES[f.type];

/** uploads one file into the member's own folder and returns its public address */
export async function uploadMedia(s: Session, f: File): Promise<Media> {
  const kind = mediaKind(f);
  if (!kind) throw new Error("unsupported");
  if (f.size > (kind === "video" ? MAX_VIDEO : MAX_IMAGE)) throw new Error("tooBig");
  const ext = (f.name.split(".").pop() || (kind === "video" ? "mp4" : "jpg")).toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${decodeURIComponent(userId(s))}/${crypto.randomUUID()}.${ext}`;
  const r = await fetch(`${AUTH_URL}/storage/v1/object/community/${path}`, {
    method: "POST",
    headers: { apikey: AUTH_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": f.type, "x-upsert": "false" },
    body: f,
  });
  if (!r.ok) throw new Error(r.status === 413 ? "tooBig" : "uploadFailed");
  return { url: MEDIA_PREFIX + path, kind };
}

/** only our own storage addresses are ever shown, whatever a post claims */
export const safeMedia = (m?: Media[]) => (m ?? []).filter((x) => x && typeof x.url === "string" && x.url.startsWith(MEDIA_PREFIX) && (x.kind === "image" || x.kind === "video")).slice(0, 4);

// ---------------------------------------------------------------- communities (c/slug)
export const slugify = (name: string) =>
  name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/g, "");
export const validSlug = (slug: string) => /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(slug);

export const listGroups = () => rest<Group[]>("GET", "community_groups?select=*&order=member_count.desc,created_at.asc&limit=100");
export const getGroup = async (slug: string) =>
  (await rest<Group[]>("GET", `community_groups?select=*&slug=eq.${encodeURIComponent(slug)}`))[0] ?? null;

/** ids of the communities I've joined */
export async function myGroupIds(s: Session | null) {
  if (!s) return new Set<string>();
  const rows = await rest<{ group_id: string }[]>("GET", `community_members?select=group_id&user_id=eq.${userId(s)}`, undefined, s);
  return new Set(rows.map((r) => r.group_id));
}

export async function createGroup(s: Session, g: { slug: string; name: string; description: string }) {
  const rows = await rest<Group[]>("POST", "community_groups", { slug: g.slug, name: g.name.trim(), description: g.description.trim() }, s, { Prefer: "return=representation" });
  return rows[0];
}
export const joinGroup = (s: Session, groupId: string) => rest("POST", "community_members", { group_id: groupId }, s, { Prefer: "resolution=ignore-duplicates" });
export const leaveGroup = (s: Session, groupId: string) =>
  rest("DELETE", `community_members?group_id=eq.${encodeURIComponent(groupId)}&user_id=eq.${userId(s)}`, undefined, s);

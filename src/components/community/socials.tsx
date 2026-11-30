// Social links on profiles: the networks, their icons, and turning "@name" or a pasted link into a safe URL.
export const SOCIAL_KEYS = ["linkedin", "x", "instagram", "facebook", "youtube", "github"] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];
export type Socials = Partial<Record<SocialKey, string>>;

export const SOCIAL: Record<SocialKey, { label: string; base: string; host: RegExp; d: string }> = {
  linkedin: { label: "LinkedIn", base: "https://www.linkedin.com/in/", host: /(^|\.)linkedin\.com$/,
    d: "M5 9h3v10H5zM6.5 4.5a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4zM10.5 9h2.9v1.4c.5-.9 1.6-1.6 3.1-1.6 3 0 3.5 2 3.5 4.5V19h-3v-5c0-1.2 0-2.6-1.6-2.6s-1.9 1.2-1.9 2.5V19h-3z" },
  x: { label: "X", base: "https://x.com/", host: /(^|\.)(x|twitter)\.com$/,
    d: "M4 4h4.6l4 5.6L17.4 4H20l-6.2 7.2L20.5 20h-4.6l-4.4-6.1L6.2 20H3.6l6.6-7.6z" },
  instagram: { label: "Instagram", base: "https://www.instagram.com/", host: /(^|\.)instagram\.com$/,
    d: "M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4zm4 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM17 6.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z" },
  facebook: { label: "Facebook", base: "https://www.facebook.com/", host: /(^|\.)(facebook|fb)\.com$/,
    d: "M14 8h2.5V4.5H14c-2.2 0-3.5 1.5-3.5 3.7V10H8v3.5h2.5V20H14v-6.5h2.4L17 10h-3V8.6c0-.4.3-.6.6-.6z" },
  youtube: { label: "YouTube", base: "https://www.youtube.com/@", host: /(^|\.)(youtube\.com|youtu\.be)$/,
    d: "M3 8.5a3 3 0 0 1 2.6-3C7.4 5.2 9.7 5 12 5s4.6.2 6.4.5a3 3 0 0 1 2.6 3v7a3 3 0 0 1-2.6 3c-1.8.3-4.1.5-6.4.5s-4.6-.2-6.4-.5a3 3 0 0 1-2.6-3zM10 9.2v5.6l4.8-2.8z" },
  github: { label: "GitHub", base: "https://github.com/", host: /(^|\.)github\.com$/,
    d: "M12 3a9 9 0 0 0-2.8 17.6c.4 0 .6-.2.6-.5v-1.7c-2.5.5-3-1.1-3-1.1-.4-1-1-1.3-1-1.3-.8-.6.1-.6.1-.6.9.1 1.4 1 1.4 1 .8 1.4 2.1 1 2.6.8.1-.6.3-1 .6-1.2-2-.2-4.1-1-4.1-4.4 0-1 .4-1.8 1-2.4-.1-.3-.4-1.2.1-2.4 0 0 .8-.3 2.5.9a8.6 8.6 0 0 1 4.6 0c1.7-1.2 2.5-.9 2.5-.9.5 1.2.2 2.1.1 2.4.6.6 1 1.4 1 2.4 0 3.4-2.1 4.2-4.1 4.4.3.3.6.8.6 1.6v2.4c0 .3.2.6.6.5A9 9 0 0 0 12 3z" },
};

/** "@kangqore", "kangqore" or a full link → a safe https URL on that network, or null */
export function socialUrl(key: SocialKey, value?: string) {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) {
    try { const u = new URL(v); return SOCIAL[key].host.test(u.hostname.replace(/^www\./, "")) && u.protocol === "https:" ? u.href : null; } catch { return null; }
  }
  const handle = v.replace(/^@/, "");
  return /^[A-Za-z0-9._-]{1,60}$/.test(handle) ? SOCIAL[key].base + handle : null;
}

export function SocialIcon({ k, size = 18 }: { k: SocialKey; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden><path d={SOCIAL[k].d} fillRule="evenodd" /></svg>;
}

/** row of icon links for the networks a member filled in */
export function SocialLinks({ socials }: { socials?: Socials | null }) {
  const items = SOCIAL_KEYS.map((k) => [k, socialUrl(k, socials?.[k])] as const).filter(([, u]) => u);
  if (!items.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {items.map(([k, u]) => (
        <a key={k} href={u!} target="_blank" rel="noopener nofollow ugc" aria-label={SOCIAL[k].label} title={SOCIAL[k].label}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[.06] text-white/80 ring-1 ring-white/10 transition hover:bg-white/[.12] hover:text-white">
          <SocialIcon k={k} />
        </a>
      ))}
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AtSign, Camera, EyeOff, Loader2, Lock, X } from "lucide-react";
import { updateMyName, type Session } from "@/lib/auth";
import { safeImage, savePublicProfile, uploadMedia, usernameLockedUntil, validUsername, type MyProfile } from "@/lib/community";
import { SOCIAL, SOCIAL_KEYS, SocialIcon, socialUrl, type Socials } from "./socials";
import { Avatar } from "./bits";

const field =
  "w-full rounded-lg border border-white/20 bg-transparent px-3 pb-2 pt-6 text-[17px] text-white outline-none transition focus:border-[#489ff1] focus:ring-1 focus:ring-[#489ff1]";

/** X-style "Edit profile" window: banner and photo (tap the camera), name, bio, location, website. */
export default function EditProfile({ session, name, profile, onClose, onSaved }: {
  session: Session; name: string; profile: MyProfile | null;
  onClose: () => void; onSaved: (name: string, p: Partial<MyProfile>) => void;
}) {
  const t = useTranslations("community.edit");
  const [fullName, setFullName] = useState(name);
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [location, setLocation] = useState(profile?.location ?? "");
  const [website, setWebsite] = useState(profile?.website ?? "");
  const [avatar, setAvatar] = useState<string | null>(safeImage(profile?.avatar_url));
  const [banner, setBanner] = useState<string | null>(safeImage(profile?.banner_url));
  const [username, setUsername] = useState(profile?.username ?? "");
  const [company, setCompany] = useState(profile?.company ?? "");
  const [designation, setDesignation] = useState(profile?.designation ?? "");
  const [socials, setSocials] = useState<Socials>((profile?.socials as Socials) ?? {});
  const [anonymous, setAnonymous] = useState(!!profile?.anonymous);
  const [isPrivate, setIsPrivate] = useState(!!profile?.private);
  const lockedUntil = usernameLockedUntil(profile);
  const usernameChanged = (profile?.username ?? "") !== username;
  const [uploading, setUploading] = useState<"" | "avatar" | "banner">("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const avatarIn = useRef<HTMLInputElement>(null), bannerIn = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);

  async function pick(which: "avatar" | "banner", f?: File) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setErr(t("imageOnly"));
    setUploading(which); setErr("");
    try {
      const m = await uploadMedia(session, f);
      (which === "avatar" ? setAvatar : setBanner)(m.url);
    } catch (x) {
      setErr(t((x as Error).message === "tooBig" ? "tooBig" : "uploadFailed"));
    } finally { setUploading(""); }
  }

  async function save() {
    if (fullName.trim().length < 1) return setErr(t("needName"));
    if (username && !validUsername(username)) return setErr(t("badUsername"));
    if (usernameChanged && lockedUntil) return setErr(t("usernameLocked", { date: lockedUntil.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) }));
    const badSocial = SOCIAL_KEYS.find((k) => socials[k]?.trim() && !socialUrl(k, socials[k]));
    if (badSocial) return setErr(t("badSocial", { network: SOCIAL[badSocial].label }));
    setBusy(true); setErr("");
    try {
      const cleanSocials = Object.fromEntries(SOCIAL_KEYS.filter((k) => socials[k]?.trim()).map((k) => [k, socials[k]!.trim()]));
      const extras: Partial<MyProfile> = {
        avatar_url: avatar, banner_url: banner, bio: bio.trim(), location: location.trim(), website: website.trim(),
        company: company.trim(), designation: designation.trim(), socials: cleanSocials, anonymous, private: isPrivate,
        ...(usernameChanged ? { username: username || null } : {}),
      };
      await savePublicProfile(session, extras);
      if (fullName.trim() !== name) await updateMyName(session, fullName);
      onSaved(fullName.trim(), extras);
      onClose();
    } catch (x) {
      const m = (x as Error).message;
      setErr(/duplicate|unique|23505/i.test(m) ? t("usernameTaken", { u: username }) : m);
    }
    finally { setBusy(false); }
  }

  const counter = (v: string, max: number) => <span className="absolute right-3 top-2 text-[12px] text-white/40">{v.length}/{max}</span>;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="edit-title" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-[#07080b] ring-1 ring-white/15">
        {/* header */}
        <div className="sticky top-0 z-10 flex items-center gap-6 bg-[#07080b]/90 px-4 py-3 backdrop-blur">
          <button onClick={onClose} aria-label={t("close")} className="rounded-full p-2 hover:bg-white/10"><X size={20} /></button>
          <h2 id="edit-title" className="flex-1 text-xl font-bold">{t("title")}</h2>
          <button onClick={save} disabled={busy || !!uploading} className="rounded-full bg-white px-5 py-1.5 text-[15px] font-bold text-black transition hover:bg-white/90 disabled:opacity-50">{busy ? t("saving") : t("save")}</button>
        </div>
        {/* banner */}
        <div className="relative h-44 bg-gradient-to-br from-[#2e67f0] via-[#489ff1] to-[#62d4f5]">
          {/* eslint-disable-next-line @next/next/no-img-element -- uploaded file */}
          {banner && <img src={banner} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} className="h-full w-full object-cover" />}
          <div className="absolute inset-0 flex items-center justify-center gap-4 bg-black/30">
            <button onClick={() => bannerIn.current?.click()} aria-label={t("changeBanner")} title={t("changeBanner")} className="rounded-full bg-black/60 p-3 hover:bg-black/80">
              {uploading === "banner" ? <Loader2 className="animate-spin" size={22} /> : <Camera size={22} />}
            </button>
            {banner && <button onClick={() => setBanner(null)} aria-label={t("removeBanner")} title={t("removeBanner")} className="rounded-full bg-black/60 p-3 hover:bg-black/80"><X size={22} /></button>}
          </div>
          <input ref={bannerIn} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { pick("banner", e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        {/* photo */}
        <div className="relative -mt-14 ml-4 inline-block rounded-full ring-4 ring-[#07080b]">
          <Avatar name={fullName || session.email} url={avatar} size={112} />
          <button onClick={() => avatarIn.current?.click()} aria-label={t("changePhoto")} title={t("changePhoto")}
            className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 hover:bg-black/55">
            {uploading === "avatar" ? <Loader2 className="animate-spin" size={22} /> : <Camera size={22} />}
          </button>
          <input ref={avatarIn} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { pick("avatar", e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        {avatar && <button onClick={() => setAvatar(null)} className="ml-3 text-[14px] text-white/50 hover:text-white">{t("removePhoto")}</button>}
        {/* fields */}
        <div className="space-y-5 p-4 pb-8">
          <label className="relative block"><span className="absolute left-3 top-1.5 text-[13px] text-white/50">{t("name")}</span>{counter(fullName, 50)}
            <input className={field} maxLength={50} value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
          <label className="relative block"><span className="absolute left-3 top-1.5 text-[13px] text-white/50">{t("bio")}</span>{counter(bio, 160)}
            <textarea className={`${field} resize-none`} rows={3} maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} /></label>
          <label className="relative block"><span className="absolute left-3 top-1.5 text-[13px] text-white/50">{t("location")}</span>{counter(location, 30)}
            <input className={field} maxLength={30} value={location} onChange={(e) => setLocation(e.target.value)} /></label>
          <label className="relative block"><span className="absolute left-3 top-1.5 text-[13px] text-white/50">{t("website")}</span>{counter(website, 100)}
            <input className={field} maxLength={100} inputMode="url" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
          <label className="relative block"><span className="absolute left-3 top-1.5 text-[13px] text-white/50">{t("designation")}</span>{counter(designation, 60)}
            <input className={field} maxLength={60} placeholder={t("designationPh")} value={designation} onChange={(e) => setDesignation(e.target.value)} /></label>
          <label className="relative block"><span className="absolute left-3 top-1.5 text-[13px] text-white/50">{t("company")}</span>{counter(company, 60)}
            <input className={field} maxLength={60} value={company} onChange={(e) => setCompany(e.target.value)} /></label>

          {/* username */}
          <div>
            <label className="relative block"><span className="absolute left-3 top-1.5 text-[13px] text-white/50">{t("username")}</span>
              <span className="pointer-events-none absolute left-3 top-[27px] text-white/40"><AtSign size={16} /></span>
              <input className={`${field} pl-8 lowercase`} maxLength={20} value={username} disabled={!!lockedUntil}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} /></label>
            <p className="mt-1.5 px-1 text-[13px] text-white/45">
              {lockedUntil ? t("usernameLocked", { date: lockedUntil.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) })
                : profile?.username ? t("usernameRuleChange") : t("usernameRuleFirst")}
            </p>
          </div>

          {/* social links */}
          <div>
            <p className="mb-2 px-1 text-[15px] font-semibold">{t("socials")}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {SOCIAL_KEYS.map((k) => (
                <label key={k} className="flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 focus-within:border-[#489ff1]">
                  <span className="text-white/60"><SocialIcon k={k} /></span>
                  <input className="w-full bg-transparent text-[15px] text-white outline-none placeholder-white/30" maxLength={200} placeholder={`${SOCIAL[k].label} @name`}
                    value={socials[k] ?? ""} onChange={(e) => setSocials({ ...socials, [k]: e.target.value })} />
                </label>
              ))}
            </div>
          </div>

          {/* privacy */}
          <div className="space-y-3 rounded-xl bg-white/[.03] p-4 ring-1 ring-white/10">
            <p className="text-[15px] font-semibold">{t("privacy")}</p>
            <Toggle on={anonymous} setOn={setAnonymous} icon={<EyeOff size={18} />} title={t("anonTitle")} text={t("anonText")} />
            <Toggle on={isPrivate} setOn={setIsPrivate} icon={<Lock size={18} />} title={t("privateTitle")} text={t("privateText")} disabled={anonymous} />
          </div>

          {err && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
          <p className="text-[13px] text-white/40">{t("public")}</p>
        </div>
      </div>
    </div>
  );
}

/** an on/off switch with a title and a short explanation */
function Toggle({ on, setOn, icon, title, text, disabled }: { on: boolean; setOn: (v: boolean) => void; icon: React.ReactNode; title: string; text: string; disabled?: boolean }) {
  return (
    <div className={`flex items-start gap-3 ${disabled ? "opacity-40" : ""}`}>
      <span className="mt-0.5 text-white/60">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">{title}</p>
        <p className="text-[13px] leading-snug text-white/50">{text}</p>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={title} disabled={disabled} onClick={() => setOn(!on)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-gradient-to-r from-[#2e67f0] to-[#62d4f5]" : "bg-white/15"}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

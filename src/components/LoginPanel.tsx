"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, Laptop, LogOut } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { mail } from "@/lib/brand";
import Logo from "./Logo";
import ShowcaseStack from "./ShowcaseStack";
import SignupDialog from "./SignupDialog";
import GoogleButton from "./GoogleButton";
import LicencesPanel from "./LicencesPanel";
import {
  dropPending, googleEnabled, googleReturn, googleReturnShown, loadAccount, NeedsProfile, resetPassword, signIn, signOut, startGoogle, whoIsHere,
  type Device, type Profile, type Session,
} from "@/lib/auth";

/** "rahul.sharma_92@x.com" → "Rahul Sharma" */
function nameFromEmail(email: string) {
  const local = email.split("@")[0] ?? "";
  return local.replace(/[0-9]+/g, " ").split(/[._\-+ ]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ").slice(0, 28);
}

const ago = (iso?: string) => {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`;
  return new Date(iso).toLocaleDateString();
};

export default function LoginPanel() {
  const t = useTranslations("account");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [account, setAccount] = useState<{ profile: Profile; devices: Device[] } | null>(null);
  const [signup, setSignup] = useState(false);
  // signed in with Google, but the MotherCAD profile is not made yet: the "Finish your profile" window comes first
  const [pending, setPending] = useState<Session | null>(null);
  const [finish, setFinish] = useState(false);
  const [googleOn, setGoogleOn] = useState(false);   // the button shows only when the accounts server has Google on
  const [googleBusy, setGoogleBusy] = useState(false);
  const router = useRouter();
  // where to return after logging in, e.g. /community/p/… (only paths on this site)
  const nextPage = () => {
    const n = new URLSearchParams(window.location.search).get("next");
    return n && n.startsWith("/") && !n.startsWith("//") ? n : undefined;
  };
  const goNext = () => {
    const n = nextPage();
    if (n) router.push(n);
  };

  async function onGoogle() {
    setMsg(null); setGoogleBusy(true);
    try {
      await startGoogle(nextPage());
    } catch {
      setGoogleBusy(false);
      setMsg({ kind: "error", text: t("googleFailed") });
    }
  }

  useEffect(() => {
    let off = false;
    const q = new URLSearchParams(window.location.search);
    const show = async () => {
      const w = await whoIsHere();
      if (off) return;
      setSession(w.session); setPending(w.pending); setFinish(!!w.pending);
      if (w.session) loadAccount(w.session).then((a) => { if (!off) setAccount(a); });
    };
    const back = googleReturn();
    if (back) {
      setGoogleBusy(true);
      setMsg({ kind: "info", text: t("googleBusy") });
      back.then(async (r) => {
        googleReturnShown();
        await show();
        if (off) return;
        setGoogleBusy(false);
        setMsg(r.kind === "error" ? { kind: "error", text: t("googleFailed") + (r.message ? ` (${r.message})` : "") } : null);
        if (r.kind === "in") goNext();
      });
    } else {
      show();
    }
    googleEnabled().then((on) => {
      if (off) return;
      setGoogleOn(on);
      // sent here from the www address, to start on the site's main address (see startGoogle); the mark is taken off
      // the address first, so the Back button from Google's page doesn't start it again
      if (on && !back && q.get("google") === "start") {
        q.delete("google");
        const rest = q.toString();
        history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
        onGoogle();
      }
    });
    // the Back button from Google's page brings this page back as it was left
    const shown = (e: PageTransitionEvent) => { if (e.persisted) setGoogleBusy(false); };
    window.addEventListener("pageshow", shown);
    // arriving from an email link: confirmed, or the link expired / was already used
    const link = q.get("link");
    if (link === "confirmed") setMsg({ kind: "info", text: t("linkConfirmed") });
    else if (link) setMsg({ kind: "error", text: t(link === "otp_expired" ? "linkExpired" : "linkError") });
    return () => { off = true; window.removeEventListener("pageshow", shown); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  const valid = /^\S+@\S+\.\S+$/.test(email.trim()) && password.length > 0;

  async function onLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true); setMsg(null);
    try {
      const s = await signIn(email.trim(), password);
      setSession(s); setPassword("");
      setAccount(await loadAccount(s));
      goNext();
    } catch (err) {
      if (err instanceof NeedsProfile) { setPassword(""); setPending(err.session); setFinish(true); }
      else setMsg({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function onForgot() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMsg({ kind: "info", text: t("forgotNeedsEmail") });
    setBusy(true); setMsg(null);
    try {
      await resetPassword(email.trim());
      setMsg({ kind: "info", text: t("forgotSent", { email: email.trim() }) });
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function onLogout() {
    if (session) await signOut(session);
    setSession(null); setAccount(null); setMsg(null);
  }

  // "Use a different account" in the Finish your profile step
  async function onOtherAccount() {
    setFinish(false); setPending(null); setMsg(null);
    await dropPending();
  }

  return (
    <div className="relative grid min-h-[calc(100vh-62px)] bg-[#07080b] lg:grid-cols-[1.15fr_1fr]">
      {/* soft seam between the halves: a light line that fades out at the top and bottom */}
      <div className="pointer-events-none absolute inset-y-0 left-[53.5%] hidden w-px bg-gradient-to-b from-transparent via-white/10 to-transparent lg:block" />
      {/* bottom fade into the footer, so the page and footer read as one surface */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-40 bg-gradient-to-b from-transparent to-[#050507]" />
      {/* left: the brand moment */}
      <div className="relative flex flex-col justify-center overflow-hidden px-6 py-14 sm:px-12 lg:px-16">
        <div className="pointer-events-none absolute -left-40 top-1/3 h-[520px] w-[520px] rounded-full bg-[#2e67f0]/20 blur-[120px]" />
        <div className="relative mx-auto w-full max-w-xl text-center">
          <h1 className="text-[clamp(2rem,4vw,3.3rem)] font-semibold leading-[1.1] tracking-tight">
            {t("headA")}{" "}
            <span className="bg-gradient-to-r from-[#2e67f0] via-[#489ff1] to-[#62d4f5] bg-clip-text text-transparent">{t("headB")}</span>
          </h1>
          <p className="mt-4 text-lg text-white/60">{t("lede")}</p>
          <div className="mt-12">
            <ShowcaseStack />
          </div>
        </div>
      </div>

      {/* right: the form */}
      <div className="relative z-20 flex items-center justify-center bg-gradient-to-r from-transparent via-[#0f1014]/80 to-[#121317] px-6 py-14 sm:px-12">
        <div className="w-full max-w-md">
          {!session && pending ? (
            <div>
              <Logo />
              <h2 className="mt-10 text-2xl font-semibold">{t("signup.finishTitle")}</h2>
              <p className="mt-3 text-[16px] leading-relaxed text-white/65">{t("signup.finishSub", { email: pending.email })}</p>
              <button type="button" onClick={() => setFinish(true)} className="btn btn-logo mt-8 w-full justify-center">{t("signup.finishTitle")}</button>
              <button type="button" onClick={onOtherAccount} className="mx-auto mt-6 block text-[16px] text-white/85 hover:text-white">{t("signup.otherAccount")}</button>
            </div>
          ) : !session ? (
            <form onSubmit={onLogin} noValidate>
              <Logo />
              <h2 className="mt-10 text-2xl font-semibold">{t("title")}</h2>
              <label className="mt-8 block">
                <span className="sr-only">{t("email")}</span>
                <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("email")}
                  className="w-full rounded-2xl border border-white/15 bg-[#1a1c21] px-5 py-4 text-[17px] text-white placeholder-white/45 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30" />
              </label>
              <label className="relative mt-4 block">
                <span className="sr-only">{t("password")}</span>
                <input type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("password")}
                  className="w-full rounded-2xl border border-white/15 bg-[#1a1c21] px-5 py-4 pr-14 text-[17px] text-white placeholder-white/45 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30" />
                {password && (
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? t("hide") : t("show")} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/55 hover:text-white">
                    {show ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                )}
              </label>
              <button type="submit" disabled={!valid || busy}
                className="btn btn-logo mt-6 w-full justify-center disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none">
                {busy ? t("busy") : t("login")}
              </button>
              {msg && (
                <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-[15px] ${msg.kind === "error" ? "bg-red-500/10 text-red-300" : "bg-[#489ff1]/10 text-[#9bd3ff]"}`}>{msg.text}</p>
              )}
              <button type="button" onClick={onForgot} className="mx-auto mt-6 block text-[16px] text-white/85 hover:text-white">{t("forgot")}</button>

              <div className="my-8 flex items-center gap-4 text-[13px] uppercase tracking-[0.2em] text-white/35">
                <span className="h-px flex-1 bg-white/10" />{t("or")}<span className="h-px flex-1 bg-white/10" />
              </div>
              {googleOn && <GoogleButton label={googleBusy ? t("googleBusy") : t("google")} onClick={onGoogle} disabled={googleBusy} />}
              <button type="button" onClick={() => { setMsg(null); setSignup(true); }} className={`btn w-full justify-center border border-[#489ff1]/70 text-[#7fc4ff] hover:border-[#62d4f5] hover:text-white ${googleOn ? "mt-3" : ""}`}>
                {t("create")}
              </button>
            </form>
          ) : (
            <div>
              <Logo />
              <p className="mt-10 font-mono text-[12px] uppercase tracking-[0.25em] text-[#62d4f5]">{t("signedIn")}</p>
              <h2 className="mt-2 text-3xl font-semibold">{account?.profile.full_name || nameFromEmail(session.email) || session.email}</h2>
              <p className="mt-1 text-white/60">{session.email}</p>
              {msg && <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-[15px] ${msg.kind === "error" ? "bg-red-500/10 text-red-300" : "bg-green-500/10 text-[#86efac]"}`}>{msg.text}</p>}

              <h3 className="mt-10 text-[13px] font-medium uppercase tracking-[0.2em] text-white/50">{t("computers")}</h3>
              <ul className="mt-3 space-y-2">
                {account === null && <li className="text-white/50">{t("loading")}</li>}
                {account && account.devices.length === 0 && <li className="text-white/60">{t("noComputers")}</li>}
                {account?.devices.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 rounded-xl bg-white/[.05] px-4 py-3">
                    <Laptop size={20} className="text-[#7fc4ff]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{d.name || t("unnamed")}</p>
                      <p className="text-[13px] text-white/50">{[d.os, ago(d.last_seen)].filter(Boolean).join(" · ")}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[14px] text-white/45">{t("manageInApp")}</p>

              <LicencesPanel session={session} />

              <div className="mt-10 flex flex-col gap-3">
                <Link href="/download" className="btn btn-logo justify-center">{t("download")}</Link>
                <button onClick={onLogout} className="btn justify-center border border-white/20 text-white/85 hover:border-white/50"><LogOut size={18} /> {t("logout")}</button>
              </div>
            </div>
          )}
          <a href={mail("MotherCAD account help")} className="mt-10 block text-center text-[14px] text-white/45 hover:text-white/80">{t("help")}</a>
        </div>
      </div>
      {finish && pending && !session && (
        <SignupDialog
          initialEmail={pending.email}
          pending={pending}
          onClose={() => setFinish(false)}
          onOther={onOtherAccount}
          onDone={async (s) => {
            setFinish(false); setPending(null);
            if (s) { setSession(s); setAccount(await loadAccount(s)); goNext(); }
          }}
        />
      )}
      {signup && (
        <SignupDialog
          initialEmail={email}
          google={googleOn ? <GoogleButton label={googleBusy ? t("googleBusy") : t("google")} onClick={onGoogle} disabled={googleBusy} /> : undefined}
          onClose={() => setSignup(false)}
          onDone={async (s, mail) => {
            setSignup(false);
            if (s) { setSession(s); setAccount(await loadAccount(s)); goNext(); return; }
            setEmail(mail); setPassword("");
            setMsg({ kind: "info", text: t("signup.confirm", { email: mail }) });
          }}
        />
      )}
    </div>
  );
}

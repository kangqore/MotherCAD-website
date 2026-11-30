"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, Download, KeyRound, LogOut, WifiOff } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { currentSession, formatMachineCode, makeUnlockKey, signIn, signOut, validMachineCode, type Session, type UnlockKey } from "@/lib/auth";

const field =
  "w-full rounded-2xl border border-white/15 bg-[#1a1c21] px-5 py-4 text-[17px] text-white placeholder-white/40 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30";

/**
 * mothercad.com/unlock: for a MotherCAD computer with no internet. The app shows its machine code and a QR
 * code for /unlock?m=CODE; here the owner signs in and gets an unlock key to paste into the app or carry on
 * a USB stick.
 */
export default function UnlockPanel() {
  const t = useTranslations("unlock");
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<UnlockKey | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    currentSession().then(setSession);
    const m = new URLSearchParams(window.location.search).get("m");
    if (m) setCode(formatMachineCode(m)); // from the app's QR code
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return setErr(t("needLogin"));
    setBusy(true); setErr("");
    try { setSession(await signIn(email.trim(), password)); setPassword(""); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  }

  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    if (!validMachineCode(code)) return setErr(t("badCode"));
    setBusy(true); setErr("");
    try { setResult(await makeUnlockKey(session, code)); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  }

  function copy() {
    if (!result) return;
    navigator.clipboard?.writeText(result.key).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); });
  }
  function download() {
    if (!result) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([result.key + "\n"], { type: "text/plain" }));
    a.download = `MotherCAD-unlock-${result.machine_code}.mcunlock`; // the app's "Load unlock key" opens .mcunlock
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const until = result ? new Date(result.expires + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "";

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-[#2e67f0]/15 blur-[130px]" />
      <div className="container-k relative grid gap-10 py-16 lg:grid-cols-[1fr_1.05fr] lg:items-start lg:py-24">
        {/* how it works */}
        <div>
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2e67f0] to-[#62d4f5] shadow-[0_12px_40px_-12px_rgba(46,103,240,.9)]"><WifiOff size={26} /></span>
          <h1 className="mt-6 text-[clamp(2.2rem,4.5vw,3.4rem)] font-semibold leading-tight tracking-tight">{t("title")}</h1>
          <p className="mt-4 max-w-lg text-lg text-white/65">{t("intro")}</p>
          <ol className="mt-8 space-y-4">
            {[1, 2, 3].map((n) => (
              <li key={n} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-[15px] font-semibold">{n}</span>
                <span className="pt-1 text-white/75">{t(`step${n}`)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-[14px] text-white/45">{t("note")}</p>
        </div>

        {/* the card */}
        <div className="rounded-3xl bg-[#121317] p-7 ring-1 ring-white/10 sm:p-9">
          {session === undefined ? (
            <div className="h-56 animate-pulse rounded-2xl bg-white/[.04]" />
          ) : result ? (
            <div>
              <p className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#4ade80]"><Check size={18} /> {t("readyTitle")}</p>
              <p className="mt-2 text-white/65">{t("readyText", { code: result.machine_code, date: until })}</p>
              <textarea readOnly value={result.key} rows={6} onFocus={(e) => e.currentTarget.select()}
                className="mt-5 w-full resize-none break-all rounded-2xl border border-white/10 bg-black/40 p-4 font-mono text-[12.5px] leading-relaxed text-[#9bd3ff] outline-none" />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button onClick={copy} className="btn btn-logo justify-center"><Copy size={18} /> {copied ? t("copied") : t("copy")}</button>
                <button onClick={download} className="btn justify-center border border-white/20 text-white/85 hover:border-white/50"><Download size={18} /> {t("download")}</button>
              </div>
              <p className="mt-4 text-[14px] leading-relaxed text-white/55">{t("howToUse")}</p>
              <button onClick={() => { setResult(null); setCode(""); }} className="mt-6 text-[15px] text-[#7fc4ff] hover:underline">{t("another")}</button>
            </div>
          ) : !session ? (
            <form onSubmit={login} noValidate>
              <h2 className="text-2xl font-semibold">{t("loginTitle")}</h2>
              <p className="mt-1 text-white/55">{t("loginSub")}</p>
              {code && <p className="mt-4 rounded-xl bg-[#2e67f0]/10 px-4 py-2.5 font-mono text-[15px] text-[#9bd3ff]">{t("forCode")} {code}</p>}
              <input className={`${field} mt-5`} type="email" autoComplete="email" placeholder={t("email")} value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} />
              <input className={`${field} mt-3`} type="password" autoComplete="current-password" placeholder={t("password")} value={password} onChange={(e) => { setPassword(e.target.value); setErr(""); }} />
              {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
              <button disabled={busy} className="btn btn-logo mt-5 w-full justify-center disabled:opacity-50">{busy ? t("working") : t("login")}</button>
              <p className="mt-4 text-center text-[14px] text-white/45">{t("noAccount")} <Link href="/account" className="text-[#7fc4ff] hover:underline">{t("createOrReset")}</Link></p>
            </form>
          ) : (
            <form onSubmit={make} noValidate>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold">{t("makeTitle")}</h2>
                  <p className="mt-1 text-white/55">{t("signedInAs", { email: session.email })}</p>
                </div>
                <button type="button" onClick={async () => { await signOut(session); setSession(null); }} aria-label={t("logout")} title={t("logout")}
                  className="rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white"><LogOut size={18} /></button>
              </div>
              <label className="mt-6 block text-[14px] text-white/60">{t("codeLabel")}</label>
              <input autoFocus={!code} className={`${field} mt-1.5 text-center font-mono text-[22px] uppercase tracking-[0.12em]`} placeholder="K7QM-2HXA-9RCP-TB4E"
                inputMode="text" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={19}
                value={code} onChange={(e) => { setCode(formatMachineCode(e.target.value)); setErr(""); }} />
              <p className="mt-2 text-[13px] text-white/40">{t("codeHint")}</p>
              {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
              <button disabled={busy} className="btn btn-logo mt-5 w-full justify-center disabled:opacity-50"><KeyRound size={18} /> {busy ? t("working") : t("make")}</button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

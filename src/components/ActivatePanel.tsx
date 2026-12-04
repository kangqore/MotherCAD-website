"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Download, Eye, EyeOff, FileUp, KeyRound, Lock, LogOut, Mail, MonitorOff, Upload } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { activateOffline, currentSession, readActivationRequest, signIn, signOut, type OfflineRequest, type OfflineResult, type Session } from "@/lib/auth";

const field =
  "w-full rounded-2xl border border-white/15 bg-[#1a1c21] px-5 py-4 text-[17px] text-white placeholder-white/40 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30";

/**
 * mothercad.com/activate: activating a MotherCAD computer that has no internet. On that computer, Licence →
 * Save activation request gives a .mcreq file; the licence's owner uploads it here and downloads the activation
 * file (.mclease) to load back on the computer. The server takes a seat and decides who may do this.
 */
export default function ActivatePanel() {
  const t = useTranslations("activate");
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [req, setReq] = useState<OfflineRequest | null>(null);
  const [fileName, setFileName] = useState("");
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState<OfflineResult | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { currentSession().then(setSession); }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return setErr(t("needLogin"));
    setBusy(true); setErr("");
    try { setSession(await signIn(email.trim(), password)); setPassword(""); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    setErr(""); setResult(null);
    if (f.size > 64 * 1024) { setReq(null); return setErr(t("notRequest")); }
    try { setReq(readActivationRequest(await f.text())); setFileName(f.name); }
    catch { setReq(null); setFileName(""); setErr(t("notRequest")); }
  }

  async function activate() {
    if (!session || !req) return;
    setBusy(true); setErr("");
    try { setResult(await activateOffline(session, req)); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  }

  function download() {
    if (!result || !req) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([result.lease + "\n"], { type: "text/plain" }));
    a.download = `MotherCAD-activation-${req.machine_code || "computer"}.mclease`;  // the app's "Offline activation file…" opens .mclease
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const date = (d: string | null) => (d ? new Date(d + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "");

  const card = session === undefined ? (
    <div className="h-72 animate-pulse rounded-[23px] bg-[#121317]" />
  ) : !session ? (
    <form onSubmit={login} noValidate className="rounded-[23px] bg-[#121317] p-6 sm:p-8">
      <h2 className="text-[26px] font-semibold tracking-tight">{t("loginTitle")}</h2>
      <p className="mt-1 text-white/55">{t("loginSub")}</p>
      <label className="relative mt-6 block">
        <Mail size={19} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-white/40" />
        <input className={field} style={{ paddingLeft: "3.25rem" }} type="email" inputMode="email" autoComplete="email" placeholder={t("email")}
          value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} />
      </label>
      <label className="relative mt-3 block">
        <Lock size={19} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-white/40" />
        <input className={field} style={{ paddingLeft: "3.25rem", paddingRight: "3.5rem" }} type={showPw ? "text" : "password"} autoComplete="current-password"
          placeholder={t("password")} value={password} onChange={(e) => { setPassword(e.target.value); setErr(""); }} />
        <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={t("showPw")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-white/45 hover:bg-white/10 hover:text-white">
          {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </label>
      {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
      <button disabled={busy} className="btn btn-logo mt-5 w-full justify-center py-4 text-[17px] disabled:opacity-50">{busy ? t("working") : t("login")}</button>
      <p className="mt-4 text-center text-[14px]"><Link href="/account" className="text-[#7fc4ff] hover:underline">{t("forgot")}</Link></p>
    </form>
  ) : result ? (
    <div className="rounded-[23px] bg-[#121317] p-6 sm:p-8">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16a34a]/15 text-[#4ade80] ring-1 ring-[#4ade80]/25"><Check size={24} /></span>
      <h2 className="mt-4 text-[26px] font-semibold tracking-tight">{t("readyTitle")}</h2>
      <p className="mt-2 text-white/65">{t("readyText", { name: req?.device_name || req?.machine_code || "", date: date(result.until) })}</p>
      <div className="mt-5 grid grid-cols-2 gap-3 text-[14px]">
        <div className="rounded-xl bg-white/[.04] px-4 py-3 ring-1 ring-white/5"><p className="text-[12px] text-white/40">{t("seat")}</p><p className="mt-0.5 font-semibold">{t("seatOf", { n: result.seat, of: result.seats })}</p></div>
        <div className="rounded-xl bg-white/[.04] px-4 py-3 ring-1 ring-white/5"><p className="text-[12px] text-white/40">{t("until")}</p><p className="mt-0.5 font-semibold">{date(result.until)}</p></div>
      </div>
      <button onClick={download} className="btn btn-logo mt-6 w-full justify-center py-4 text-[17px]"><Download size={19} /> {t("download")}</button>
      <p className="mt-4 text-[14px] leading-relaxed text-white/55">{t("howToUse")}</p>
      <button onClick={() => { setResult(null); setReq(null); setFileName(""); }} className="mt-5 text-[15px] text-[#7fc4ff] hover:underline">{t("another")}</button>
    </div>
  ) : (
    <div className="rounded-[23px] bg-[#121317] p-6 sm:p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[26px] font-semibold tracking-tight">{t("uploadTitle")}</h2>
          <p className="mt-1 text-white/55">{t("signedInAs", { email: session.email })}</p>
        </div>
        <button onClick={async () => { await signOut(session); setSession(null); }} aria-label={t("logout")} title={t("logout")}
          className="rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white"><LogOut size={18} /></button>
      </div>
      <button type="button" onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
        className={`mt-6 flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition ${drag ? "border-[#489ff1] bg-[#2e67f0]/10" : req ? "border-[#4ade80]/40 bg-[#16a34a]/5" : "border-white/15 hover:border-white/30 hover:bg-white/[.03]"}`}>
        {req ? <FileUp size={30} className="text-[#4ade80]" /> : <Upload size={30} className="text-white/40" />}
        <span className="mt-3 font-semibold">{req ? fileName : t("drop")}</span>
        <span className="mt-1 text-[13.5px] text-white/50">{req ? t("forComputer", { name: req.device_name || req.machine_code || "?" }) : t("dropHint")}</span>
      </button>
      <input ref={input} type="file" accept=".mcreq,application/json" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
      <button disabled={busy || !req} onClick={activate} className="btn btn-logo mt-5 w-full justify-center py-4 text-[17px] disabled:opacity-40"><KeyRound size={19} /> {busy ? t("working") : t("make")}</button>
      <p className="mt-4 text-center text-[13px] text-white/40">{t("ownerOnly")}</p>
    </div>
  );

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-48 left-1/4 h-[460px] w-[760px] -translate-x-1/2 rounded-full bg-[#2e67f0]/15 blur-[140px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      <div className="container-k relative grid gap-10 py-10 sm:py-16 lg:grid-cols-[1.1fr_460px] lg:gap-x-16 lg:py-24">
        <div className="lg:col-start-1 lg:row-start-1">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/[.06] px-3 py-1 text-[13px] text-white/70 ring-1 ring-white/10"><MonitorOff size={15} className="text-[#7fc4ff]" /> {t("eyebrow")}</span>
          <h1 className="mt-4 text-[clamp(2.1rem,5vw,3.6rem)] font-semibold leading-[1.05] tracking-tight">{t("heroA")} <span className="bg-gradient-to-r from-[#489ff1] to-[#62d4f5] bg-clip-text text-transparent">{t("heroB")}</span></h1>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-white/60">{t("intro")}</p>
        </div>
        <div className="rounded-3xl bg-gradient-to-b from-[#489ff1]/50 via-white/10 to-white/[.04] p-px shadow-[0_40px_100px_-40px_rgba(46,103,240,.7)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">{card}</div>
        <div className="lg:col-start-1 lg:row-start-2">
          <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-white/40">{t("howTitle")}</p>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <li key={n} className="rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/[.07]">
                <span className="text-[12px] font-semibold text-white/35">0{n}</span>
                <p className="mt-2 text-[14px] leading-relaxed text-white/70">{t(`step${n}`)}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-[13px] text-white/40">{t("note")}</p>
        </div>
      </div>
    </section>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Download, Eye, EyeOff, FileUp, KeyRound, Laptop, LogOut, MonitorOff, Smartphone, Upload, Usb, WifiOff } from "lucide-react";
import AuthSplit from "./AuthSplit";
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
    <div className="mt-10 h-72 animate-pulse rounded-2xl bg-white/[.04]" />
  ) : !session ? (
    <form onSubmit={login} noValidate className="mt-10">
      <h2 className="text-2xl font-semibold">{t("loginTitle")}</h2>
      <p className="mt-1 text-white/55">{t("loginSub")}</p>
      <label className="mt-8 block">
        <input className={field} type="email" inputMode="email" autoComplete="email" placeholder={t("email")}
          value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} />
      </label>
      <label className="relative mt-4 block">
        <input className={field} style={{ paddingRight: "3.5rem" }} type={showPw ? "text" : "password"} autoComplete="current-password"
          placeholder={t("password")} value={password} onChange={(e) => { setPassword(e.target.value); setErr(""); }} />
        {password && (
          <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={t("showPw")} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/55 hover:text-white">
            {showPw ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
      </label>
      {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
      <button disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim()) || !password}
        className="btn btn-logo mt-6 w-full justify-center disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none">{busy ? t("working") : t("login")}</button>
      <Link href="/account" className="mx-auto mt-6 block w-fit text-[16px] text-white/85 hover:text-white">{t("forgot")}</Link>
      <div className="my-8 flex items-center gap-4 text-[13px] uppercase tracking-[0.2em] text-white/35">
        <span className="h-px flex-1 bg-white/10" />{t("or")}<span className="h-px flex-1 bg-white/10" />
      </div>
      <Link href="/pricing" className="btn w-full justify-center border border-[#489ff1]/70 text-[#7fc4ff] hover:border-[#62d4f5] hover:text-white">{t("buy")}</Link>
    </form>
  ) : result ? (
    <div className="mt-10">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16a34a]/15 text-[#4ade80] ring-1 ring-[#4ade80]/25"><Check size={24} /></span>
      <h2 className="mt-4 text-2xl font-semibold">{t("readyTitle")}</h2>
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
    <div className="mt-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">{t("uploadTitle")}</h2>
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

  // the idea in one picture: offline computer → USB → phone, with the files that travel
  const visual = (
    <div aria-hidden className="relative mx-auto h-[300px] w-full max-w-[520px] select-none sm:h-[330px]">
      <div className="absolute inset-x-6 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-[#2e67f0]/0 via-[#489ff1]/60 to-[#62d4f5]/0" />
      {/* the offline computer */}
      <div className="absolute left-0 top-1/2 w-[46%] -translate-y-1/2 -rotate-3 rounded-2xl bg-[#121317] p-4 shadow-2xl ring-1 ring-white/10">
        <div className="flex items-center gap-2 text-[12px] text-white/50"><Laptop size={15} className="text-[#7fc4ff]" /> MotherCAD</div>
        <div className="mt-3 space-y-1.5">
          <div className="h-2 w-4/5 rounded bg-white/10" /><div className="h-2 w-3/5 rounded bg-white/10" /><div className="h-2 w-2/3 rounded bg-white/10" />
        </div>
        <div className="mt-4 rounded-lg bg-[#2e67f0]/15 px-2.5 py-1.5 text-left font-mono text-[11px] text-[#9bd3ff] ring-1 ring-[#489ff1]/25">activation.mcreq</div>
      </div>
      {/* the phone */}
      <div className="absolute right-2 top-1/2 w-[32%] -translate-y-1/2 rotate-3 rounded-[26px] bg-[#121317] p-3 shadow-2xl ring-1 ring-white/15">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" />
        <div className="flex items-center gap-1.5 text-[11px] text-white/50"><Smartphone size={13} className="text-[#7fc4ff]" /> mothercad.com</div>
        <div className="mt-3 flex flex-col items-center rounded-xl bg-[#16a34a]/10 py-4 ring-1 ring-[#4ade80]/25">
          <Check size={20} className="text-[#4ade80]" />
          <span className="mt-1 text-[11px] font-semibold text-[#4ade80]">Seat 3 / 10</span>
        </div>
        <div className="mt-2.5 rounded-lg bg-white/[.06] px-2 py-1.5 text-center font-mono text-[10.5px] text-white/70">.mclease ↓</div>
      </div>
      {/* the USB stick in between */}
      <div className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-[#2e67f0] to-[#62d4f5] shadow-[0_12px_40px_-8px_rgba(46,103,240,.9)]">
        <Usb size={24} />
      </div>
      {/* floating chips, like the account page */}
      <span className="absolute left-2 top-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-black shadow-lg sm:left-6">
        <WifiOff size={13} className="text-red-500" /> {t("chipOffline")}
      </span>
      <span className="absolute bottom-4 right-0 rounded-full bg-gradient-to-r from-[#2e67f0] to-[#62d4f5] px-3 py-1 text-[12px] font-semibold text-white shadow-lg sm:right-4">
        {t("chipUntil")}
      </span>
    </div>
  );

  const steps = (
    <ol className="grid gap-2 sm:grid-cols-3">
      {[1, 2, 3].map((n) => (
        <li key={n} className="flex items-start gap-2.5 rounded-xl bg-white/[.03] p-3 ring-1 ring-white/[.06] sm:block">
          <span className="text-[12px] font-semibold text-[#7fc4ff]">0{n}</span>
          <p className="text-[13px] leading-relaxed text-white/60 sm:mt-1.5">{t(`stepShort${n}`)}</p>
        </li>
      ))}
    </ol>
  );

  return (
    <AuthSplit headA={t("heroA")} headB={t("heroB")} lede={t("intro")} visual={visual} below={steps}>
      {card}
      <p className="mt-10 flex items-center justify-center gap-1.5 text-center text-[13px] text-white/40"><MonitorOff size={14} /> {t("note")}</p>
    </AuthSplit>
  );
}

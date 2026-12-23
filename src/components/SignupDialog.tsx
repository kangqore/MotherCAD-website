"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Eye, EyeOff, X } from "lucide-react";
import { checkPassword, completeProfile, googleName, normalizePhone, signUp, validPhone, type Session } from "@/lib/auth";

const CODES = ["+91", "+1", "+44", "+971", "+966", "+61", "+49", "+33", "+86", "+81", "+65", "+880", "+977", "+94", "+92"];

const field =
  "w-full rounded-xl border border-white/15 bg-[#1a1c21] px-4 py-3 text-[16px] text-white placeholder-white/40 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30";

/**
 * "Create new account" window: the same fields and rules as the app's sign-up, on the same accounts server.
 * onDone(session) when the server signs the user in straight away; onDone(null, email) when it sends a
 * confirmation email first.
 * With `pending` (signed in with Google, no MotherCAD profile yet) the same form finishes that account instead: the
 * email is Google's, and the password is for the app, which signs in with email and password.
 */
export default function SignupDialog({ initialEmail, pending, google, onClose, onOther, onDone }: {
  initialEmail: string;
  pending?: Session;
  /** the "Continue with Google" button, shown above the form when Google sign-in is on */
  google?: React.ReactNode;
  onClose: () => void;
  /** "Use a different account" (with `pending`) */
  onOther?: () => void;
  onDone: (s: Session | null, email: string) => void;
}) {
  const t = useTranslations("account.signup");
  const ta = useTranslations("account");
  const [f, setF] = useState({ name: pending ? googleName(pending) : "", company: "", email: pending?.email || initialEmail, emp: "", code: "+91", phone: "", code2: "+91", phone2: "", address: "", pw: "", pw2: "" });
  const [agree, setAgree] = useState(false);
  const [usage, setUsage] = useState<"personal" | "professional" | "">("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [privacy, setPrivacy] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { setF({ ...f, [k]: e.target.value }); setErr(""); };

  useEffect(() => {
    first.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (privacy !== null ? setPrivacy(null) : onClose());
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose, privacy]);

  async function openPrivacy(e: React.MouseEvent) {
    e.preventDefault();
    setPrivacy("…");
    setPrivacy(await fetch("/legal/privacy.txt").then((r) => r.text()).catch(() => t("privacyFail")));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const phone = normalizePhone(f.code, f.phone);
    const phone2 = f.phone2.trim() ? normalizePhone(f.code2, f.phone2) : "";
    const pwErr = checkPassword(f.pw);
    const problem =
      !f.name.trim() ? t("needName")
      : !pending && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim()) ? t("needEmail")
      : usage === "professional" && !f.emp.trim() ? t("needEmp")  // personal use needs no employee number
      : !validPhone(phone) ? t("needPhone")
      : phone2 && !validPhone(phone2) ? t("needPhone2")
      : phone2 && phone2 === phone ? t("samePhone")
      : !f.address.trim() ? t("needAddress")
      : pwErr ? t(pwErr)
      : f.pw !== f.pw2 ? t("pwMatch")
      : !usage ? t("needUsage")
      : !agree ? t("needAgree")
      : "";
    if (problem) return setErr(problem);
    setBusy(true); setErr("");
    try {
      const details = { fullName: f.name.replace(/\s+/g, " ").trim(), company: f.company.trim(), address: f.address.trim(), altPhone: phone2, employeeNumber: f.emp.trim(), phone, password: f.pw, usage: usage as "personal" | "professional" };
      const s = pending ? await completeProfile(details) : await signUp({ ...details, email: f.email.trim() });
      onDone(s, f.email.trim());
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="signup-title"
        className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-[#121317] p-7 shadow-[0_40px_80px_-20px_rgba(0,0,0,.9)] ring-1 ring-white/10 sm:p-9">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-[#2e67f0]/25 blur-3xl" />
        <button onClick={onClose} aria-label={t("close")} className="absolute right-5 top-5 rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white"><X size={20} /></button>

        {privacy === null ? (
          <form onSubmit={submit} noValidate className="relative">
            <h2 id="signup-title" className="text-2xl font-semibold">{pending ? t("finishTitle") : t("title")}</h2>
            <p className="mt-1 text-[15px] text-white/55">{pending ? t("finishSub", { email: pending.email }) : t("sub")}</p>

            {google && !pending && (
              <div className="mt-6">
                {google}
                <div className="mt-6 flex items-center gap-4 text-[13px] uppercase tracking-[0.2em] text-white/35">
                  <span className="h-px flex-1 bg-white/10" />{ta("or")}<span className="h-px flex-1 bg-white/10" />
                </div>
              </div>
            )}

            <div className={`${google && !pending ? "mt-6" : "mt-7"} grid gap-3 sm:grid-cols-2`}>
              <input ref={first} className={field} placeholder={t("name")} autoComplete="name" value={f.name} onChange={set("name")} />
              <input className={field} placeholder={t("company")} autoComplete="organization" value={f.company} onChange={set("company")} />
              <input className={`${field} ${pending ? "cursor-not-allowed text-white/55" : ""}`} placeholder={t("email")} type="email" autoComplete="email" value={f.email} onChange={set("email")} readOnly={!!pending} />
              <input className={field} placeholder={usage === "personal" ? t("empOptional") : t("emp")} value={f.emp} onChange={set("emp")} />
              <div className="flex gap-2">
                <div className="relative w-[104px] shrink-0">
                  <select aria-label={t("code")} className={`${field} cursor-pointer appearance-none !pl-4 !pr-9`} value={f.code} onChange={set("code")}>
                    {CODES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <ChevronDown size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60" />
                </div>
                <input className={`${field} min-w-0 flex-1`} placeholder={t("phone")} type="tel" autoComplete="tel-national" value={f.phone} onChange={set("phone")} />
              </div>
              <div className="flex gap-2">
                <div className="relative w-[104px] shrink-0">
                  <select aria-label={t("code2")} className={`${field} cursor-pointer appearance-none !pl-4 !pr-9`} value={f.code2} onChange={set("code2")}>
                    {CODES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <ChevronDown size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60" />
                </div>
                <input className={`${field} min-w-0 flex-1`} placeholder={t("phone2")} type="tel" value={f.phone2} onChange={set("phone2")} />
              </div>
              <textarea rows={2} className={`${field} resize-none sm:col-span-2`} placeholder={t("address")} autoComplete="street-address" value={f.address} onChange={set("address")} />
              {pending && <p className="px-1 pt-1 text-[14px] text-white/60 sm:col-span-2">{t("finishPw")}</p>}
              <div className="relative">
                <input className={`${field} pr-12`} placeholder={t("pw")} type={show ? "text" : "password"} autoComplete="new-password" value={f.pw} onChange={set("pw")} />
                {f.pw && (
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? t("hide") : t("show")} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/55 hover:text-white">
                    {show ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                )}
              </div>
              <input className={field} placeholder={t("pw2")} type={show ? "text" : "password"} autoComplete="new-password" value={f.pw2} onChange={set("pw2")} />
              <div className="sm:col-span-2"><PasswordMeter pw={f.pw} t={t} /></div>
            </div>

            <fieldset className="mt-5">
              <legend className="text-[15px] text-white/75">{t("usageQ")}</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(["personal", "professional"] as const).map((u) => (
                  <label key={u} className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-3 text-[15px] ring-1 transition ${usage === u ? "bg-[#2e67f0]/15 ring-[#489ff1]" : "bg-white/[.04] ring-white/10 hover:ring-white/25"}`}>
                    <input type="radio" name="usage" checked={usage === u} onChange={() => { setUsage(u); setErr(""); }} className="accent-[#489ff1]" />
                    {t(u === "personal" ? "usagePersonal" : "usageProfessional")}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="mt-5 flex cursor-pointer items-start gap-3 text-[15px] text-white/75">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-4 w-4 accent-[#489ff1]" />
              <span>{t("agreeA")} <a href="/legal/privacy.txt" onClick={openPrivacy} className="text-[#7fc4ff] underline-offset-2 hover:underline">{t("privacy")}</a></span>
            </label>

            {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}

            <button type="submit" disabled={busy} className="btn btn-logo mt-6 w-full justify-center disabled:opacity-50">{busy ? t("busy") : pending ? t("finish") : t("create")}</button>
            <button type="button" onClick={pending ? onOther ?? onClose : onClose} className="mx-auto mt-4 block text-[15px] text-white/60 hover:text-white">{pending ? t("otherAccount") : t("haveAccount")}</button>
          </form>
        ) : (
          <div className="relative">
            <button onClick={() => setPrivacy(null)} className="text-[15px] text-[#7fc4ff] hover:underline">← {t("back")}</button>
            <pre className="mt-4 max-h-[65vh] overflow-y-auto whitespace-pre-wrap font-sans text-[14px] leading-relaxed text-white/80">{privacy}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

function PasswordMeter({ pw, t }: { pw: string; t: ReturnType<typeof useTranslations> }) {
  if (!pw) return null;
  const checks = [
    { ok: pw.length >= 8, label: t("rule8") },
    { ok: /\p{L}/u.test(pw), label: t("ruleLetter") },
    { ok: /\d/.test(pw), label: t("ruleNumber") },
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[13px]">
      {checks.map((c) => (
        <li key={c.label} className={c.ok ? "text-[#4ade80]" : "text-white/45"}>{c.ok ? "✓" : "○"} {c.label}</li>
      ))}
    </ul>
  );
}

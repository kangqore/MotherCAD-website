"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { checkPassword, currentSession, setNewPassword, type Session } from "@/lib/auth";

const field =
  "w-full rounded-2xl border border-white/15 bg-[#1a1c21] px-5 py-4 text-[17px] text-white placeholder-white/45 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30";

/** "Choose a new password", reached from the reset email (the link signs the visitor in first). */
export default function ResetPassword() {
  const t = useTranslations("account.reset");
  const tr = useTranslations("account.signup");
  const router = useRouter();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  // the link handler may still be saving the session when this page opens
  useEffect(() => {
    let tries = 0;
    const check = () => currentSession().then((s) => { if (s || tries++ > 10) setSession(s); else setTimeout(check, 200); });
    check();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    const rule = checkPassword(pw);
    if (rule) return setErr(tr(rule));
    if (pw !== pw2) return setErr(tr("pwMatch"));
    setBusy(true); setErr("");
    try {
      await setNewPassword(session, pw);
      setDone(true);
      setTimeout(() => router.push("/account"), 1800);
    } catch (x) {
      const m = (x as Error).message;
      setErr(/different from the old|same password/i.test(m) ? t("same") : m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="relative flex min-h-[calc(100vh-62px)] items-center justify-center overflow-hidden px-6 py-16">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[800px] -translate-x-1/2 rounded-full bg-[#2e67f0]/15 blur-[130px]" />
      <div className="relative w-full max-w-md rounded-3xl bg-[#121317] p-8 ring-1 ring-white/10 sm:p-10">
        {session === undefined ? (
          <div className="h-48 animate-pulse rounded-2xl bg-white/[.04]" />
        ) : done ? (
          <div className="text-center">
            <CheckCircle2 size={48} className="mx-auto text-[#4ade80]" />
            <h1 className="mt-4 text-2xl font-semibold">{t("doneTitle")}</h1>
            <p className="mt-2 text-white/60">{t("doneText")}</p>
          </div>
        ) : !session ? (
          <div className="text-center">
            <h1 className="text-2xl font-semibold">{t("expiredTitle")}</h1>
            <p className="mt-3 text-white/60">{t("expiredText")}</p>
            <Link href="/account" className="btn btn-logo mt-8 w-full justify-center">{t("again")}</Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h1 className="text-2xl font-semibold">{t("title")}</h1>
            <p className="mt-1 text-white/55">{t("sub", { email: session.email })}</p>
            <div className="relative mt-7">
              <input autoFocus className={`${field} pr-14`} type={show ? "text" : "password"} autoComplete="new-password" placeholder={t("new")} value={pw} onChange={(e) => { setPw(e.target.value); setErr(""); }} />
              {pw && (
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? tr("hide") : tr("show")} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/55 hover:text-white">
                  {show ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              )}
            </div>
            {pw && (
              <ul className="mt-2 flex flex-wrap gap-x-4 px-1 text-[13px]">
                {[[pw.length >= 8, tr("rule8")], [/\p{L}/u.test(pw), tr("ruleLetter")], [/\d/.test(pw), tr("ruleNumber")]].map(([okay, label]) => (
                  <li key={String(label)} className={okay ? "text-[#4ade80]" : "text-white/45"}>{okay ? "✓" : "○"} {label}</li>
                ))}
              </ul>
            )}
            <input className={`${field} mt-4`} type={show ? "text" : "password"} autoComplete="new-password" placeholder={t("confirm")} value={pw2} onChange={(e) => { setPw2(e.target.value); setErr(""); }} />
            {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
            <button type="submit" disabled={busy} className="btn btn-logo mt-6 w-full justify-center disabled:opacity-50">{busy ? t("saving") : t("save")}</button>
          </form>
        )}
      </div>
    </section>
  );
}

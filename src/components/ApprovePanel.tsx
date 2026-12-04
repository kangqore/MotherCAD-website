"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Bell, BellRing, Check, CheckCircle2, ChevronLeft, Clock, Eye, EyeOff, Inbox, Lock, LogOut, Mail, RefreshCw, ShieldCheck, Smartphone, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  approvalPhotoUrl, approvalPushOn, currentSession, decideApproval, enableApprovalPush, getApproval, listApprovals, myAdminOrgs, signIn, signOut, userId,
  type Approval, type Session,
} from "@/lib/auth";

const field =
  "w-full rounded-2xl border border-white/15 bg-[#1a1c21] px-5 py-4 text-[17px] text-white placeholder-white/40 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30";

/** "12 min", "3 h", "2 d" */
function age(iso: string, now: number) {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
}

/**
 * mothercad.com/approve: a supervisor (organisation owner or admin) decides what a station asked for —
 * scrap, void, reprint… — from a phone. The email link opens one request (/approve?id=…). The part waits
 * on hold at the station meanwhile; the station carries out the answer within about 30 seconds.
 */
export default function ApprovePanel() {
  const t = useTranslations("approve");
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"waiting" | "decided">("waiting");
  const [items, setItems] = useState<Approval[] | null>(null);
  const [open, setOpen] = useState<Approval | null>(null);
  const [note, setNote] = useState("");
  const [done, setDone] = useState("");
  const [isAdmin, setIsAdmin] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [showPw, setShowPw] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [push, setPush] = useState<"off" | "on" | "denied" | "unsupported" | "busy">("off");
  const me = useMemo(() => (session ? decodeURIComponent(userId(session)) : ""), [session]);

  useEffect(() => { currentSession().then(setSession); approvalPushOn().then((on) => on && setPush("on")); }, []);

  // the request's picture, if the station sent one (a 10-minute private link)
  useEffect(() => {
    setPhoto(null);
    if (session && open?.photo_path) approvalPhotoUrl(session, open.photo_path).then(setPhoto);
  }, [session, open?.id, open?.photo_path]);

  async function turnOnPush() {
    if (!session) return;
    setPush("busy");
    try { setPush(await enableApprovalPush(session)); }
    catch (x) { setPush("off"); setErr((x as Error).message); }
  }

  const load = useCallback(async (s: Session, which: "waiting" | "decided") => {
    try { setItems(await listApprovals(s, which === "waiting")); setNow(Date.now()); }
    catch (x) { setErr((x as Error).message); }
  }, []);

  // after sign-in: the request from the email link, the list, and whether this person may decide at all
  useEffect(() => {
    if (!session) return;
    myAdminOrgs(session).then((o) => setIsAdmin(o.length > 0));
    const id = new URLSearchParams(window.location.search).get("id");
    if (id) getApproval(session, id).then((a) => { if (a) setOpen(a); else setErr(t("notFound")); }).catch((x) => setErr((x as Error).message));
    load(session, tab);
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  // fresh every 20 s while the page is open (another supervisor may decide first)
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => { load(session, tab); if (open) getApproval(session, open.id).then((a) => a && setOpen(a)).catch(() => {}); }, 20000);
    return () => clearInterval(timer);
  }, [session, tab, open, load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return setErr(t("needLogin"));
    setBusy(true); setErr("");
    try { setSession(await signIn(email.trim(), password)); setPassword(""); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  }

  async function decide(approve: boolean) {
    if (!session || !open) return;
    if (!approve && !note.trim()) return setErr(t("noteForNo"));
    setBusy(true); setErr("");
    try {
      await decideApproval(session, open.id, approve, note);
      setDone(approve ? t("approvedMsg") : t("rejectedMsg"));
      setOpen(await getApproval(session, open.id));
      setNote("");
      load(session, tab);
    } catch (x) {
      const m = (x as Error).message;
      setErr(/already decided/i.test(m) ? t("alreadyDecided") : /own request/i.test(m) ? t("ownRequest") : m);
      getApproval(session, open.id).then((a) => a && setOpen(a)).catch(() => {});
    } finally { setBusy(false); }
  }

  const actionText = (a: Approval) => t(`action.${a.action}`);
  const pill = (a: Approval) =>
    a.status === "approved" ? "bg-[#4ade80]/15 text-[#4ade80]" : a.status === "rejected" ? "bg-red-500/15 text-red-300"
      : a.status === "cancelled" ? "bg-white/10 text-white/50" : "bg-[#f59e0b]/15 text-[#fbbf24]";

  const header = (
        <div className="flex items-center gap-4">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2e67f0] to-[#62d4f5] shadow-[0_12px_40px_-12px_rgba(46,103,240,.9)]"><ShieldCheck size={24} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-[clamp(1.7rem,4vw,2.4rem)] font-semibold leading-tight tracking-tight">{t("title")}</h1>
            <p className="text-white/55">{t("intro")}</p>
          </div>
          {session && (
            <button onClick={async () => { await signOut(session); setSession(null); setItems(null); setOpen(null); }} aria-label={t("logout")} title={t("logout")}
              className="rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white"><LogOut size={18} /></button>
          )}
        </div>
  );
  const card = (
        <div className="rounded-3xl bg-[#121317] p-5 ring-1 ring-white/10 sm:p-8">
          {session === undefined ? (
            <div className="h-56 animate-pulse rounded-2xl bg-white/[.04]" />
          ) : !session ? (
            <form onSubmit={login} noValidate>
              <h2 className="text-2xl font-semibold">{t("loginTitle")}</h2>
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
                <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? t("hidePw") : t("showPw")} title={showPw ? t("hidePw") : t("showPw")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-white/45 hover:bg-white/10 hover:text-white">
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </label>
              {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
              <button disabled={busy} className="btn btn-logo mt-5 w-full justify-center disabled:opacity-50">{busy ? t("working") : t("login")}</button>
              <p className="mt-4 text-center text-[14px] text-white/45"><Link href="/account" className="text-[#7fc4ff] hover:underline">{t("forgot")}</Link></p>
              <p className="mt-5 flex items-center justify-center gap-1.5 border-t border-white/[.06] pt-4 text-[12.5px] text-white/35"><Lock size={13} /> {t("secureNote")}</p>
            </form>
          ) : open ? (
            /* one request */
            <div>
              <button onClick={() => { setOpen(null); setDone(""); setErr(""); window.history.replaceState(null, "", window.location.pathname); }}
                className="inline-flex items-center gap-1 text-[15px] text-[#7fc4ff] hover:underline"><ChevronLeft size={18} /> {t("back")}</button>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${pill(open)}`}>{t(`status.${open.status}`)}</span>
                <span className="inline-flex items-center gap-1 text-[13px] text-white/45"><Clock size={14} /> {t("waitingFor", { age: age(open.created_at, now) })}</span>
              </div>
              <h2 className="mt-3 text-2xl font-semibold leading-snug">{actionText(open)}{open.part_code && <span className="text-[#9bd3ff]"> · {open.part_code}</span>}</h2>
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 text-[15px]">
                <dt className="text-white/45">{t("station")}</dt><dd>{open.station}</dd>
                {open.details?.operator && (<><dt className="text-white/45">{t("operator")}</dt><dd>{open.details.operator}</dd></>)}
                {open.record_id && (<><dt className="text-white/45">{t("record")}</dt><dd className="font-mono">{open.record_id}</dd></>)}
                <dt className="text-white/45">{t("asked")}</dt><dd>{new Date(open.created_at).toLocaleString()}</dd>
              </dl>
              {photo && (
                <a href={photo} target="_blank" rel="noreferrer" className="mt-5 block overflow-hidden rounded-2xl bg-white ring-1 ring-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo} alt={t("photoAlt")} className="max-h-[360px] w-full object-contain" />
                </a>
              )}
              <div className="mt-5 rounded-2xl bg-white/[.04] p-4">
                <p className="text-[13px] uppercase tracking-wide text-white/40">{t("reason")}</p>
                <p className="mt-1 whitespace-pre-wrap text-[16px] leading-relaxed">{open.reason}</p>
              </div>
              {open.status === "pending" ? (
                open.requested_by === me ? (
                  <p className="mt-6 rounded-xl bg-white/[.05] px-4 py-3 text-white/60">{t("ownRequest")}</p>
                ) : !isAdmin ? (
                  <p className="mt-6 rounded-xl bg-white/[.05] px-4 py-3 text-white/60">{t("notAdmin")}</p>
                ) : (
                  <>
                    <textarea rows={2} maxLength={500} placeholder={t("notePlaceholder")} value={note} onChange={(e) => { setNote(e.target.value); setErr(""); }}
                      className={`${field} mt-6 resize-none text-[16px]`} />
                    {err && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <button disabled={busy} onClick={() => decide(false)}
                        className="btn justify-center border border-red-400/40 py-4 text-[17px] text-red-300 hover:border-red-300 disabled:opacity-50"><X size={20} /> {t("reject")}</button>
                      <button disabled={busy} onClick={() => decide(true)}
                        className="btn justify-center bg-[#16a34a] py-4 text-[17px] text-white hover:bg-[#15803d] disabled:opacity-50"><Check size={20} /> {t("approve")}</button>
                    </div>
                    <p className="mt-3 text-center text-[13px] text-white/40">{t("recorded")}</p>
                  </>
                )
              ) : (
                <div className="mt-6 rounded-2xl bg-white/[.04] p-4 text-[15px]">
                  {done && <p className="mb-2 font-semibold text-[#4ade80]">{done}</p>}
                  {err && <p className="mb-2 text-red-300">{err}</p>}
                  <p>{t("decidedBy", { name: open.decided_by_name || t("someone"), when: open.decided_at ? new Date(open.decided_at).toLocaleString() : "" })}</p>
                  {open.decision_note && <p className="mt-1 text-white/60">“{open.decision_note}”</p>}
                </div>
              )}
            </div>
          ) : (
            /* the inbox */
            <div>
              <div className="flex items-center gap-2">
                {(["waiting", "decided"] as const).map((k) => (
                  <button key={k} onClick={() => { setTab(k); setItems(null); load(session, k); }}
                    className={`rounded-full px-4 py-2 text-[15px] ${tab === k ? "bg-white text-black" : "text-white/60 hover:bg-white/10"}`}>
                    {t(`tab.${k}`)}{k === "waiting" && tab === "waiting" && items ? ` (${items.length})` : ""}
                  </button>
                ))}
                <button onClick={() => load(session, tab)} aria-label={t("refresh")} title={t("refresh")}
                  className="ml-auto rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white"><RefreshCw size={18} /></button>
              </div>
              {!isAdmin && <p className="mt-4 rounded-xl bg-white/[.05] px-4 py-3 text-[14px] text-white/60">{t("notAdmin")}</p>}
              {isAdmin && push !== "on" && (
                <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#2e67f0]/10 px-4 py-3">
                  <Bell size={20} className="shrink-0 text-[#7fc4ff]" />
                  <p className="flex-1 text-[14px] text-white/75">
                    {push === "denied" ? t("pushDenied") : push === "unsupported" ? t("pushUnsupported") : t("pushOffer")}
                  </p>
                  {(push === "off" || push === "busy") && (
                    <button onClick={turnOnPush} disabled={push === "busy"} className="btn btn-logo shrink-0 px-4 py-2 text-[14px] disabled:opacity-50">{t("pushOn")}</button>
                  )}
                </div>
              )}
              {push === "on" && <p className="mt-4 inline-flex items-center gap-2 text-[13px] text-[#4ade80]"><BellRing size={16} /> {t("pushIsOn")}</p>}
              {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
              {items === null ? (
                <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white/[.04]" />)}</div>
              ) : items.length === 0 ? (
                <div className="mt-10 flex flex-col items-center pb-8 text-center text-white/50">
                  <Inbox size={36} className="text-white/30" />
                  <p className="mt-3">{tab === "waiting" ? t("emptyWaiting") : t("emptyDecided")}</p>
                </div>
              ) : (
                <ul className="mt-5 space-y-3">
                  {items.map((a) => (
                    <li key={a.id}>
                      <button onClick={() => { setOpen(a); setDone(""); setErr(""); setNote(""); }}
                        className="w-full rounded-2xl bg-white/[.04] p-4 text-left ring-1 ring-white/5 transition hover:bg-white/[.07] hover:ring-white/15">
                        <div className="flex items-center justify-between gap-3">
                          <p className="truncate font-semibold">{actionText(a)}{a.part_code && <span className="text-[#9bd3ff]"> · {a.part_code}</span>}</p>
                          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${pill(a)}`}>
                            {a.status === "pending" ? age(a.created_at, now) : t(`status.${a.status}`)}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[14px] text-white/50">{a.station}{a.details?.operator ? ` · ${a.details.operator}` : ""} · {a.reason}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-6 text-center text-[13px] text-white/35">{t("autoRefresh")}</p>
            </div>
          )}
        </div>
  );
  const signedOut = session === null;

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-[#2e67f0]/15 blur-[130px]" />
      {signedOut ? (
        /* sign in: what this page is for on the left, the card on the right (stacked on a phone) */
        <div className="container-k relative grid gap-8 py-10 sm:py-16 lg:grid-cols-[1fr_460px] lg:gap-x-16 lg:gap-y-0 lg:py-24">
          <div className="lg:col-start-1 lg:row-start-1 lg:self-end">{header}</div>
          {/* phone: title, then this card (people arrive from the email link to sign in), then how it works */}
          <div className="rounded-[26px] bg-gradient-to-b from-[#489ff1]/45 via-white/10 to-white/[.04] p-px shadow-[0_30px_80px_-30px_rgba(46,103,240,.55)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            {card}
          </div>
          <div className="lg:col-start-1 lg:row-start-2">
            <p className="text-[13px] font-semibold uppercase lg:mt-8 tracking-[0.14em] text-white/40">{t("howTitle")}</p>
            <ol className="mt-4">
              {([Smartphone, Bell, CheckCircle2] as const).map((Icon, i) => (
                <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < 2 && <span className="absolute left-5 top-11 h-[calc(100%-2.75rem)] w-px bg-gradient-to-b from-[#489ff1]/50 to-white/5" />}
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${i === 2 ? "bg-[#16a34a]/15 text-[#4ade80] ring-[#4ade80]/25" : "bg-[#2e67f0]/15 text-[#7fc4ff] ring-[#489ff1]/25"}`}>
                    <Icon size={19} />
                  </span>
                  <span className="pt-2 text-[15.5px] leading-relaxed text-white/75">{t(`step${i + 1}`)}</span>
                </li>
              ))}
            </ol>
            <ul className="mt-8 flex flex-wrap gap-2">
              {[1, 2, 3].map((n) => (
                <li key={n} className="inline-flex items-center gap-2 rounded-full bg-white/[.06] px-3.5 py-1.5 text-[13px] text-white/70 ring-1 ring-white/10">
                  <Check size={14} className="text-[#4ade80]" /> {t(`trust${n}`)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        /* signed in (or checking): one comfortable column */
        <div className="container-k relative py-10 sm:py-16">
          <div className="mx-auto w-full max-w-3xl">
            {header}
            <div className="mt-8">{card}</div>
          </div>
        </div>
      )}
    </section>
  );
}

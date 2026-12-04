"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Ban, Bell, BellRing, Check, CheckCircle2, ChevronLeft, CircleCheck, CircleHelp, Eye, EyeOff, Inbox, Lock, LogOut, Mail, Printer, RefreshCw, ShieldCheck, SlidersHorizontal, Smartphone, Trash2, X } from "lucide-react";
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
  const [licensed, setLicensed] = useState(true);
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

  const [stats, setStats] = useState<{ waiting: number; oldest: string | null; today: number } | null>(null);
  const load = useCallback(async (s: Session, which: "waiting" | "decided") => {
    try {
      const [waiting, decided] = await Promise.all([listApprovals(s, true), listApprovals(s, false)]);
      setItems(which === "waiting" ? waiting : decided);
      const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
      setStats({ waiting: waiting.length, oldest: waiting[0]?.created_at ?? null,
        today: decided.filter((d) => d.decided_at && new Date(d.decided_at) >= midnight).length });
      setNow(Date.now());
    } catch (x) { setErr((x as Error).message); }
  }, []);

  // after sign-in: the request from the email link, the list, and whether this person may decide at all
  useEffect(() => {
    if (!session) return;
    myAdminOrgs(session).then((o) => { setIsAdmin(o.length > 0); setLicensed(o.length === 0 || o.some((x) => x.licensed)); });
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
      setErr(/already decided/i.test(m) ? t("alreadyDecided") : /own request/i.test(m) ? t("ownRequest") : /licen[cs]e/i.test(m) ? t("needLicence") : m);
      getApproval(session, open.id).then((a) => a && setOpen(a)).catch(() => {});
    } finally { setBusy(false); }
  }

  const actionText = (a: Approval) => t(`action.${a.action}`);
  const pill = (a: Approval) =>
    a.status === "approved" ? "bg-[#4ade80]/15 text-[#4ade80]" : a.status === "rejected" ? "bg-red-500/15 text-red-300"
      : a.status === "cancelled" ? "bg-white/10 text-white/50" : "bg-[#f59e0b]/15 text-[#fbbf24]";
  // how long it has waited decides the colour: blue, amber after 15 min, red after an hour
  const urgency = (iso: string) => {
    const m = (now - new Date(iso).getTime()) / 60000;
    return m > 60 ? "bg-red-500/15 text-red-300 ring-red-400/30" : m > 15 ? "bg-[#f59e0b]/15 text-[#fbbf24] ring-[#f59e0b]/30" : "bg-[#2e67f0]/15 text-[#9bd3ff] ring-[#489ff1]/30";
  };
  const ICON = { scrap: Trash2, void: Ban, confirm: CircleCheck, reprint: Printer, setting_change: SlidersHorizontal, other: CircleHelp } as const;
  const TINT = {
    scrap: "bg-red-500/12 text-red-300 ring-red-400/25", void: "bg-[#f59e0b]/12 text-[#fbbf24] ring-[#f59e0b]/25",
    confirm: "bg-[#16a34a]/15 text-[#4ade80] ring-[#4ade80]/25", reprint: "bg-[#2e67f0]/15 text-[#7fc4ff] ring-[#489ff1]/25",
    setting_change: "bg-violet-500/15 text-violet-300 ring-violet-400/25", other: "bg-white/10 text-white/70 ring-white/15",
  } as const;
  const ActionIcon = ({ a, size = 20, box = "h-11 w-11" }: { a: Approval; size?: number; box?: string }) => {
    const I = ICON[a.action] ?? CircleHelp;
    return <span className={`flex ${box} shrink-0 items-center justify-center rounded-xl ring-1 ${TINT[a.action] ?? TINT.other}`}><I size={size} /></span>;
  };
  const closeRequest = () => { setOpen(null); setDone(""); setErr(""); window.history.replaceState(null, "", window.location.pathname); };
  const canDecide = !!open && open.status === "pending" && open.requested_by !== me && isAdmin && licensed;

  /* ---------------------------------------------------------------- sign in */
  const signInCard = (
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
        <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? t("hidePw") : t("showPw")} title={showPw ? t("hidePw") : t("showPw")}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-white/45 hover:bg-white/10 hover:text-white">
          {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </label>
      {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
      <button disabled={busy} className="btn btn-logo mt-5 w-full justify-center py-4 text-[17px] disabled:opacity-50">{busy ? t("working") : t("login")}</button>
      <p className="mt-4 text-center text-[14px]"><Link href="/account" className="text-[#7fc4ff] hover:underline">{t("forgot")}</Link></p>
      <p className="mt-5 flex items-center justify-center gap-1.5 border-t border-white/[.06] pt-4 text-[12.5px] text-white/35"><Lock size={13} /> {t("secureNote")}</p>
    </form>
  );

  // what a supervisor will see: a notification and a request (a picture, not working buttons)
  const preview = (
    <div aria-hidden className="relative mx-auto w-full max-w-[420px] select-none">
      <div className="absolute -inset-6 rounded-[40px] bg-[#2e67f0]/10 blur-2xl" />
      <div className="relative flex items-start gap-3 rounded-2xl bg-white/[.08] p-3.5 shadow-2xl ring-1 ring-white/15 backdrop-blur">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2e67f0] to-[#62d4f5]"><ShieldCheck size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-[12px] text-white/50"><span className="font-semibold text-white/80">MotherCAD</span><span>{t("previewNow")}</span></div>
          <p className="truncate text-[14px] font-semibold">{t("previewTitle")}</p>
          <p className="truncate text-[13px] text-white/60">{t("previewBody")}</p>
        </div>
      </div>
      <div className="relative ml-6 mt-3 rounded-2xl bg-[#121317] p-4 shadow-2xl ring-1 ring-white/10 sm:ml-10">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/12 text-red-300 ring-1 ring-red-400/25"><Trash2 size={18} /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{t("action.scrap")} <span className="text-[#9bd3ff]">· SN-10442</span></p>
            <p className="truncate text-[12.5px] text-white/50">{t("previewStation")}</p>
          </div>
          <span className="rounded-full bg-[#f59e0b]/15 px-2 py-0.5 text-[11px] font-semibold text-[#fbbf24]">12 min</span>
        </div>
        <div className="mt-3 h-16 rounded-xl bg-[linear-gradient(135deg,#f8fafc,#e2e8f0)] ring-1 ring-white/10" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <span className="flex items-center justify-center gap-1.5 rounded-full border border-red-400/40 py-2 text-[13px] text-red-300"><X size={15} /> {t("reject")}</span>
          <span className="flex items-center justify-center gap-1.5 rounded-full bg-[#16a34a] py-2 text-[13px] text-white"><Check size={15} /> {t("approve")}</span>
        </div>
      </div>
    </div>
  );

  /* ---------------------------------------------------------------- signed in: one request */
  const requestView = open && (
    <div className="pb-36 lg:pb-0">
      <button onClick={closeRequest} className="inline-flex items-center gap-1 rounded-full py-1 pr-3 text-[15px] text-[#7fc4ff] hover:bg-white/5"><ChevronLeft size={18} /> {t("back")}</button>
      <div className="mt-4 rounded-3xl bg-[#121317] p-5 ring-1 ring-white/10 sm:p-7">
        <div className="flex items-start gap-4">
          <ActionIcon a={open} size={22} box="h-12 w-12" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[22px] font-semibold leading-snug sm:text-2xl">{actionText(open)}</h2>
            {open.part_code && <p className="mt-0.5 font-mono text-[15px] text-[#9bd3ff]">{open.part_code}</p>}
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-[12.5px] font-semibold ${pill(open)}`}>{t(`status.${open.status}`)}</span>
        </div>
        {photo && (
          <a href={photo} target="_blank" rel="noreferrer" className="mt-5 block overflow-hidden rounded-2xl bg-white ring-1 ring-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt={t("photoAlt")} className="max-h-[380px] w-full object-contain" />
          </a>
        )}
        <div className="mt-5 rounded-2xl border-l-[3px] border-[#489ff1]/60 bg-white/[.04] p-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/40">{t("reason")}</p>
          <p className="mt-1 whitespace-pre-wrap text-[16px] leading-relaxed">{open.reason}</p>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-[14px] sm:grid-cols-3">
          {[[t("station"), open.station, false], [t("operator"), open.details?.operator, false], [t("record"), open.record_id, true]].filter((r) => r[1]).map(([k, v, mono]) => (
            <div key={String(k)} className="rounded-xl bg-white/[.03] px-3.5 py-2.5 ring-1 ring-white/5">
              <dt className="text-[12px] text-white/40">{k}</dt>
              <dd className={`mt-0.5 truncate ${mono ? "font-mono" : ""}`}>{v}</dd>
            </div>
          ))}
        </dl>
        {/* asked → waiting / decided */}
        <ol className="mt-6 space-y-3 text-[14px]">
          <li className="flex items-center gap-3"><span className="h-2.5 w-2.5 rounded-full bg-[#489ff1]" />
            <span className="text-white/70">{t("tlAsked", { when: new Date(open.created_at).toLocaleString() })}</span></li>
          {open.status === "pending" ? (
            <li className="flex items-center gap-3"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#fbbf24]" />
              <span className="text-white/70">{t("tlWaiting", { age: age(open.created_at, now) })}</span></li>
          ) : (
            <li className="flex items-start gap-3"><span className={`mt-1.5 h-2.5 w-2.5 rounded-full ${open.status === "approved" ? "bg-[#4ade80]" : open.status === "rejected" ? "bg-red-400" : "bg-white/40"}`} />
              <span className="text-white/80">
                {t("decidedBy", { name: open.decided_by_name || t("someone"), when: open.decided_at ? new Date(open.decided_at).toLocaleString() : "" })}
                {open.decision_note && <span className="mt-1 block text-white/55">“{open.decision_note}”</span>}
              </span></li>
          )}
        </ol>
        {done && <p className="mt-5 flex items-center gap-2 rounded-xl bg-[#16a34a]/10 px-4 py-3 font-semibold text-[#4ade80]"><CheckCircle2 size={18} /> {done}</p>}
        {open.status === "pending" && open.requested_by === me && <p className="mt-5 rounded-xl bg-white/[.05] px-4 py-3 text-white/60">{t("ownRequest")}</p>}
        {open.status === "pending" && open.requested_by !== me && !isAdmin && <p className="mt-5 rounded-xl bg-white/[.05] px-4 py-3 text-white/60">{t("notAdmin")}</p>}
        {open.status === "pending" && isAdmin && !licensed && <p className="mt-5 rounded-xl bg-[#f59e0b]/10 px-4 py-3 text-[#fbbf24]">{t("needLicence")}</p>}
        {canDecide && (
          <textarea rows={2} maxLength={500} placeholder={t("notePlaceholder")} value={note} onChange={(e) => { setNote(e.target.value); setErr(""); }}
            className={`${field} mt-5 resize-none text-[16px]`} />
        )}
        {err && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
      </div>
      {canDecide && (
        /* phone: fixed at the bottom where the thumb is; computer: under the card */
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0b0c0f]/90 px-4 pt-3 backdrop-blur-xl [padding-bottom:max(0.9rem,env(safe-area-inset-bottom))] lg:static lg:mt-4 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3">
            <button disabled={busy} onClick={() => decide(false)}
              className="btn justify-center border border-red-400/40 py-4 text-[17px] text-red-300 hover:border-red-300 hover:bg-red-500/10 disabled:opacity-50"><X size={20} /> {t("reject")}</button>
            <button disabled={busy} onClick={() => decide(true)}
              className="btn justify-center bg-[#16a34a] py-4 text-[17px] text-white shadow-[0_12px_30px_-12px_rgba(22,163,74,.9)] hover:bg-[#15803d] disabled:opacity-50"><Check size={20} /> {t("approve")}</button>
          </div>
          <p className="mt-2 text-center text-[12px] text-white/40">{t("recorded")}</p>
        </div>
      )}
    </div>
  );

  /* ---------------------------------------------------------------- signed in: the inbox */
  const inbox = session && (
    <div>
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {[
          [t("statWaiting"), stats ? String(stats.waiting) : "–", stats && stats.waiting ? "text-[#fbbf24]" : ""],
          [t("statOldest"), stats?.oldest ? age(stats.oldest, now) : "–", ""],
          [t("statToday"), stats ? String(stats.today) : "–", "text-[#4ade80]"],
        ].map(([k, v, c]) => (
          <div key={k} className="rounded-2xl bg-[#121317] px-3.5 py-3 ring-1 ring-white/10 sm:px-5 sm:py-4">
            <p className="text-[12px] text-white/45 sm:text-[13px]">{k}</p>
            <p className={`mt-0.5 text-[22px] font-semibold tabular-nums sm:text-[28px] ${c}`}>{v}</p>
          </div>
        ))}
      </div>
      {isAdmin && !licensed && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-[#f59e0b]/10 px-4 py-3.5 ring-1 ring-[#f59e0b]/25">
          <Lock size={19} className="mt-0.5 shrink-0 text-[#fbbf24]" />
          <p className="flex-1 text-[14px] leading-relaxed text-white/80">{t("needLicence")}</p>
          <Link href="/pricing" className="btn btn-logo shrink-0 px-4 py-2 text-[14px]">{t("seePlans")}</Link>
        </div>
      )}
      {isAdmin && push !== "on" && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#2e67f0]/15 to-[#62d4f5]/5 px-4 py-3 ring-1 ring-[#489ff1]/20">
          <Bell size={20} className="shrink-0 text-[#7fc4ff]" />
          <p className="flex-1 text-[14px] text-white/80">{push === "denied" ? t("pushDenied") : push === "unsupported" ? t("pushUnsupported") : t("pushOffer")}</p>
          {(push === "off" || push === "busy") && (
            <button onClick={turnOnPush} disabled={push === "busy"} className="btn btn-logo shrink-0 px-4 py-2 text-[14px] disabled:opacity-50">{t("pushOn")}</button>
          )}
        </div>
      )}
      <div className="mt-5 rounded-3xl bg-[#121317] p-3 ring-1 ring-white/10 sm:p-4">
        <div className="flex items-center gap-1 p-1">
          <div className="flex rounded-full bg-white/[.05] p-1">
            {(["waiting", "decided"] as const).map((k) => (
              <button key={k} onClick={() => { setTab(k); setItems(null); load(session, k); }}
                className={`rounded-full px-4 py-1.5 text-[14.5px] transition ${tab === k ? "bg-white font-semibold text-black" : "text-white/60 hover:text-white"}`}>
                {t(`tab.${k}`)}{k === "waiting" && stats ? ` · ${stats.waiting}` : ""}
              </button>
            ))}
          </div>
          <button onClick={() => load(session, tab)} aria-label={t("refresh")} title={t("refresh")}
            className="ml-auto rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white"><RefreshCw size={18} /></button>
        </div>
        {!isAdmin && <p className="mx-1 mt-3 rounded-xl bg-white/[.05] px-4 py-3 text-[14px] text-white/60">{t("notAdmin")}</p>}
        {err && <p role="alert" className="mx-1 mt-3 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
        {items === null ? (
          <div className="mt-3 space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-white/[.04]" />)}</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[.05] ring-1 ring-white/10"><Inbox size={26} className="text-white/40" /></span>
            <p className="mt-4 text-white/60">{tab === "waiting" ? t("emptyWaiting") : t("emptyDecided")}</p>
          </div>
        ) : (
          <ul className="mt-2 space-y-2">
            {items.map((a) => (
              <li key={a.id}>
                <button onClick={() => { setOpen(a); setDone(""); setErr(""); setNote(""); }}
                  className="group flex w-full items-center gap-3.5 rounded-2xl p-3 text-left transition hover:bg-white/[.05] sm:p-3.5">
                  <ActionIcon a={a} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{actionText(a)}{a.part_code && <span className="font-normal text-[#9bd3ff]"> · {a.part_code}</span>}</p>
                    <p className="truncate text-[13.5px] text-white/50">{a.station}{a.details?.operator ? ` · ${a.details.operator}` : ""} · {a.reason}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ring-1 ${a.status === "pending" ? urgency(a.created_at) : pill(a) + " ring-transparent"}`}>
                    {a.status === "pending" ? age(a.created_at, now) : t(`status.${a.status}`)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-[12.5px] text-white/35">
        {push === "on" ? <><BellRing size={14} className="text-[#4ade80]" /> {t("pushIsOn")} · </> : null}{t("autoRefresh")}
      </p>
    </div>
  );

  return (
    <section className="relative overflow-hidden">
      {/* background: two soft glows and a faint grid that fades out */}
      <div className="pointer-events-none absolute -top-48 left-1/4 h-[460px] w-[760px] -translate-x-1/2 rounded-full bg-[#2e67f0]/15 blur-[140px]" />
      <div className="pointer-events-none absolute -top-24 right-0 h-[360px] w-[520px] rounded-full bg-[#62d4f5]/10 blur-[130px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      {session === undefined ? (
        <div className="container-k relative py-24"><div className="mx-auto h-64 max-w-md animate-pulse rounded-3xl bg-white/[.04]" /></div>
      ) : !session ? (
        <div className="container-k relative grid gap-10 py-10 sm:py-16 lg:grid-cols-[1.1fr_460px] lg:gap-x-16 lg:py-24">
          <div className="lg:col-start-1 lg:row-start-1">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/[.06] px-3 py-1 text-[13px] text-white/70 ring-1 ring-white/10">
              <ShieldCheck size={15} className="text-[#7fc4ff]" /> {t("eyebrow")}
            </span>
            <h1 className="mt-4 text-[clamp(2.2rem,5.2vw,3.8rem)] font-semibold leading-[1.05] tracking-tight">
              {t("heroA")} <span className="bg-gradient-to-r from-[#489ff1] to-[#62d4f5] bg-clip-text text-transparent">{t("heroB")}</span>
            </h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-white/60">{t("intro")}</p>
          </div>
          <div className="rounded-3xl bg-gradient-to-b from-[#489ff1]/50 via-white/10 to-white/[.04] p-px shadow-[0_40px_100px_-40px_rgba(46,103,240,.7)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            {signInCard}
          </div>
          <div className="space-y-10 lg:col-start-1 lg:row-start-2">
            {preview}
            <div>
              <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-white/40">{t("howTitle")}</p>
              <ol className="mt-4 grid gap-3 sm:grid-cols-3">
                {([Smartphone, Bell, CheckCircle2] as const).map((Icon, i) => (
                  <li key={i} className="rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/[.07]">
                    <div className="flex items-center gap-2">
                      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 ${i === 2 ? "bg-[#16a34a]/15 text-[#4ade80] ring-[#4ade80]/25" : "bg-[#2e67f0]/15 text-[#7fc4ff] ring-[#489ff1]/25"}`}><Icon size={17} /></span>
                      <span className="text-[12px] font-semibold text-white/35">0{i + 1}</span>
                    </div>
                    <p className="mt-3 text-[14px] leading-relaxed text-white/70">{t(`step${i + 1}`)}</p>
                  </li>
                ))}
              </ol>
              <ul className="mt-5 flex flex-wrap gap-2">
                {[1, 2, 3].map((n) => (
                  <li key={n} className="inline-flex items-center gap-2 rounded-full bg-white/[.05] px-3.5 py-1.5 text-[13px] text-white/65 ring-1 ring-white/10">
                    <Check size={14} className="text-[#4ade80]" /> {t(`trust${n}`)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="container-k relative py-8 sm:py-12">
          <div className="mx-auto w-full max-w-3xl">
            {/* top bar: title, who is signed in, sign out */}
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2e67f0] to-[#62d4f5] shadow-[0_12px_40px_-12px_rgba(46,103,240,.9)]"><ShieldCheck size={21} /></span>
              <div className="min-w-0 flex-1">
                <h1 className="text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">{t("title")}</h1>
                <p className="truncate text-[13.5px] text-white/45">{session.email}</p>
              </div>
              <button onClick={async () => { await signOut(session); setSession(null); setItems(null); setOpen(null); }}
                className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] text-white/55 ring-1 ring-white/10 hover:bg-white/10 hover:text-white">
                <LogOut size={16} /> <span className="hidden sm:inline">{t("logout")}</span>
              </button>
            </div>
            {open ? requestView : inbox}
          </div>
        </div>
      )}
    </section>
  );
}

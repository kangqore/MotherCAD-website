"use client";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { FileText, KeyRound, Laptop, Loader2, Server, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { invoiceUrl, myLicences, myOrders, releaseSeat, userId, type ClaimedRow, type LicenceRow, type OrderRow, type SeatRow, type Session } from "@/lib/auth";

const day = (iso: string | null) => (iso ? new Date(iso.length === 10 ? iso + "T00:00:00" : iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 2 ? "just now" : m < 60 ? `${m} min ago` : m < 2880 ? `${Math.round(m / 60)} h ago` : day(iso);
};
const money = (minor: number, cur: string) => cur === "USD"
  ? "$" + (minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })
  : "₹" + (minor / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });

/** Account → My licences & seats: each licence with its plan, dates and seats; each active computer with Release; orders and invoices. */
export default function LicencesPanel({ session }: { session: Session }) {
  const t = useTranslations("licences");
  const [data, setData] = useState<{ licences: LicenceRow[]; seats: SeatRow[]; claimed: ClaimedRow[] } | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [confirm, setConfirm] = useState<SeatRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const me = decodeURIComponent(userId(session));

  const load = useCallback(async () => {
    const [d, o] = await Promise.all([myLicences(session), myOrders(session)]);
    setData(d); setOrders(o);
  }, [session]);
  useEffect(() => { load(); }, [load]);

  async function release(s: SeatRow) {
    setBusy(true); setMsg("");
    try { await releaseSeat(session, s.id); setMsg(t("released", { name: s.device_name || t("computer") })); setConfirm(null); await load(); }
    catch (x) { setMsg((x as Error).message); } finally { setBusy(false); }
  }
  async function openInvoice(path: string) {
    const url = await invoiceUrl(session, path);
    if (url) window.open(url, "_blank", "noopener"); else setMsg(t("invoiceFail"));
  }

  if (!data) return <div className="mt-10 h-32 animate-pulse rounded-2xl bg-white/[.04]" />;
  return (
    <div className="mt-10">
      <h3 className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/50">{t("title")}</h3>
      {msg && <p role="status" className="mt-3 rounded-xl bg-[#489ff1]/10 px-4 py-3 text-[14px] text-[#9bd3ff]">{msg}</p>}
      {data.licences.length === 0 && data.claimed.length === 0 ? (
        <div className="mt-3 rounded-2xl bg-white/[.04] p-5 text-white/65">
          <p>{t("none")}</p>
          <Link href="/pricing" className="mt-3 inline-block text-[#7fc4ff] hover:underline">{t("seePlans")}</Link>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {data.licences.map((l) => {
            const seats = data.seats.filter((s) => s.license_id === l.id);
            const owner = l.owner_user === me;
            const ended = l.ends_at && new Date(l.ends_at + "T23:59:59") < new Date();
            return (
              <li key={l.id} className="rounded-2xl bg-white/[.04] p-4 ring-1 ring-white/[.06]">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2e67f0]/15 text-[#7fc4ff] ring-1 ring-[#489ff1]/25"><KeyRound size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">MotherCAD · {l.kind === "company" ? t("business") : t("personal")}</p>
                    <p className="text-[13px] text-white/50"><span className="font-mono">{l.id}</span> · {l.ends_at ? (ended ? t("ended", { d: day(l.ends_at) }) : t("until", { d: day(l.ends_at) })) : t("noEnd")}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${l.status !== "active" || ended ? "bg-red-500/15 text-red-300" : "bg-[#16a34a]/15 text-[#4ade80]"}`}>
                    {l.status !== "active" ? t(`status_${l.status}`) : ended ? t("statusEnded") : t("seatsUsed", { n: seats.length, of: l.seats })}
                  </span>
                </div>
                {seats.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-white/[.06] pt-3">
                    {seats.map((s) => (
                      <li key={s.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/[.03]">
                        {s.vm ? <Server size={17} className="text-white/45" /> : <Laptop size={17} className="text-white/45" />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px]">{s.device_name || t("computer")}{s.user_id === me ? <span className="text-white/40"> · {t("you")}</span> : null}</p>
                          <p className="text-[12px] text-white/40">{t("lastSeen", { when: ago(s.last_seen) })}</p>
                        </div>
                        {(owner || s.user_id === me) && (
                          <button onClick={() => setConfirm(s)} className="rounded-full px-3 py-1 text-[13px] text-white/60 ring-1 ring-white/15 hover:bg-white/10 hover:text-white">{t("release")}</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {data.claimed.length > 0 && (
        <ul className="mt-3 space-y-3">
          {data.claimed.map((c) => {
            const ended = c.expires && new Date(c.expires + "T23:59:59") < new Date();
            return (
              <li key={c.license_id} className="flex items-start gap-3 rounded-2xl bg-white/[.04] p-4 ring-1 ring-white/[.06]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/70 ring-1 ring-white/15"><KeyRound size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">MotherCAD{c.edition && c.edition !== "pro" ? " " + c.edition[0].toUpperCase() + c.edition.slice(1) : ""} · {t("keyInApp")}</p>
                  <p className="text-[13px] text-white/50"><span className="font-mono">{c.license_id}</span> · {c.expires ? (ended ? t("ended", { d: day(c.expires) }) : t("until", { d: day(c.expires) })) : t("noEnd")}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${ended ? "bg-red-500/15 text-red-300" : "bg-white/10 text-white/70"}`}>{ended ? t("statusEnded") : t("oneComputer")}</span>
              </li>
            );
          })}
        </ul>
      )}

      {orders.length > 0 && (
        <>
          <h3 className="mt-10 text-[13px] font-medium uppercase tracking-[0.2em] text-white/50">{t("orders")}</h3>
          <ul className="mt-3 space-y-2">
            {orders.map((o) => (
              <li key={o.id} className="flex items-center gap-3 rounded-xl bg-white/[.05] px-4 py-3">
                <FileText size={18} className="shrink-0 text-[#7fc4ff]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px]">{o.invoice?.number ?? o.plan_code} · {money(o.amount_paise, o.currency)}</p>
                  <p className="text-[12px] text-white/45">{day(o.created_at)} · {t(`order_${o.status}`)}</p>
                </div>
                {o.invoice?.pdf_path && <button onClick={() => openInvoice(o.invoice!.pdf_path!)} className="text-[13px] text-[#7fc4ff] hover:underline">{t("invoice")}</button>}
              </li>
            ))}
          </ul>
        </>
      )}

      {confirm && createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="relative w-full max-w-sm rounded-3xl bg-[#121317] p-6 ring-1 ring-white/10">
            <button onClick={() => setConfirm(null)} aria-label={t("cancel")} className="absolute right-4 top-4 rounded-full p-2 text-white/50 hover:bg-white/10"><X size={18} /></button>
            <h4 className="pr-8 text-lg font-semibold">{t("releaseTitle", { name: confirm.device_name || t("computer") })}</h4>
            <p className="mt-2 text-[14.5px] leading-relaxed text-white/60">{t("releaseText")}</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={() => setConfirm(null)} className="btn justify-center border border-white/20 text-white/80">{t("cancel")}</button>
              <button disabled={busy} onClick={() => release(confirm)} className="btn btn-logo justify-center disabled:opacity-50">{busy ? <Loader2 size={18} className="animate-spin" /> : t("release")}</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

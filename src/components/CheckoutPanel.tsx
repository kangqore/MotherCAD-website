"use client";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { currentSession, signIn, type Session } from "@/lib/auth";
import { gstOf, loadRazorpay, money, PLANS, priceOf, startOrder, type Billing, type Currency } from "@/lib/shop";

const field =
  "w-full rounded-2xl border border-white/15 bg-[#1a1c21] px-5 py-3.5 text-[16px] text-white placeholder-white/40 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30";
const STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand",
  "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha",
  "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];

type RazorpayCtor = new (o: Record<string, unknown>) => { open: () => void; on: (e: string, f: (r: unknown) => void) => void };

/**
 * mothercad.com/checkout?plan=…&cur=USD|INR: sign in, billing details (go on the GST invoice), the order summary with
 * GST, then Razorpay's payment window. The server prices the order and decides the GST; the key and the invoice arrive
 * by email and in the account after payment.
 */
export default function CheckoutPanel() {
  const t = useTranslations("checkout");
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [showPw, setShowPw] = useState(false);
  const [code, setCode] = useState("pro-single-1m");
  const [cur, setCur] = useState<Currency>("USD");
  const [b, setB] = useState<Billing>({ name: "", company: "", address: "", state: "", country: "India", gstin: "" });
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [paid, setPaid] = useState(false);

  useEffect(() => {
    currentSession().then(setSession);
    const q = new URLSearchParams(window.location.search);
    if (PLANS.some((p) => p.code === q.get("plan"))) setCode(q.get("plan")!);
    if (q.get("cur") === "INR") setCur("INR");
  }, []);

  const plan = PLANS.find((p) => p.code === code)!;
  const india = b.country.trim().toLowerCase() === "india";
  const sub = priceOf(plan, cur);
  // Shown here as 18%; the server decides the final GST (e.g. buyers abroad once zero-rated exports apply).
  const gst = gstOf(sub);
  const sameState = india && b.state === "Jharkhand";
  const set = (k: keyof Billing) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { setB({ ...b, [k]: e.target.value }); setErr(""); };
  const ready = useMemo(() => b.name.trim() && b.address.trim() && b.country.trim() && (!india || b.state), [b, india]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return setErr(t("needLogin"));
    setBusy(true); setErr("");
    try { const s = await signIn(email.trim(), password); setSession(s); setPassword(""); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  async function pay() {
    if (!session || !ready) return setErr(t("fillBilling"));
    if (b.gstin && !/^[0-9]{2}[A-Z0-9]{13}$/i.test(b.gstin.trim())) return setErr(t("badGstin"));
    setBusy(true); setErr("");
    try {
      const o = await startOrder(session, code, cur, b);
      await loadRazorpay();
      const Rz = (window as unknown as { Razorpay: RazorpayCtor }).Razorpay;
      const rz = new Rz({
        key: o.key_id, order_id: o.order_id, amount: o.amount, currency: o.currency, name: o.name, description: o.description,
        prefill: o.prefill, theme: { color: "#2e67f0" },
        handler: () => setPaid(true),
        modal: { ondismiss: () => setBusy(false) },
      });
      rz.on("payment.failed", () => { setErr(t("payFailed")); setBusy(false); });
      rz.open();
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  const summary = (
    <div className="rounded-2xl bg-white/[.04] p-5 ring-1 ring-white/10">
      <p className="text-[13px] uppercase tracking-[0.14em] text-white/40">{t("order")}</p>
      <p className="mt-2 text-lg font-semibold">MotherCAD Pro · {t(plan.kind)} · {t(`m${plan.months}`)}</p>
      {plan.offPct > 0 && <p className="text-[13px] text-[#7fe8fb]">{t("off", { pct: plan.offPct })}</p>}
      <div className="mt-4 space-y-2 text-[15px]">
        <div className="flex justify-between"><span className="text-white/60">{t("subscription")}</span><span className="tabular-nums">{money(sub, cur)}</span></div>
        <div className="flex justify-between"><span className="text-white/60">{india ? (sameState ? t("cgstSgst") : t("igst")) : t("gstAbroad")}</span><span className="tabular-nums">{money(gst, cur)}</span></div>
        <div className="flex justify-between border-t border-white/10 pt-2 text-lg font-semibold"><span>{t("total")}</span><span className="tabular-nums">{money(sub + gst, cur)}</span></div>
      </div>
      <div className="mt-4 flex rounded-full bg-black/40 p-1 text-[13px] ring-1 ring-white/10">
        {(["USD", "INR"] as const).map((c) => (
          <button key={c} onClick={() => setCur(c)} className={`flex-1 rounded-full py-1 ${cur === c ? "bg-white font-semibold text-black" : "text-white/60"}`}>{c === "USD" ? "USD $" : "INR ₹"}</button>
        ))}
      </div>
      <p className="mt-3 text-[12.5px] leading-relaxed text-white/45">{t("taxNote")}</p>
    </div>
  );

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-48 left-1/4 h-[460px] w-[760px] -translate-x-1/2 rounded-full bg-[#2e67f0]/15 blur-[140px]" />
      <div className="container-k relative grid gap-8 py-10 sm:py-16 lg:grid-cols-[1fr_400px] lg:gap-12">
        <div>
          <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold tracking-tight">{t("title")}</h1>
          <p className="mt-2 text-white/60">{t("intro")}</p>
          <div className="mt-8 rounded-3xl bg-[#121317] p-6 ring-1 ring-white/10 sm:p-8">
            {session === undefined ? <div className="h-60 animate-pulse rounded-2xl bg-white/[.04]" /> : paid ? (
              <div>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16a34a]/15 text-[#4ade80] ring-1 ring-[#4ade80]/25"><Check size={24} /></span>
                <h2 className="mt-4 text-2xl font-semibold">{t("thanksTitle")}</h2>
                <p className="mt-2 text-white/65">{t("thanksText")}</p>
                <Link href="/download" className="btn btn-logo mt-6 justify-center">{t("download")}</Link>
              </div>
            ) : !session ? (
              <form onSubmit={login} noValidate>
                <h2 className="text-2xl font-semibold">{t("signIn")}</h2>
                <p className="mt-1 text-white/55">{t("signInSub")}</p>
                <input className={`${field} mt-6`} type="email" autoComplete="email" placeholder={t("email")} value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} />
                <label className="relative mt-3 block">
                  <input className={field} style={{ paddingRight: "3.5rem" }} type={showPw ? "text" : "password"} autoComplete="current-password" placeholder={t("password")}
                    value={password} onChange={(e) => { setPassword(e.target.value); setErr(""); }} />
                  {password && <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/55 hover:text-white">{showPw ? <EyeOff size={20} /> : <Eye size={20} />}</button>}
                </label>
                {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
                <button disabled={busy} className="btn btn-logo mt-5 w-full justify-center disabled:opacity-50">{busy ? t("working") : t("signInBtn")}</button>
                <p className="mt-4 text-center text-[14px] text-white/50">{t("noAccount")} <Link href="/account" className="text-[#7fc4ff] hover:underline">{t("create")}</Link></p>
              </form>
            ) : (
              <div>
                <h2 className="text-2xl font-semibold">{t("billing")}</h2>
                <p className="mt-1 text-white/55">{t("billingSub", { email: session.email })}</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <input className={field} placeholder={t("name")} value={b.name} onChange={set("name")} autoComplete="name" />
                  <input className={field} placeholder={t("companyOpt")} value={b.company} onChange={set("company")} autoComplete="organization" />
                  <textarea className={`${field} resize-none sm:col-span-2`} rows={2} placeholder={t("address")} value={b.address} onChange={set("address")} autoComplete="street-address" />
                  <input className={field} placeholder={t("country")} value={b.country} onChange={set("country")} autoComplete="country-name" />
                  {india ? (
                    <select className={field} value={b.state} onChange={set("state")}>
                      <option value="">{t("state")}</option>
                      {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  ) : (
                    <input className={field} placeholder={t("region")} value={b.state} onChange={set("state")} />
                  )}
                  {india && <input className={`${field} sm:col-span-2`} placeholder={t("gstinOpt")} value={b.gstin} maxLength={15}
                    onChange={(e) => { setB({ ...b, gstin: e.target.value.toUpperCase() }); setErr(""); }} />}
                </div>
                {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[15px] text-red-300">{err}</p>}
                <button disabled={busy || !ready} onClick={pay} className="btn btn-logo mt-6 w-full justify-center disabled:cursor-not-allowed disabled:opacity-45">
                  <Lock size={17} /> {busy ? t("working") : t("pay", { amount: money(sub + gst, cur) })}
                </button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[12.5px] text-white/40"><ShieldCheck size={14} /> {t("secure")}</p>
              </div>
            )}
          </div>
        </div>
        <div className="lg:pt-[92px]">{summary}</div>
      </div>
    </section>
  );
}

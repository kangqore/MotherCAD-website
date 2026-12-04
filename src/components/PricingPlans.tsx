"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { beforeDiscount, money, PLANS, priceOf, type Currency } from "@/lib/shop";

/** The subscriptions: USD by default with an INR switch, single user or company (10 seats). Prices before GST. */
export default function PricingPlans() {
  const t = useTranslations("pricing");
  const [cur, setCur] = useState<Currency>("USD");
  const [kind, setKind] = useState<"single" | "company">("single");
  const plans = PLANS.filter((p) => p.kind === kind);
  const seg = (on: boolean) => `rounded-full px-4 py-1.5 text-[14.5px] transition ${on ? "bg-white font-semibold text-black" : "text-white/70 hover:text-white"}`;

  return (
    <div className="mt-12">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-full bg-black/40 p-1 ring-1 ring-white/10" role="group" aria-label={t("planType")}>
          <button onClick={() => setKind("single")} className={seg(kind === "single")}>{t("single")}</button>
          <button onClick={() => setKind("company")} className={seg(kind === "company")}>{t("company")}</button>
        </div>
        <div className="ml-auto flex rounded-full bg-black/40 p-1 ring-1 ring-white/10" role="group" aria-label={t("currency")}>
          <button onClick={() => setCur("USD")} className={seg(cur === "USD")}>USD $</button>
          <button onClick={() => setCur("INR")} className={seg(cur === "INR")}>INR ₹</button>
        </div>
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {plans.map((p) => {
          const featured = p.months === 12;
          const price = priceOf(p, cur), before = beforeDiscount(p, cur);
          return (
            <div key={p.code} className={`flex flex-col rounded-xl p-7 backdrop-blur ${featured ? "bg-white/[.12] ring-2 ring-[#00dcfd]/70" : "bg-black/40 ring-1 ring-white/10"}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-semibold">{t(`months${p.months}`)}</h2>
                {p.offPct > 0 && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${featured ? "bg-white text-ink" : "bg-[#00dcfd]/15 text-[#7fe8fb]"}`}>{t("off", { pct: p.offPct })}</span>}
              </div>
              <div className="mt-6">
                {p.offPct > 0 && <p className="text-[15px] text-white/45 line-through">{money(before, cur)}</p>}
                <p className="text-4xl font-semibold tabular-nums">{money(price, cur)}</p>
                <p className="mt-1 text-sm text-white/70">+ {t("gst")}</p>
              </div>
              <p className="mt-3 text-sm text-white/60">{kind === "company" ? t("seats10") : t("seat1")} · {t(`billed${p.months}`)}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-[15px]">
                {(t.raw("subFeatures") as string[]).map((f) => <li key={f} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0" /> {f}</li>)}
              </ul>
              <Link href={{ pathname: "/checkout", query: { plan: p.code, cur } }} className={`btn mt-8 justify-center ${featured ? "btn-white" : "btn-outline-light"}`}>{t("buy")}</Link>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[14px] text-white/60">{t("gstNote")}</p>
    </div>
  );
}

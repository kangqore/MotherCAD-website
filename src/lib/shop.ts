"use client";
// The shop's plans as shown on the website (the server's plans table decides at checkout).
// Prices before GST; 18% GST is added at checkout. USD is shown by default.
import { AUTH_KEY, AUTH_URL, type Session } from "@/lib/auth";

export type Currency = "USD" | "INR";
export type Plan = { code: string; kind: "single" | "company"; months: 1 | 6 | 12; usd: number; inr: number; offPct: number };

// cents / paise
export const PLANS: Plan[] = [
  { code: "pro-single-1m", kind: "single", months: 1, usd: 999, inr: 92907, offPct: 0 },
  { code: "pro-single-6m", kind: "single", months: 6, usd: 5694, inr: 529570, offPct: 5 },
  { code: "pro-single-12m", kind: "single", months: 12, usd: 10789, inr: 1003396, offPct: 10 },
  { code: "pro-company-1m", kind: "company", months: 1, usd: 9990, inr: 929070, offPct: 0 },
  { code: "pro-company-6m", kind: "company", months: 6, usd: 56943, inr: 5295699, offPct: 5 },
  { code: "pro-company-12m", kind: "company", months: 12, usd: 107892, inr: 10033956, offPct: 10 },
];
export const GST_PCT = 18;

export function money(minor: number, cur: Currency) {
  return cur === "USD"
    ? "$" + (minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "₹" + (minor / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export const priceOf = (p: Plan, cur: Currency) => (cur === "USD" ? p.usd : p.inr);
/** the same months at the monthly price, before the discount (shown crossed out) */
export function beforeDiscount(p: Plan, cur: Currency) {
  const monthly = PLANS.find((x) => x.kind === p.kind && x.months === 1)!;
  return priceOf(monthly, cur) * p.months;
}
export const gstOf = (minor: number) => Math.round((minor * GST_PCT) / 100);

export type Billing = { name: string; company: string; address: string; state: string; country: string; gstin: string };
export type ShopOrder = { key_id: string; order_id: string; amount: number; currency: Currency; taxable: number; gst: number; export?: boolean; name: string; description: string;
  prefill: { email?: string; name?: string } };

/** opens the order on the server (prices and GST decided there) */
export async function startOrder(s: Session, plan: string, currency: Currency, billing: Billing): Promise<ShopOrder> {
  const r = await fetch(AUTH_URL + "/functions/v1/shop", {
    method: "POST",
    headers: { apikey: AUTH_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ plan, currency, billing }),
  }).catch(() => { throw new Error("Can't reach the server. Check your internet connection and try again."); });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? `Something went wrong (${r.status}).`);
  return d as ShopOrder;
}

/** Razorpay's payment window (their script, loaded once) */
export function loadRazorpay(): Promise<void> {
  return new Promise((ok, no) => {
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) return ok();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => ok();
    s.onerror = () => no(new Error("The payment window could not load. Check your connection."));
    document.body.appendChild(s);
  });
}

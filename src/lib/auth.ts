"use client";
// MotherCAD accounts on the website: the same Supabase accounts server the app signs in to.
// Only the publishable (public) key is used here; every table is protected by row-level security.
import { brand } from "./brand";

export const AUTH_URL = process.env.NEXT_PUBLIC_AUTH_URL ?? "https://psbquxylrvtfthoqmzuv.supabase.co";
export const AUTH_KEY = process.env.NEXT_PUBLIC_AUTH_KEY ?? "sb_publishable_Yboaqy3QY6bWbRobOz2yKA_33HEe-rW";
const STORE = "mothercad-session";
// Signed in at the accounts server, but the MotherCAD profile is not made yet (an account created with Google).
// Kept apart from the session, so the rest of the site sees "signed in" only for accounts that have a profile.
const PENDING = "mothercad-pending";
const OAUTH = "mothercad-oauth";

export type Session = { access_token: string; refresh_token: string; expires_at: number; email: string };
export type Profile = { full_name?: string; email?: string; phone?: string; employee_number?: string };
export type Device = { id: string; name?: string; os?: string; kind?: string; last_seen?: string; revoked_at?: string | null };

async function call<T>(method: string, path: string, body?: unknown, token?: string, extra: Record<string, string> = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(AUTH_URL + path, {
      method,
      headers: { apikey: AUTH_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the accounts server. Check your internet connection and try again.");
  }
  const data = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(friendly(r.status, data));
  return data as T;
}

const ACCOUNT_EXISTS = "An account with this email already exists. Log in instead, or reset your password.";

function friendly(status: number, d: Record<string, unknown>): string {
  const raw = String(d.error_description ?? d.msg ?? d.message ?? d.error ?? "");
  if (/invalid login credentials/i.test(raw)) return "That email and password don't match. Check them, or reset your password.";
  if (/email not confirmed/i.test(raw)) return "Confirm your email first: open the link we sent you, then log in.";
  if (/already registered/i.test(raw)) return ACCOUNT_EXISTS;
  if (/phone/i.test(raw) && status === 500) return "Check the phone number: it needs its country code (7 to 15 digits).";
  if (status === 429) return "Too many tries. Wait a minute, then try again.";
  return raw || `Something went wrong (${status}). Try again.`;
}

function keep(key: string, s: Session | null) {
  try {
    if (s) localStorage.setItem(key, JSON.stringify(s));
    else localStorage.removeItem(key);
  } catch { /* storage blocked: session lasts for this page only */ }
}

function save(s: Session | null) {
  keep(STORE, s);
  window.dispatchEvent(new Event("mothercad-auth")); // tell the navbar (Log in ↔ Profile)
}

type TokenReply = { access_token: string; refresh_token: string; expires_in: number; user?: { email?: string } };
const toSession = (t: TokenReply, email: string): Session => ({
  access_token: t.access_token, refresh_token: t.refresh_token, expires_at: Date.now() / 1000 + t.expires_in, email: t.user?.email ?? email,
});

/** Thrown by signIn for an account made with Google whose profile is not finished: the account page asks for it. */
export class NeedsProfile extends Error {
  constructor(public session: Session) { super("Finish your profile first: open the Account page and log in there."); }
}

/** Does this account have its MotherCAD profile? Every account made by email sign-up has; one made with Google gets
 *  it in the "Finish your profile" step. */
async function hasProfile(s: Session) {
  return (await call<unknown[]>("GET", `/rest/v1/profiles?select=id&id=eq.${userId(s)}`, undefined, s.access_token)).length > 0;
}

/** Keeps a new sign-in: as the session, or as the pending one while the account has no profile. */
async function settle(s: Session): Promise<"in" | "profile"> {
  if (await hasProfile(s)) { keep(PENDING, null); save(s); return "in"; }
  keep(PENDING, s);
  return "profile";
}

export async function signIn(email: string, password: string) {
  const s = toSession(await call<TokenReply>("POST", "/auth/v1/token?grant_type=password", { email, password }), email);
  if ((await settle(s)) === "profile") throw new NeedsProfile(s);
  return s;
}

export async function resetPassword(email: string) {
  await call("POST", "/auth/v1/recover", { email });
}

async function fresh(key: string): Promise<Session | null> {
  const put = (s: Session | null) => (key === STORE ? save(s) : keep(key, s));
  let s: Session | null = null;
  try { s = JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s;
  try {
    const t = await call<TokenReply>("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token });
    const n = toSession(t, s.email);
    put(n);
    return n;
  } catch {
    put(null);
    return null;
  }
}

/** the saved session, refreshed if it has expired; null when signed out */
export const currentSession = () => fresh(STORE);

/** a Google sign-in that still needs its profile (see completeProfile); null when there is none */
export const pendingSession = () => fresh(PENDING);

export async function signOut(s: Session) {
  save(null);
  await call("POST", "/auth/v1/logout?scope=local", {}, s.access_token).catch(() => {}); // this browser only: not the MotherCAD app too
}

/** the signed-in user's id, read from the access token (profiles can include organisation members) */
export function userId(s: Session) {
  try {
    const b = s.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return encodeURIComponent(JSON.parse(atob(b)).sub ?? "");
  } catch {
    return "";
  }
}

export async function loadAccount(s: Session) {
  const [profiles, devices] = await Promise.all([
    call<Profile[]>("GET", `/rest/v1/profiles?select=*&id=eq.${userId(s)}`, undefined, s.access_token).catch(() => [] as Profile[]),
    call<Device[]>("GET", "/rest/v1/devices?select=id,name,os,kind,last_seen,revoked_at&order=last_seen.desc", undefined, s.access_token).catch(() => [] as Device[]),
  ]);
  return { profile: profiles[0] ?? {}, devices: devices.filter((d) => !d.revoked_at) };
}

/** version of public/legal/privacy.txt; the app has its own copy and kPrivacyVersion (app/account.hpp) */
export const PRIVACY_VERSION = "v0.1.0";

export type Usage = "personal" | "professional";
/** employeeNumber may be empty for personal use; professional/company use needs one (the server checks the same) */
export type SignUp = { fullName: string; company?: string; address: string; altPhone?: string; email: string; employeeNumber: string; phone: string; password: string; usage: Usage };

/** Creates the account. Returns a session when the server signs the user straight in, or null when it
 *  first sends a confirmation email. */
export async function signUp(p: SignUp): Promise<Session | null> {
  const r = await call<Partial<TokenReply> & { identities?: unknown[] }>("POST", "/auth/v1/signup", {
    email: p.email,
    password: p.password,
    data: {
      full_name: p.fullName, phone: p.phone, privacy_version: PRIVACY_VERSION,
      ...(p.employeeNumber ? { employee_number: p.employeeNumber } : {}),
      usage_type: p.usage,  // answer A of the usage check (recorded by the server when the account is made)
      // kept with the account (user metadata) until the profiles table has columns for them
      ...(p.company ? { company: p.company } : {}),
      address: p.address,
      ...(p.altPhone ? { alt_phone: p.altPhone } : {}),
    },
  });
  // An email that already has an account: the server answers as if the sign-up worked (so nobody can test
  // which emails have accounts), creates nothing and sends no email. Its reply then has an empty identities
  // list; a real new account lists one. Without this the visitor waits for an email that never comes.
  if (!r.access_token && Array.isArray(r.identities) && r.identities.length === 0) throw new Error(ACCOUNT_EXISTS);
  if (!r.access_token) return null;
  const s = toSession(r as TokenReply, p.email);
  save(s);
  return s;
}

/** same rules as the app (checkPassword / normalizePhone / checkPhone in app/account.cpp) */
export const checkPassword = (p: string) =>
  p.length < 8 ? "pwLength" : !/\p{L}/u.test(p) || !/\d/.test(p) ? "pwMix" : "";

export function normalizePhone(code: string, number: string) {
  const raw = number.trim();
  const own = raw.startsWith("+") || raw.startsWith("00");
  let n = raw.replace(/\D/g, "");
  if (own) return "+" + (raw.startsWith("00") ? n.slice(2) : n);
  n = n.replace(/^0+/, "");
  return n ? "+" + code.replace(/\D/g, "") + n : "";
}

export const validPhone = (e164: string) => /^\+[1-9][0-9]{6,14}$/.test(e164);

/** a request to the accounts server's database (REST), signed in when a session is given */
export const rest = <T>(method: string, path: string, body?: unknown, s?: Session | null, extra?: Record<string, string>) =>
  call<T>(method, "/rest/v1/" + path, body, s?.access_token, extra);

// ---------------------------------------------------------------- email links (reset password, confirm email)
export type EmailLink = { kind: "recovery" | "signup" | "other"; session: Session } | { kind: "profile" } | { kind: "error"; code: string; message: string } | null;

/**
 * Links in Supabase emails come back to the site with the result in the address after "#":
 *   #access_token=…&refresh_token=…&expires_in=3600&type=recovery|signup|email_change…
 *   #error=access_denied&error_code=otp_expired&error_description=…
 * Reads it once, signs the visitor in, and clears it from the address bar.
 */
export async function readEmailLink(): Promise<EmailLink> {
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  if (!h.get("access_token") && !h.get("error")) return null;
  history.replaceState(null, "", window.location.pathname + window.location.search);
  if (h.get("error")) return { kind: "error", code: h.get("error_code") ?? h.get("error") ?? "", message: h.get("error_description") ?? "" };
  const token = h.get("access_token")!;
  let email = "";
  try { email = (await call<{ email?: string }>("GET", "/auth/v1/user", undefined, token)).email ?? ""; } catch { /* keep going */ }
  const s = toSession({ access_token: token, refresh_token: h.get("refresh_token") ?? "", expires_in: Number(h.get("expires_in") ?? 3600) }, email);
  // an account made with Google that has no profile yet (its owner asked for a password reset): the profile comes first
  if ((await settle(s).catch(() => { save(s); return "in" as const; })) === "profile") return { kind: "profile" };
  const type = h.get("type");
  return { kind: type === "recovery" ? "recovery" : type === "signup" || type === "email" ? "signup" : "other", session: s };
}

/** sets a new password for the signed-in visitor (after a reset link) */
export async function setNewPassword(s: Session, password: string) {
  await call("PUT", "/auth/v1/user", { password }, s.access_token);
}

// ---------------------------------------------------------------- sign in with Google
// The accounts server does the Google part and sends the visitor back here with a one-time code. The code is traded
// for a session together with a secret this browser made before it left (PKCE), so the code alone is worth nothing.

/** Is Google sign-in switched on at the accounts server? The button is shown only then. */
export async function googleEnabled(): Promise<boolean> {
  try { return (await call<{ external?: { google?: boolean } }>("GET", "/auth/v1/settings")).external?.google === true; }
  catch { return false; }
}

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** Leaves for Google. `next` is the page to open after signing in (a path on this site). */
export async function startGoogle(next?: string) {
  const back = `/account${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  // The server sends people back to the site's main address only. Start there, so the browser that comes back still
  // holds the secret it left with (browsers keep storage per address).
  const home = new URL(brand.url);
  if (window.location.hostname === "www." + home.hostname) {
    window.location.assign(`${home.origin}${back}${next ? "&" : "?"}google=start`);
    return;
  }
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const hashed = !!crypto.subtle;  // missing only on a page that is not https
  const challenge = hashed ? b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)))) : verifier;
  localStorage.setItem(OAUTH, JSON.stringify({ verifier, at: Date.now() }));
  const q = new URLSearchParams({ provider: "google", redirect_to: window.location.origin + back, code_challenge: challenge, code_challenge_method: hashed ? "s256" : "plain" });
  window.location.assign(`${AUTH_URL}/auth/v1/authorize?${q}`);
}

/** in: signed in. profile: signed in at Google, the MotherCAD profile comes next (pendingSession). */
export type GoogleResult = { kind: "in" } | { kind: "profile" } | { kind: "error"; message: string };
let googleBack: Promise<GoogleResult> | null | undefined;

/** Back from Google? Reads the answer from the address once, finishes the sign-in, and gives the same result to every
 *  caller on this page (the site-wide handler and the account page both ask). null when this is no such return. */
export function googleReturn(): Promise<GoogleResult> | null {
  if (googleBack === undefined) googleBack = readGoogleReturn();
  return googleBack;
}

/** the account page has shown the result: a later visit to it starts clean */
export function googleReturnShown() { googleBack = null; }

function readGoogleReturn(): Promise<GoogleResult> | null {
  const q = new URLSearchParams(window.location.search), h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const code = q.get("code"), error = q.get("error") ?? h.get("error");
  if (!code && !error) return null;
  let st: { verifier?: string; at?: number } | null = null;
  try { st = JSON.parse(localStorage.getItem(OAUTH) ?? "null"); } catch { /* not ours */ }
  // no Google sign-in was started in this browser just now: the address means something else (an email link)
  if (!st?.verifier || Date.now() - (st.at ?? 0) > 15 * 60_000) return null;
  try { localStorage.removeItem(OAUTH); } catch { /* storage blocked */ }
  const why = q.get("error_description") ?? h.get("error_description") ?? "";
  for (const k of ["code", "error", "error_code", "error_description"]) q.delete(k);
  const rest = q.toString();
  history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  if (error || !code) return Promise.resolve({ kind: "error", message: why });
  const verifier = st.verifier;
  return (async (): Promise<GoogleResult> => {
    try {
      const s = toSession(await call<TokenReply>("POST", "/auth/v1/token?grant_type=pkce", { auth_code: code, code_verifier: verifier }), "");
      return { kind: await settle(s) };
    } catch (x) {
      return { kind: "error", message: (x as Error).message };
    }
  })();
}

/** For the account page: who is signed in, or whose Google sign-in still needs its profile. */
export async function whoIsHere(): Promise<{ session: Session | null; pending: Session | null }> {
  const s = await currentSession();
  if (s) return { session: s, pending: null };
  const p = await pendingSession();
  if (!p) return { session: null, pending: null };
  // the profile may have been finished since (in another tab)
  const state = await settle(p).catch(() => "profile" as const);
  return state === "in" ? { session: p, pending: null } : { session: null, pending: p };
}

/** the name Google gave, to start the profile form with */
export function googleName(s: Session): string {
  try {
    const b = s.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const m = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)))).user_metadata ?? {};
    return String(m.full_name ?? m.name ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  } catch {
    return "";
  }
}

const TIMED_OUT = "Your Google sign-in has timed out. Choose Continue with Google again.";

/** Finishes an account made with Google: the same details as an email sign-up, and a password, because the MotherCAD
 *  app and the other log-in forms on this site sign in with email and password. */
export async function completeProfile(p: Omit<SignUp, "email">): Promise<Session> {
  const s = await pendingSession();
  if (!s) throw new Error(TIMED_OUT);
  // 1. the password, and the details an email sign-up keeps with the account
  const data = { ...(p.company ? { company: p.company } : {}), address: p.address, ...(p.altPhone ? { alt_phone: p.altPhone } : {}) };
  try {
    await call("PUT", "/auth/v1/user", { password: p.password, data }, s.access_token);
  } catch (x) {
    const m = (x as Error).message;
    if (/reauthentication/i.test(m)) { keep(PENDING, null); throw new Error(TIMED_OUT); }
    // a second try after step 2 failed: the password is already this one, so only the details are sent again
    if (!/different from the old|same password/i.test(m)) throw x;
    await call("PUT", "/auth/v1/user", { data }, s.access_token);
  }
  // 2. the profile, the privacy consent and the personal/professional answer, in one step on the server
  try {
    await call("POST", "/rest/v1/rpc/complete_profile", { p_full_name: p.fullName, p_phone: p.phone, p_usage_type: p.usage, p_privacy_version: PRIVACY_VERSION, p_employee_number: p.employeeNumber }, s.access_token);
  } catch (x) {
    if (!/already has a profile/i.test((x as Error).message)) throw x;  // finished in another tab meanwhile
  }
  keep(PENDING, null);
  save(s);
  return s;
}

/** "Use a different account": forgets the unfinished Google sign-in in this browser */
export async function dropPending() {
  const s = await pendingSession();
  keep(PENDING, null);
  if (s) await call("POST", "/auth/v1/logout?scope=local", {}, s.access_token).catch(() => {});
}

// ---------------------------------------------------------------- offline unlock keys
export type UnlockKey = { key: string; machine_code: string; expires: string };

/** asks the server for an unlock key for an offline computer (same as Account ▸ Make an unlock key in the app) */
export async function makeUnlockKey(s: Session, machineCode: string): Promise<UnlockKey> {
  let r: Response;
  try {
    r = await fetch(`${AUTH_URL}/functions/v1/unlock`, {
      method: "POST",
      headers: { apikey: AUTH_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ machine_code: machineCode }),
    });
  } catch {
    throw new Error("Can't reach the accounts server. Check your internet connection and try again.");
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Something went wrong (${r.status}). Try again.`);
  return d as UnlockKey;
}

/** "k7qm2hxa9rcptb4e" → "K7QM-2HXA-9RCP-TB4E" (letters A–Z and digits 2–9, like the app shows) */
export const formatMachineCode = (raw: string) =>
  raw.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 16).replace(/(.{4})(?=.)/g, "$1-");
export const validMachineCode = (code: string) => /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/.test(code);

/** when the account was created (for "Joined …" on the profile) */
export async function accountCreated(s: Session): Promise<string | null> {
  try { return (await call<{ created_at?: string }>("GET", "/auth/v1/user", undefined, s.access_token)).created_at ?? null; }
  catch { return null; }
}

/** changes my name in my MotherCAD profile (the app's My profile allows the same) */
export async function updateMyName(s: Session, fullName: string) {
  await rest("PATCH", `profiles?id=eq.${userId(s)}`, { full_name: fullName.replace(/\s+/g, " ").trim() }, s);
}

export type InstallerLink = { url: string; file_name: string; size: number | null; expires_in: number };
/** the installers the download server hands out: windows7 and windows7-x86 are the Windows 7 SP1 / 8 / 8.1 setups
 *  (64-bit and 32-bit), mac-older is the macOS 12 file (Monterey to 13.2), linux the x86-64 folder, linux-older the
 *  x86-64 folder for older systems (Ubuntu 20.04, Debian 10 and 11, RHEL 8), linux-arm64 the Raspberry Pi one,
 *  linux-arm64-flatpak the Flatpak for 64-bit ARM (Raspberry Pi OS 11 and 12, Ubuntu 22.04) */
export type Platform = "windows" | "windows7" | "windows7-x86" | "mac" | "mac-older" | "linux" | "linux-older" | "linux-arm64"
  | "linux-arm64-flatpak";

/** a 10-minute link to the newest installer; signed-in members only */
export async function installerLink(s: Session, platform: Platform): Promise<InstallerLink> {
  let r: Response;
  try {
    r = await fetch(`${AUTH_URL}/functions/v1/download`, {
      method: "POST",
      headers: { apikey: AUTH_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ platform }),
    });
  } catch {
    throw new Error("Can't reach the download server. Check your internet connection and try again.");
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Something went wrong (${r.status}). Try again.`);
  return d as InstallerLink;
}

// ---------------------------------------------------------------- remote approvals (/approve)
// A station asks (MotherCAD → create_approval_request); an owner/admin of that organisation decides here.
// The server's rules decide who may see and decide (approval_requests RLS + decide_approval_request).
export type Approval = {
  id: string; org_id: string; station: string; record_id: string; part_code: string;
  action: "scrap" | "void" | "confirm" | "reprint" | "setting_change" | "other";
  reason: string; details: { operator?: string; state?: string }; photo_path: string | null; status: "pending" | "approved" | "rejected" | "cancelled";
  decided_by_name: string; decided_at: string | null; decision_note: string; created_at: string; requested_by: string | null;
};
const APPROVAL_COLS = "id,org_id,station,record_id,part_code,action,reason,details,photo_path,status,decided_by_name,decided_at,decision_note,created_at,requested_by";

/** waiting requests (oldest first) or the last 50 decided ones, for the organisations this person may see */
export async function listApprovals(s: Session, waiting: boolean): Promise<Approval[]> {
  const q = waiting ? "status=eq.pending&order=created_at.asc&limit=200" : "status=neq.pending&order=created_at.desc&limit=50";
  return call<Approval[]>("GET", `/rest/v1/approval_requests?select=${APPROVAL_COLS}&${q}`, undefined, s.access_token);
}

export async function getApproval(s: Session, id: string): Promise<Approval | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await call<Approval[]>("GET", `/rest/v1/approval_requests?select=${APPROVAL_COLS}&id=eq.${id}`, undefined, s.access_token);
  return r[0] ?? null;
}

/** approve or reject; throws "already decided" if someone was quicker */
export async function decideApproval(s: Session, id: string, approve: boolean, note: string): Promise<string> {
  return call<string>("POST", "/rest/v1/rpc/decide_approval_request", { p_id: id, p_approve: approve, p_note: note.trim() }, s.access_token);
}

/** the organisations this person is an owner/admin of (only they can decide), and whether each has a licence */
export async function myAdminOrgs(s: Session): Promise<{ id: string; name: string; licensed: boolean }[]> {
  type Row = { org_id?: string; name?: string; role?: string; licensed?: boolean };
  // my_approval_orgs knows about licences; my_organizations is the fallback before that server change
  const rows = await call<Row[]>("POST", "/rest/v1/rpc/my_approval_orgs", {}, s.access_token)
    .catch(() => call<Row[]>("POST", "/rest/v1/rpc/my_organizations", {}, s.access_token).catch(() => [] as Row[]));
  return rows.filter((r) => r.role === "owner" || r.role === "admin")
    .map((r) => ({ id: String(r.org_id ?? ""), name: String(r.name ?? ""), licensed: r.licensed !== false }));
}

/** a 10-minute link to a request's photo (the bucket is private) */
export async function approvalPhotoUrl(s: Session, path: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}\.(jpg|png)$/i.test(path)) return null;
  const r = await call<{ signedURL?: string }>("POST", `/storage/v1/object/sign/approval-photos/${path}`, { expiresIn: 600 }, s.access_token).catch(() => ({} as { signedURL?: string }));
  return r.signedURL ? `${AUTH_URL}/storage/v1${r.signedURL}` : null;
}

/** public half of the server's web-push key (the private half is a server secret) */
export const PUSH_PUBLIC_KEY = "BALkPrLnZqbR8hkjbO-NTCWTcnVjvTJvUBLMraoQhMdH4Ie5hJ-Je4_F3WBrvca8ZzdHDcEqb017pG2Hy_c11s4";

function pushKey() {
  return Uint8Array.from(atob(PUSH_PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (PUSH_PUBLIC_KEY.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

/** whether a browser subscription was made with the server's current key (one made with an older key can't be delivered to) */
function madeWithCurrentKey(sub: PushSubscription): boolean {
  const k = sub.options?.applicationServerKey;
  if (!k) return true;  // the browser doesn't report the key
  const a = new Uint8Array(k), b = pushKey();
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** turns on approval notifications in this browser: asks permission, subscribes, saves it on the server */
export async function enableApprovalPush(s: Session): Promise<"on" | "denied" | "unsupported"> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  const reg = await navigator.serviceWorker.register("/sw-approve.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && !madeWithCurrentKey(sub)) {
    await sub.unsubscribe().catch(() => false);
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey() });
  const j = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  await call("POST", "/rest/v1/rpc/save_push_subscription", { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth }, s.access_token);
  return "on";
}

/** whether this browser already gets approval notifications */
export async function approvalPushOn(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("Notification" in window) || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return !!sub && madeWithCurrentKey(sub);
}

// ---------------------------------------------------------------- offline activation (/activate)
export type OfflineRequest = { format: string; v: number; key: string; fingerprint: string; machine_code?: string; device_name?: string; vm?: boolean };
export type OfflineResult = { lease: string; until: string; seat: number; seats: number; ends_at: string | null };

/** reads a MotherCAD activation request file (.mcreq); throws a plain message when it isn't one */
export function readActivationRequest(text: string): OfflineRequest {
  let r: OfflineRequest;
  try { r = JSON.parse(text); } catch { throw new Error("This is not a MotherCAD activation request file."); }
  if (r?.format !== "mothercad-activation-request" || !r.key || !r.fingerprint) throw new Error("This is not a MotherCAD activation request file.");
  return r;
}

/** takes a seat for the offline computer and returns its activation (the licence's owner only) */
export async function activateOffline(s: Session, r: OfflineRequest): Promise<OfflineResult> {
  const res = await fetch(AUTH_URL + "/functions/v1/activate", {
    method: "POST",
    headers: { apikey: AUTH_KEY, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ key: r.key, fingerprint: r.fingerprint, machine_code: r.machine_code ?? "", device_name: r.device_name ?? "", vm: !!r.vm, offline: true }),
  }).catch(() => { throw new Error("Can't reach the server. Check your internet connection and try again."); });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || !d.lease) {
    const inUse = Array.isArray(d.in_use) && d.in_use.length ? ` (${d.in_use.map((x: { device_name?: string }) => x.device_name || "a computer").join(", ")})` : "";
    throw new Error((d.error ?? `Something went wrong (${res.status}).`) + inUse);
  }
  return d as OfflineResult;
}

// ---------------------------------------------------------------- personal / professional (User Classification & Verification)
// A = the answer at signup, B = the answer before downloading; verified when they match (A ⇔ B). The server keeps
// every answer and correction with its time.
export type UsageState = { usage: Usage | null; verified: boolean; signup: Usage | null; last_download: Usage | null; match?: boolean | null; ask_again?: boolean };

export async function myUsage(s: Session): Promise<UsageState> {
  return call<UsageState>("POST", "/rest/v1/rpc/my_usage", {}, s.access_token);
}
export async function declareUsage(s: Session, stage: "signup" | "download", usage: Usage): Promise<UsageState> {
  return call<UsageState>("POST", "/rest/v1/rpc/declare_usage", { p_stage: stage, p_usage: usage }, s.access_token);
}
export async function correctUsage(s: Session, usage: Usage, reason: string): Promise<UsageState> {
  return call<UsageState>("POST", "/rest/v1/rpc/correct_usage", { p_usage: usage, p_reason: reason }, s.access_token);
}

// ---------------------------------------------------------------- licences, seats and orders (account page)
export type LicenceRow = { id: string; edition: string; seats: number; kind: string; ends_at: string | null; status: string; owner_user: string | null; created_at: string };
export type SeatRow = { id: string; license_id: string; device_name: string; machine_code: string; vm: boolean; first_seen: string; last_seen: string; released_at: string | null; user_id: string | null };
export type OrderRow = { id: string; plan_code: string; amount_paise: number; currency: string; status: string; license_id: string | null; created_at: string;
  invoice?: { number: string; pdf_path: string | null } | null };

/** the licences this person owns or holds a seat of, with their active computers */
export type ClaimedRow = { license_id: string; edition: string; claimed_at: string; expires: string | null };
export async function myLicences(s: Session): Promise<{ licences: LicenceRow[]; seats: SeatRow[]; claimed: ClaimedRow[] }> {
  const [licences, seats, claimed] = await Promise.all([
    call<LicenceRow[]>("GET", "/rest/v1/licenses?select=id,edition,seats,kind,ends_at,status,owner_user,created_at&order=created_at.desc", undefined, s.access_token).catch(() => [] as LicenceRow[]),
    call<SeatRow[]>("GET", "/rest/v1/activations?select=id,license_id,device_name,machine_code,vm,first_seen,last_seen,released_at,user_id&released_at=is.null&order=last_seen.desc", undefined, s.access_token).catch(() => [] as SeatRow[]),
    // keys added in the app (Licence → enter key); older keys have no seats on the server
    call<ClaimedRow[]>("GET", "/rest/v1/claimed_licenses?select=license_id,edition,claimed_at,expires&order=claimed_at.desc", undefined, s.access_token).catch(() => [] as ClaimedRow[]),
  ]);
  return { licences, seats, claimed: claimed.filter((c) => !licences.some((l) => l.id === c.license_id)) };
}

/** frees a computer's seat (the licence's owner, or that computer's own user) */
export async function releaseSeat(s: Session, activationId: string) {
  await call("POST", "/rest/v1/rpc/release_seat", { p_activation: activationId }, s.access_token);
}

/** orders and their invoices; empty until the shop is open */
export async function myOrders(s: Session): Promise<OrderRow[]> {
  const orders = await call<OrderRow[]>("GET", "/rest/v1/orders?select=id,plan_code,amount_paise,currency,status,license_id,created_at,invoice:invoices(number,pdf_path)&order=created_at.desc&limit=50",
    undefined, s.access_token).catch(() => [] as OrderRow[]);
  return orders.map((o) => ({ ...o, invoice: Array.isArray(o.invoice) ? o.invoice[0] ?? null : o.invoice }));
}

/** a 10-minute link to one of this person's invoice PDFs */
export async function invoiceUrl(s: Session, path: string): Promise<string | null> {
  const r = await call<{ signedURL?: string }>("POST", `/storage/v1/object/sign/invoices/${path}`, { expiresIn: 600 }, s.access_token).catch(() => ({} as { signedURL?: string }));
  return r.signedURL ? `${AUTH_URL}/storage/v1${r.signedURL}` : null;
}

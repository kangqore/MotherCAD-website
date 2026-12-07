"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Loader2, LogIn } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { currentSession, installerLink, type Platform, type Session } from "@/lib/auth";
import UsageCheck from "./UsageCheck";

// One click for signed-in members; everyone else is sent to log in (or sign up) and comes back here.
// note: a small heading above the button (the two Linux folders), which then sits closer to it.
// soon: the installer is not on the download server yet: a disabled button with this text instead of a download.
export default function DownloadButton({ platform, label, note, soon }: { platform: Platform; label: string; note?: string; soon?: string }) {
  const t = useTranslations("download");
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);  // personal or professional, asked before every download
  useEffect(() => { currentSession().then(setSession); }, []);

  async function go() {
    if (!session) return;
    setAsking(false);
    setBusy(true); setError("");
    try {
      const fresh = (await currentSession()) ?? session;
      const link = await installerLink(fresh, platform);
      window.location.href = link.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const cls = `btn btn-logo ${note ? "mt-3" : "mt-8"} w-full justify-center`;
  const heading = note ? <p className="mt-6 text-sm font-medium text-white/75">{note}</p> : null;
  if (soon)
    return (
      <>
        {heading}
        <button type="button" disabled className={`${cls} cursor-not-allowed opacity-60`}>
          <Download /> {soon}
        </button>
      </>
    );
  if (session === null)
    return (
      <>
        {heading}
        <Link href="/account?next=/download" className={cls}><LogIn /> {t("signInToDownload")}</Link>
        <p className="mt-3 text-center text-sm text-white/60">{t("freeAccount")}</p>
      </>
    );
  return (
    <>
      {heading}
      {asking && session && <UsageCheck session={session} onVerified={() => go()} onClose={() => setAsking(false)} />}
      <button type="button" onClick={() => setAsking(true)} disabled={busy || session === undefined} className={cls}>
        {busy ? <Loader2 className="animate-spin" /> : <Download />} {label}
      </button>
      {error && <p role="alert" className="mt-3 text-center text-sm text-red-300">{error}</p>}
    </>
  );
}

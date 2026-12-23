import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { alternatesFor } from "@/lib/paths";
import { Check, Laptop, MonitorDown, Terminal } from "lucide-react";
import DownloadButton from "@/components/DownloadButton";
import HeroArt from "@/components/HeroArt";
import { CtaBand } from "@/components/Sections";
import { mail } from "@/lib/brand";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "download" });
  return { title: t("title"), description: t("subtitle"), alternates: alternatesFor(locale, "/download") };
}

export default async function DownloadPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("download");
  const req = t.raw("req") as string[];
  const reqWin = t.raw("reqWin") as string[];
  const reqMac = t.raw("reqMac") as string[];
  const reqLinux = t.raw("reqLinux") as string[];
  return (
    <>
      <section className="relative overflow-hidden">
        <HeroArt />
        <div className="container-k relative py-24">
          <h1 className="text-[clamp(2.6rem,6vw,5rem)] font-semibold tracking-tight">{t("title")}</h1>
          <p className="mt-4 max-w-xl text-xl text-white/85">{t("subtitle")}</p>
          <div className="mt-12 grid max-w-4xl gap-3 md:grid-cols-2">
            {[
              // Each card names its own version (status): the downloads are not always rebuilt together, and
              // public/updates/latest.json lists the version of each one.
              // Three Windows files: Windows 10 / 11 (64-bit), and Windows 7 SP1 / 8 / 8.1 in 64-bit and 32-bit (built with
              // Qt's Windows 7 patches, without the built-in AI). All are offered, each named, as for the two Mac files.
              { title: t("winTitle"), sub: t("windows"), Icon: MonitorDown, status: t("statusWin"),
                buttons: [{ platform: "windows" as const, label: t("button"), note: t("winNew") },
                          { platform: "windows7" as const, label: t("buttonWinOlder"), note: t("winOlder") },
                          { platform: "windows7-x86" as const, label: t("buttonWinOlder32"), note: t("winOlder32") }] },
              // Two Mac files: the usual one (macOS 13.3 and newer) and the macOS 12 one (Monterey to 13.2, without the
              // built-in AI). A browser does not tell the site which macOS it is on, so both are offered, each named.
              { title: t("macTitle"), sub: t("mac"), Icon: Laptop, status: t("status"),
                buttons: [{ platform: "mac" as const, label: t("buttonMac"), note: t("macNew") },
                          { platform: "mac-older" as const, label: t("buttonMacOlder"), note: t("macOlder") }] },
            ].map(({ title, sub, Icon, status, buttons }) => (
              <div key={title} className="rounded-xl bg-black/40 p-8 ring-1 ring-white/10 backdrop-blur-md">
                <div className="flex items-center gap-4">
                  <Icon size={44} strokeWidth={1.2} />
                  <div>
                    <p className="text-2xl font-semibold">{title}</p>
                    <p className="text-sm text-white/70">{t("latest")}: {status}</p>
                  </div>
                </div>
                <p className="mt-4 text-white/85">{sub}</p>
                {buttons.map((b) => <DownloadButton key={b.platform} {...b} />)}
              </div>
            ))}
            <div className="rounded-xl bg-black/40 p-8 ring-1 ring-white/10 backdrop-blur-md md:col-span-2">
              <div className="flex items-center gap-4">
                <Terminal size={44} strokeWidth={1.2} />
                <div>
                  <p className="text-2xl font-semibold">{t("linuxTitle")}</p>
                  <p className="text-sm text-white/70">{t("latest")}: {t("statusLinux")}</p>
                </div>
              </div>
              <p className="mt-4 text-white/85">{t("linux")}</p>
              {/* Four downloads: the usual PC folder, the one for older PCs (built on an older system: Ubuntu 20.04, Debian
                  10 and 11, RHEL 8), the Raspberry Pi folder and the Flatpak for 64-bit ARM (Raspberry Pi OS 11 and 12,
                  Ubuntu 22.04). Two by two; notes of different lengths: each button sits at the bottom. */}
              <div className="grid gap-x-6 md:grid-cols-2">
                <div className="flex flex-col justify-end"><DownloadButton platform="linux" label={t("buttonLinux")} note={t("linuxPc")} /></div>
                <div className="flex flex-col justify-end"><DownloadButton platform="linux-older" label={t("buttonLinuxOlder")} note={t("linuxOlder")} /></div>
                <div className="flex flex-col justify-end"><DownloadButton platform="linux-arm64" label={t("buttonPi")} note={t("linuxPi")} /></div>
                <div className="flex flex-col justify-end"><DownloadButton platform="linux-arm64-flatpak" label={t("buttonPiFlatpak")} note={t("linuxPiFlatpak")} /></div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="bg-[#f4f6f9] py-16 text-ink">
        <div className="container-k">
          <h2 className="text-3xl font-semibold">{t("firstOpen")}</h2>
          <p className="mt-3 max-w-2xl text-lg text-ink/75">{t("firstOpenIntro")}</p>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {[{ h: t("macTitle"), steps: t.raw("firstOpenMac") as string[], Icon: Laptop, wide: false },
              { h: t("winTitle"), steps: t.raw("firstOpenWin") as string[], Icon: MonitorDown, wide: false },
              { h: t("linuxTitle"), steps: t.raw("firstOpenLinux") as string[], Icon: Terminal, wide: true },
              { h: t("flatpakTitle"), steps: t.raw("firstOpenFlatpak") as string[], Icon: Terminal, wide: true }].map(({ h, steps, Icon, wide }) => (
              <div key={h} className={`rounded-xl bg-white p-7 ring-1 ring-black/10${wide ? " md:col-span-2" : ""}`}>
                <div className="flex items-center gap-3"><Icon size={28} strokeWidth={1.4} /><h3 className="text-xl font-semibold">{h}</h3></div>
                <ol className="mt-4 list-decimal space-y-2 pl-5 text-lg">{steps.map((x) => <li key={x}>{x}</li>)}</ol>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="bg-white py-20 text-ink">
        <div className="container-k grid gap-14 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold">{t("requirements")}</h2>
            {[{ h: t("winTitle"), list: reqWin }, { h: t("macTitle"), list: reqMac }, { h: t("linuxTitle"), list: reqLinux }, { h: "", list: req }].map(({ h, list }, i) => (
              <div key={i} className="mt-6">
                {h && <h3 className="text-lg font-semibold">{h}</h3>}
                <ul className="mt-2 space-y-3 text-lg">
                  {list.map((r) => <li key={r} className="flex gap-3"><Check className="mt-1 shrink-0 text-brand" /> {r}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <div>
            <h2 className="text-3xl font-semibold">{t("drivers")}</h2>
            <p className="mt-6 text-lg leading-relaxed">{t("driversBody")}</p>
            <a href={mail("MotherCAD controller question")} className="btn btn-dark mt-8">{t("archive")}</a>
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  );
}

"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Code, Play } from "lucide-react";
import { Link } from "@/i18n/navigation";

// Illustrative MotherCAD script snippets shown in the feature panel.
const code: Record<string, string[]> = {
  design: [
    'job "Nameplate" {',
    '    import("logo.svg")                  //0',
    '    text("ACME TOOLS", arc = 120mm)     //1',
    '    hatch(spacing = 0.03mm, angle = 45) //2',
    '}',
  ],
  mark: [
    'job "Steel Tag" {',
    '    material = preset("Stainless 304")  //0',
    '    power = 80%; speed = 1200mm/s       //1',
    '    frequency = 30kHz',
    '    preview(redLight = true)            //2',
    '    mark()',
    '}',
  ],
  serial: [
    'job "Batch" {',
    '    val sn = serial(start = 1000, step = 1) //0',
    '    datamatrix("SN-$sn", size = 4mm)        //1',
    '    for (row in csv("orders.csv")) {        //2',
    '        text(row["customer"]); mark()',
    '    }',
    '}',
  ],
  automation: [
    'on tcp(port = 5020) { msg ->           //0',
    '    waitFor(input = "PART_SENSOR")     //1',
    '    job("Label").set("lot", msg.lot)',
    '    mark()                             //2',
    '    reply("OK ${msg.lot}")',
    '}',
  ],
  hardware: [
    'device {',
    '    controller = autodetect()          //0',
    '    lens = calibrate(field = 110mm)    //1',
    '    rotary(diameter = 25mm, steps = 3200) //2',
    '}',
  ],
};

const KW = /\b(job|val|for|in|on|device)\b/g;

function Line({ src, comment }: { src: string; comment?: string }) {
  const parts = src.split(/("[^"]*")/g);
  return (
    <div className="grid grid-cols-1 md:grid-cols-[350px_1fr] md:gap-4">
      <span className="whitespace-pre">
        {parts.map((p, i) =>
          p.startsWith('"') ? (
            <span key={i} className="text-[#6aab73]">{p}</span>
          ) : (
            <span key={i} dangerouslySetInnerHTML={{ __html: p.replace(/</g, "&lt;").replace(KW, '<span style="color:#cf8e6d">$1</span>').replace(/\b(\d+(\.\d+)?)/g, '<span style="color:#2aacb8">$1</span>') }} />
          ),
        )}
      </span>
      {comment && <span className="hidden italic text-[#7a9f5c] md:inline">{"// "}{comment}</span>}
    </div>
  );
}

export default function WhyMotherCAD() {
  const t = useTranslations("why");
  const nav = useTranslations("nav");
  const tabs = ["design", "mark", "serial", "automation", "hardware"] as const;
  const [active, setActive] = useState<(typeof tabs)[number]>("design");
  const comments = t.raw(`comments.${active}`) as string[];

  return (
    <section id="why" className="container-k pb-24">
      <h2 className="mb-7 text-[clamp(2rem,3.2vw,2.75rem)]">{t("title")}</h2>
      <div className="overflow-hidden rounded-lg bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-4 px-4">
          <div className="flex overflow-x-auto">
            {tabs.map((k) => (
              <button key={k} onClick={() => setActive(k)} className={`whitespace-nowrap border-b-2 px-4 pb-4 pt-5 text-[17px] transition ${active === k ? "border-white text-white" : "border-transparent text-white/75 hover:text-white"}`}>
                {t(`tabs.${k}`)}
              </button>
            ))}
          </div>
          <div className="hidden items-center gap-8 pr-4 text-[17px] md:flex">
            <Link href="/#docs" className="flex items-center gap-2 hover:text-brand-light"><Code size={26} strokeWidth={2} /> {t("open")}</Link>
            <Link href="/download" className="flex items-center gap-2 hover:text-brand-light"><Play fill="currentColor" /> {t("run")}</Link>
          </div>
        </div>
        <pre className="min-h-[470px] overflow-x-auto px-5 pb-6 pt-6 font-mono text-[14px] leading-[20px] text-[#bcbec4]">
          {code[active].map((l, i) => {
            const m = l.match(/^(.*?)\s*\/\/(\d)$/);
            return <Line key={active + i} src={m ? m[1] : l} comment={m ? comments[+m[2]] : undefined} />;
          })}
        </pre>
      </div>
      <Link href="/download" className="btn btn-outline-light mt-6 !px-8 !py-[13px] !text-[21px]">{nav("getStarted")}</Link>
    </section>
  );
}

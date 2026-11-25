"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { Link } from "@/i18n/navigation";

// Real MotherCAD: a .mcad job file, layer settings, production fields, the REST API and mothercad-cli.
// "//n" at the end of a line attaches comment n from messages (why.comments).
const code: Record<string, string[]> = {
  design: [
    "{",
    '  "format": "mothercad-job", "version": 1,          //0',
    '  "field": { "width": 110, "height": 110 },         //1',
    '  "objects": [',
    '    { "type": "text", "text": "S/N {serial}" },      //2',
    '    { "type": "code", "code_type": "qr", "text": "{qr}" }',
    "  ]",
    "}",
  ],
  mark: [
    '"layers": [{',
    '  "name": "Logo fill",',
    '  "power_pct": 80, "speed_mm_s": 800,               //0',
    '  "frequency_khz": 40, "passes": 2,                 //1',
    '  "hatch": true, "hatch_spacing_mm": 0.03           //2',
    "}]",
  ],
  serial: [
    '"text": "S/N {serial}"                              //0',
    '"text": "{date:DD.MM.YYYY}  {time}"                 //1',
    '"text": "{csv:Customer}"                            //2',
    '"text": "REV {revision} · {part}"',
    '"text": "{input:Operator}"',
  ],
  automation: [
    'curl -X POST "127.0.0.1:8811/open?path=tag.mcad"   //0',
    'curl -X POST "127.0.0.1:8811/text?id=O2&value=LOT-4471" //1',
    "curl -X POST 127.0.0.1:8811/mark                   //2",
    "curl 127.0.0.1:8811/status",
  ],
  hardware: [
    "mothercad-cli lmc-info                             //0",
    "mothercad-cli run --db line1.db --count 10         //1",
    "mothercad-cli verify --db line1.db                 //2",
    "mothercad-cli export --db line1.db --csv audit.csv",
  ],
};

const KW = /\b(curl|mothercad-cli|POST|true|false)\b/g;

function Line({ src, comment }: { src: string; comment?: string }) {
  const parts = src.split(/("[^"]*")/g);
  return (
    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,500px)_1fr] md:gap-6">
      <span className="whitespace-pre">
        {parts.map((p, i) =>
          p.startsWith('"') ? (
            <span key={i} className="text-[#6aab73]">{p}</span>
          ) : (
            <span key={i} dangerouslySetInnerHTML={{ __html: p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(KW, '<span style="color:#cf8e6d">$1</span>').replace(/\b(\d+(\.\d+)?)\b/g, '<span style="color:#2aacb8">$1</span>') }} />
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
          <div className="flex overflow-x-auto" role="tablist">
            {tabs.map((k) => (
              <button key={k} role="tab" aria-selected={active === k} onClick={() => setActive(k)} className={`whitespace-nowrap border-b-2 px-4 pb-4 pt-5 text-[17px] transition ${active === k ? "border-white text-white" : "border-transparent text-white/75 hover:text-white"}`}>
                {t(`tabs.${k}`)}
              </button>
            ))}
          </div>
          <Link href="/#story" className="hidden items-center gap-2 pr-4 text-[17px] hover:text-brand-light md:flex"><Play fill="currentColor" /> {t("open")}</Link>
        </div>
        <pre className="min-h-[300px] overflow-x-auto px-5 pb-6 pt-6 font-mono text-[14px] leading-[22px] text-[#bcbec4]" role="tabpanel">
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

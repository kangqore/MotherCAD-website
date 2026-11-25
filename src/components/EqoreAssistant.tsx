"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type Msg = { from: "bot" | "me"; text: string };
type Pose = "namaste" | "think";

/** Hologram projection of the eQORE mascot: tinted, scanlined, flickering, on a light-beam base. */
function Hologram({ pose, size }: { pose: Pose; size: number }) {
  const src = `/eqore/${pose}-wire.png`;
  const mask = { WebkitMaskImage: `url(${src})`, maskImage: `url(${src})` } as React.CSSProperties;
  return (
    <div className="holo" style={{ width: size, height: size * 1.15 }}>
      <div className="holo-rings"><i /><i /><i /></div>
      <div className="holo-beam" />
      <div className="holo-figure" key={pose}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="eQORE" className="holo-img" draggable={false} />
        <div className="holo-lines" style={mask} />
        <div className="holo-dust" />
      </div>
    </div>
  );
}

export default function EqoreAssistant() {
  const t = useTranslations("eqore");
  const [open, setOpen] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (open && msgs.length === 0) setMsgs([{ from: "bot", text: t("greeting") }]); }, [open, msgs.length, t]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, thinking]);

  // Keyword router until a real AI backend is connected.
  const reply = (q: string) => {
    const s = q.toLowerCase();
    if (/price|pricing|cost|plan|मूल्य/.test(s)) return t("a_pricing");
    if (/download|install|trial|डाउनलोड/.test(s)) return t("a_download");
    if (/hardware|machine|laser|cnc|हार्डवेयर/.test(s)) return t("a_hardware");
    if (/news|update|release|समाचार/.test(s)) return t("a_news");
    if (/contact|email|mail|sales|call|phone|support|संपर्क|ईमेल/.test(s)) return t("a_contact");
    return t("a_fallback");
  };

  const send = (text: string) => {
    const q = text.trim();
    if (!q || thinking) return;
    setMsgs((m) => [...m, { from: "me", text: q }]);
    setInput("");
    setThinking(true);
    setTimeout(() => { setMsgs((m) => [...m, { from: "bot", text: reply(q) }]); setThinking(false); }, 900);
  };

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col items-end gap-3">
      {open && (
        <div className="eqore-panel flex h-[min(560px,80vh)] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-3xl text-white">
          <div className="relative flex items-end gap-3 border-b border-blue-200/15 px-5 pt-4">
            <Hologram pose={thinking ? "think" : "namaste"} size={92} />
            <div className="pb-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-blue-200/80">{t("status")}</p>
              <p className="text-xl font-semibold">eQORE</p>
              <p className="text-xs text-white/50">{t("role")}</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label={t("close")} className="absolute right-4 top-4 rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white">✕</button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-[14px] leading-relaxed">
            {msgs.map((m, i) => (
              <div key={i} className={m.from === "me" ? "flex justify-end" : "flex"}>
                <p className={m.from === "me" ? "max-w-[80%] rounded-2xl rounded-br-sm bg-[#5291ff] px-4 py-2" : "eqore-bubble max-w-[85%] rounded-2xl rounded-bl-sm px-4 py-2"}>{m.text}</p>
              </div>
            ))}
            {thinking && <p className="eqore-bubble inline-flex gap-1 rounded-2xl px-4 py-3"><span className="eqore-dot" /><span className="eqore-dot" /><span className="eqore-dot" /></p>}
            {msgs.length <= 1 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {(["q_pricing", "q_download", "q_hardware"] as const).map((k) => (
                  <button key={k} onClick={() => send(t(k))} className="rounded-full border border-blue-200/30 px-3 py-1.5 text-xs text-blue-100 hover:bg-blue-200/10">{t(k)}</button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-blue-200/15 p-3">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("placeholder")} className="flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none placeholder:text-white/35 focus:border-blue-200/50" />
            <button type="submit" className="rounded-full bg-gradient-to-r from-[#2b76ff] to-[#118be1] px-4 text-sm font-semibold">{t("send")}</button>
          </form>
        </div>
      )}

      <button onClick={() => setOpen((o) => !o)} aria-label={t("open")} className="eqore-launcher group relative">
        <Hologram pose="namaste" size={64} />
        {!open && <span className="pointer-events-none absolute bottom-full right-0 mb-1 whitespace-nowrap rounded-full bg-black/70 px-3 py-1 text-xs text-blue-100 opacity-0 backdrop-blur transition group-hover:opacity-100">{t("hint")}</span>}
      </button>
    </div>
  );
}

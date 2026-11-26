"use client";
// "Inside MotherCAD": twelve scroll-driven feature demos on one marking station.
// Most features are drawn live onto the steel plate (a canvas texture); others add
// 3D props (controller board, file tiles, rotary, conveyor, pedal + PLC, MES server).
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Beam, Engraver, glowTexture, Label, PAL, Sparks } from "../three/kit";
import LaserMachine, { LENS_Y } from "../three/LaserMachine";
import { damp, FireMeter, itemPresence, local, MarkPace, smooth, type StoryState } from "./store";
import { sound } from "@/lib/sound";

type V2 = [number, number];
const N = 12;
const SZ = 1.6; // plate size
const BG = "#2a2c32";
const MARK = "#eef0f4";

/* ---------- 2D helpers (normalised 0..1 plate coordinates) ---------- */
function polyLen(pts: V2[]) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return l;
}
/** draw a list of polylines up to `prog` (0..1 of total length); returns the laser head */
function drawPaths(c: CanvasRenderingContext2D, paths: V2[][], prog: number, W: number, width = 4): V2 | null {
  const total = paths.reduce((a, p) => a + polyLen(p), 0) || 1;
  let budget = Math.max(0, Math.min(1, prog)) * total;
  let head: V2 | null = null;
  c.lineWidth = width;
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const pts of paths) {
    if (budget <= 0) break;
    c.beginPath();
    c.moveTo(pts[0][0] * W, pts[0][1] * W);
    for (let i = 1; i < pts.length && budget > 0; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const seg = Math.hypot(bx - ax, by - ay);
      const f = Math.min(1, budget / (seg || 1e-6));
      const hx = ax + (bx - ax) * f, hy = ay + (by - ay) * f;
      c.lineTo(hx * W, hy * W);
      budget -= seg;
      if (f < 1) head = [hx, hy];
    }
    c.stroke();
  }
  return prog > 0 && prog < 1 ? head : null;
}
const circ = (cx: number, cy: number, r: number, n = 90): V2[] => Array.from({ length: n + 1 }, (_, k) => [cx + Math.cos((k / n) * Math.PI * 2 - Math.PI / 2) * r, cy + Math.sin((k / n) * Math.PI * 2 - Math.PI / 2) * r]);
const star = (cx: number, cy: number, r: number): V2[] => Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI * 2 - Math.PI / 2; const rr = k % 2 ? r * 0.45 : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
const rect = (x: number, y: number, w: number, h: number): V2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
function revealText(c: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, prog: number, W: number, align: CanvasTextAlign = "center", weight = 700): V2 | null {
  c.font = `${weight} ${px}px Arial`;
  c.textAlign = align;
  c.textBaseline = "middle";
  const w = c.measureText(text).width;
  const x0 = align === "center" ? x * W - w / 2 : x * W;
  const p = Math.max(0, Math.min(1, prog));
  c.save();
  c.beginPath();
  c.rect(x0 - 2, 0, w * p + 2, W);
  c.clip();
  c.fillText(text, x * W, y * W);
  c.restore();
  return p > 0 && p < 1 ? [(x0 + w * p) / W, y + Math.sin(p * 90) * (px / W) * 0.3] : null;
}
function matrix(n: number, seed: number, finder: "qr" | "dm") {
  let r = seed * 7919 + 3;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const m = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() > 0.5));
  if (finder === "dm") for (let i = 0; i < n; i++) { m[i][0] = true; m[n - 1][i] = true; m[0][i] = i % 2 === 0; m[i][n - 1] = i % 2 === 1; }
  else for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) m[oy + i][ox + j] = i === 0 || i === 6 || j === 0 || j === 6 || (i > 1 && i < 5 && j > 1 && j < 5);
  return m;
}
function drawMatrix(c: CanvasRenderingContext2D, m: boolean[][], x: number, y: number, s: number, prog: number, W: number): V2 | null {
  const n = m.length, cell = (s / n) * W;
  const rows = Math.floor(prog * n);
  for (let i = 0; i < n; i++) {
    if (i > rows) break;
    const cols = i < rows ? n : Math.floor((prog * n - rows) * n);
    for (let j = 0; j < cols; j++) if (m[i][j]) c.fillRect(x * W + j * cell, y * W + i * cell, cell + 0.5, cell + 0.5);
  }
  return prog > 0 && prog < 1 ? [x + ((prog * n - rows) * s), y + (rows + 0.5) * (s / n)] : null;
}

const QR = matrix(25, 4, "qr"), DM = matrix(16, 9, "dm");
const BARS = Array.from({ length: 70 }, (_, k) => ((k * 7919) % 5) + 1);

type StepOut = { head: V2 | null; red?: boolean };
/** draws step k at phase p (0..1) with opacity a; returns where the beam points */
function drawStep(c: CanvasRenderingContext2D, k: number, p: number, a: number, W: number): StepOut {
  p = Math.max(0, Math.min(1, p)); // neighbours are drawn during cross-fades with p outside 0..1
  c.globalAlpha = a;
  c.fillStyle = MARK;
  c.strokeStyle = MARK;
  const caption = (t: string) => { c.font = `600 30px Arial`; c.textAlign = "center"; c.fillStyle = "rgba(238,240,244,.55)"; c.fillText(t, W / 2, W * 0.93); c.fillStyle = MARK; };
  const P = smooth((p - 0.12) / 0.72); // marking window inside the step
  switch (k) {
    case 0: { caption("X / Y GALVO MIRRORS · 2 m/s"); return { head: drawPaths(c, [circ(0.5, 0.47, 0.3, 120), circ(0.5, 0.47, 0.18, 90)], P, W, 6) }; }
    case 1: {
      caption("DXF · AI · PLT · BMP · JPG · PNG");
      const h = drawPaths(c, [star(0.3, 0.42, 0.17), circ(0.7, 0.42, 0.15), rect(0.56, 0.28, 0.28, 0.28)], Math.min(1, P / 0.75), W, 6);
      const t = revealText(c, "DESIGN", 0.5, 0.74, 92, (P - 0.75) / 0.25, W);
      return { head: h ?? t };
    }
    case 2: {
      const cols = ["#9bbfff", "#5ad0ff", "#ffffff"];
      const segs: V2[][] = [rect(0.18, 0.16, 0.64, 0.6), circ(0.5, 0.46, 0.21), star(0.5, 0.46, 0.11)];
      let head: V2 | null = null;
      segs.forEach((s, j) => { c.strokeStyle = cols[j]; const h = drawPaths(c, [s], (P - j / 3) * 3, W, 7); if (h) head = h; });
      c.font = "600 26px Arial"; c.textAlign = "left";
      ["PEN 1 · 80% · 1200 mm/s · 30 kHz", "PEN 2 · 60% · 800 mm/s · 50 kHz · 2 PASS", "PEN 3 · 100% · 400 mm/s · MOPA 200 ns"].forEach((t, j) => { c.fillStyle = cols[j]; c.fillText(t, W * 0.12, W * (0.83 + j * 0.045)); });
      return { head };
    }
    case 3: {
      const ang = (20 + P * 100) * (Math.PI / 180);
      caption(`HATCH ${Math.round(20 + P * 100)}° · 0.03 MM`);
      c.save(); c.beginPath(); c.arc(W * 0.5, W * 0.45, W * 0.3, 0, Math.PI * 2); c.clip();
      c.translate(W * 0.5, W * 0.45); c.rotate(ang); c.lineWidth = 3;
      const lines = 40, shown = Math.floor(P * lines);
      for (let j = 0; j < shown; j++) { const y = (-0.32 + (j / lines) * 0.64) * W; c.beginPath(); c.moveTo(-0.34 * W, y); c.lineTo(0.34 * W, y); c.stroke(); }
      c.restore();
      c.lineWidth = 5; c.beginPath(); c.arc(W * 0.5, W * 0.45, W * 0.3, 0, Math.PI * 2); c.stroke();
      if (P <= 0 || P >= 1) return { head: null };
      const y = -0.32 + (shown / lines) * 0.64, xx = ((shown % 2 ? 1 : -1) * 0.28);
      return { head: [0.5 + Math.cos(ang) * xx - Math.sin(ang) * y, 0.45 + Math.sin(ang) * xx + Math.cos(ang) * y] };
    }
    case 4: {
      caption("RED-LIGHT PREVIEW · ALIGN BEFORE FIRING");
      c.globalAlpha = a * 0.35; drawPaths(c, [star(0.5, 0.45, 0.22)], 1, W, 5); c.globalAlpha = a;
      c.strokeStyle = "#ff2a2a"; c.setLineDash([18, 12]); c.lineWidth = 4; c.strokeRect(W * 0.26, W * 0.2, W * 0.48, W * 0.5); c.setLineDash([]);
      const per = ((p * 3) % 1) * 4, side = Math.floor(per), t = per - side;
      const pts: V2[] = [[0.26, 0.2], [0.74, 0.2], [0.74, 0.7], [0.26, 0.7], [0.26, 0.2]];
      const hp: V2 = [pts[side][0] + (pts[side + 1][0] - pts[side][0]) * t, pts[side][1] + (pts[side + 1][1] - pts[side][1]) * t];
      const g = c.createRadialGradient(hp[0] * W, hp[1] * W, 0, hp[0] * W, hp[1] * W, 30); g.addColorStop(0, "rgba(255,60,60,1)"); g.addColorStop(1, "rgba(255,0,0,0)");
      c.fillStyle = g; c.fillRect(hp[0] * W - 30, hp[1] * W - 30, 60, 60);
      return { head: p > 0.02 && p < 0.98 ? hp : null, red: true };
    }
    case 5: {
      const n = 1 + Math.floor(P * 999);
      caption("EXCEL / TXT → 1,000 PARTS · EACH UNIQUE");
      c.font = "700 120px Arial"; c.textAlign = "center"; c.fillText(`SN-${String(n).padStart(4, "0")}`, W / 2, W * 0.38);
      c.font = "600 44px Arial"; c.fillText("2026-11-14  ·  14:32  ·  SHIFT B", W / 2, W * 0.55);
      c.fillText(`LOT 26A  ·  ROW ${String(n).padStart(4, "0")} / 1000`, W / 2, W * 0.66);
      return { head: P > 0 && P < 1 ? [0.66 + Math.sin(p * 200) * 0.06, 0.38 + Math.cos(p * 170) * 0.04] : null };
    }
    case 6: {
      caption("QR · DATAMATRIX · CODE128 · UDI");
      const h1 = drawMatrix(c, QR, 0.1, 0.14, 0.36, P / 0.35, W);
      const h2 = drawMatrix(c, DM, 0.56, 0.18, 0.3, (P - 0.35) / 0.25, W);
      const bp = Math.max(0, Math.min(1, (P - 0.6) / 0.4));
      let x = 0.1; const shown = Math.floor(bp * BARS.length);
      for (let j = 0; j < shown; j++) { const w = BARS[j] * 0.0022; if (j % 2 === 0) c.fillRect(x * W, W * 0.6, w * W, W * 0.17); x += w; }
      c.font = "600 30px Arial"; c.textAlign = "left"; if (bp > 0.95) c.fillText("(01) 08901234567892 (17) 281231 (10) LOT26A", W * 0.1, W * 0.82);
      return { head: h1 ?? h2 ?? (bp > 0 && bp < 1 ? [x, 0.68] : null) };
    }
    case 7: caption("ROTARY AXIS · 360° WRAP"); return { head: null };
    case 8: caption("FEEDER SIGNAL · NEXT PART, THEN MARK"); return { head: null };
    case 9: {
      caption("I/O · START FROM PEDAL / PLC · DONE SIGNAL");
      c.font = "700 54px Arial"; c.textAlign = "left";
      const lit = (on: boolean, y: number, t: string) => { c.fillStyle = on ? "#3dff8a" : "rgba(238,240,244,.25)"; c.beginPath(); c.arc(W * 0.2, W * y, 18, 0, Math.PI * 2); c.fill(); c.fillStyle = MARK; c.fillText(t, W * 0.26, W * y); };
      lit(p > 0.25, 0.32, "IN 1 · START");
      lit(p > 0.75, 0.5, "OUT 1 · DONE");
      const h = revealText(c, "PART OK", 0.5, 0.72, 80, (p - 0.35) / 0.35, W);
      return { head: h };
    }
    case 10: {
      caption("REST API · MES → LASER");
      let head: V2 | null = null;
      for (let j = 0; j < 6; j++) { const h = revealText(c, `ORDER 4471 · SN ${String(j + 1).padStart(4, "0")} · OK`, 0.12, 0.2 + j * 0.1, 46, P * 6 - j, W, "left", 600); if (h) head = h; }
      return { head };
    }
    case 11: {
      const d = 0.55 * (1 - smooth(P / 0.8));
      caption(d < 0.01 ? "CALIBRATED · 100.00 × 100.00 MM ✓" : `FIELD DISTORTION ${(d * 18).toFixed(1)}%`);
      c.strokeStyle = d < 0.01 ? "#3dff8a" : MARK; c.lineWidth = 3;
      const warp = (x: number, y: number): V2 => { const dx = x - 0.5, dy = y - 0.45, r2 = (dx * dx + dy * dy) / 0.09; return [0.5 + dx * (1 + d * r2), 0.45 + dy * (1 + d * r2)]; };
      for (let j = 0; j <= 10; j++) {
        const t = 0.2 + (j / 10) * 0.5;
        c.beginPath(); for (let q = 0; q <= 30; q++) { const [x, y] = warp(t, 0.2 + (q / 30) * 0.5); if (q) c.lineTo(x * W, y * W); else c.moveTo(x * W, y * W); } c.stroke();
        c.beginPath(); for (let q = 0; q <= 30; q++) { const [x, y] = warp(0.25 + (q / 30) * 0.5, t - 0.05); if (q) c.lineTo(x * W, y * W); else c.moveTo(x * W, y * W); } c.stroke();
      }
      return { head: P > 0 && P < 0.8 ? warp(0.25 + ((p * 7) % 1) * 0.5, 0.2 + P * 0.5) : null };
    }
  }
  return { head: null };
}

/* ---------- scene ---------- */
export function FeaturesScene({ s, i }: { s: StoryState; i: number }) {
  const canvas = useMemo(() => {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return { c, ctx: c.getContext("2d")!, tex };
  }, []);
  // rotary band + three conveyor tags
  const rotEng = useMemo(() => {
    if (typeof document === "undefined") return null;
    const e = new Engraver(256, { bg: "#141417", mark: "#e9e9ee", glow: "rgba(140,189,255,.95)", aspect: 4 });
    e.setOps([{ kind: "text", text: "MOTHERCAD · ROTARY · 360° · MOTHERCAD · ROTARY · 360° ·", x: 0.01, y: 0.32, size: 0.2 }, { kind: "path", pts: Array.from({ length: 120 }, (_, k) => [k / 119, 0.68 + Math.sin((k / 119) * Math.PI * 12) * 0.08] as V2), width: 0.03 }]);
    return e;
  }, []);
  const tags = useMemo(() => {
    if (typeof document === "undefined") return [];
    return [0, 1, 2].map((j) => {
      const e = new Engraver(128, { bg: "#33363d", mark: "#f2f2f4", glow: "rgba(140,189,255,.95)", aspect: 1.8 });
      e.setOps([{ kind: "text", text: `LOT 0${j + 1}`, x: 0.5, y: 0.38, size: 0.28, align: "center" }, { kind: "text", text: "OK ✓", x: 0.5, y: 0.72, size: 0.22, align: "center" }]);
      return e;
    });
  }, []);
  useEffect(() => () => { canvas?.tex.dispose(); rotEng?.dispose(); tags.forEach((t) => t.dispose()); }, [canvas, rotEng, tags]);

  const M = useMemo(() => ({
    steel: new THREE.MeshStandardMaterial({ color: "#c3c7cd", metalness: 1, roughness: 0.3 }),
    alu: new THREE.MeshStandardMaterial({ color: "#a9adb4", metalness: 1, roughness: 0.4 }),
    black: new THREE.MeshPhysicalMaterial({ color: "#16171b", metalness: 0.6, roughness: 0.45, clearcoat: 0.3 }),
    pcb: new THREE.MeshStandardMaterial({ color: "#0e5a36", roughness: 0.5 }),
    chip: new THREE.MeshStandardMaterial({ color: "#111214", roughness: 0.45 }),
    plastic: new THREE.MeshStandardMaterial({ color: "#d9dbe0", roughness: 0.55 }),
    green: new THREE.MeshStandardMaterial({ color: "#1f8f4e", roughness: 0.5 }),
    belt: new THREE.MeshStandardMaterial({ color: "#111214", roughness: 0.85 }),
    mirror: new THREE.MeshStandardMaterial({ color: "#ffffff", metalness: 1, roughness: 0.04 }),
    tile: new THREE.MeshPhysicalMaterial({ color: "#171f30", metalness: 0.2, roughness: 0.3, clearcoat: 1 }),
    plate: canvas ? new THREE.MeshStandardMaterial({ map: canvas.tex, metalness: 0.55, roughness: 0.42, emissive: "#ffffff", emissiveMap: canvas.tex, emissiveIntensity: 0.04 }) : null,
    rot: rotEng ? new THREE.MeshStandardMaterial({ map: rotEng.texture, metalness: 0.45, roughness: 0.45, emissive: "#ffffff", emissiveMap: rotEng.heat, emissiveIntensity: 2.6 }) : null,
    tags: tags.map((t) => new THREE.MeshStandardMaterial({ map: t.texture, metalness: 0.5, roughness: 0.45, emissive: "#ffffff", emissiveMap: t.heat, emissiveIntensity: 2.6 })),
  }), [canvas, rotEng, tags]);
  useEffect(() => () => Object.values(M).flat().forEach((m) => (m as THREE.Material | null)?.dispose()), [M]);

  const curves = useMemo(() => ({
    ctrl: [new THREE.CatmullRomCurve3([new THREE.Vector3(-1.1, 1.05, 0.3), new THREE.Vector3(-0.7, 1.5, 0.2), new THREE.Vector3(-0.2, 1.75, 0)]), new THREE.CatmullRomCurve3([new THREE.Vector3(-1.1, 0.85, 0.3), new THREE.Vector3(-0.6, 1.2, 0.35), new THREE.Vector3(-0.15, 1.6, 0.1)])],
    pedal: new THREE.CatmullRomCurve3([new THREE.Vector3(-1.35, -0.1, 0.9), new THREE.Vector3(-1.2, 0.4, 0.2), new THREE.Vector3(-0.5, 1.5, -0.3), new THREE.Vector3(0, 1.7, -0.2)]),
    plc: new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.7, -0.2), new THREE.Vector3(0.7, 1.4, -0.4), new THREE.Vector3(1.3, 0.6, -0.4), new THREE.Vector3(1.4, 0.3, -0.3)]),
    mes: new THREE.CatmullRomCurve3([new THREE.Vector3(-1.5, 0.9, -0.8), new THREE.Vector3(-1, 1.7, -0.6), new THREE.Vector3(-0.3, 1.9, -0.2), new THREE.Vector3(0, 1.75, 0)]),
  }), []);
  const tubes = useMemo(() => [curves.pedal, curves.plc, curves.mes].map((c) => new THREE.TubeGeometry(c, 64, 0.015, 8, false)), [curves]);
  useEffect(() => () => tubes.forEach((t) => t.dispose()), [tubes]);
  const glow = useMemo(() => (typeof document === "undefined" ? null : glowTexture()), []);

  const props = useRef<(THREE.Group | null)[]>([]);
  const plate = useRef<THREE.Group>(null);
  const sceneRoot = useRef<THREE.Group>(null);
  const mirrors = useRef<(THREE.Mesh | null)[]>([]);
  const rotCyl = useRef<THREE.Mesh>(null);
  const tagRefs = useRef<(THREE.Group | null)[]>([]);
  const encoder = useRef<THREE.Mesh>(null);
  const pedalTop = useRef<THREE.Mesh>(null);
  const pulses = useRef<(THREE.Sprite | null)[]>([]);
  const sm = useRef(0.2);
  const last = useRef<{ f: number; k: number; pk: number; out: StepOut }>({ f: -1, k: -1, pk: -1, out: { head: null } });
  const paces = useMemo(() => Array.from({ length: N }, () => new MarkPace()), []);
  const fire = useMemo(() => new FireMeter(), []);
  const on = useRef(0), red = useRef(0);
  const a = useMemo(() => new THREE.Vector3(0, 1.18, 0), []);
  const lens = useRef<THREE.Object3D>(null);
  const b = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((st, dtRaw) => {
    if (!canvas || !sceneRoot.current || !plate.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    sm.current = damp(sm.current, s.lib.feature, 10, Math.min(dtRaw, 0.25));
    const f = sm.current;
    const k = Math.max(0, Math.min(N - 1, Math.floor(f)));
    if (inView && k !== last.current.k) { if (last.current.k >= 0) sound?.whoosh(); last.current.k = k; }
    // each step's demo follows scroll
    for (let j = Math.max(0, k - 1); j <= Math.min(N - 1, k + 1); j++) paces[j].update(f - j, dt);
    const p = paces[k].value;

    // plate artwork: redraw only while something changes
    let out: StepOut = { head: null };
    if (Math.abs(f - last.current.f) > 0.0004 || Math.abs(p - last.current.pk) > 0.0004) {
      last.current.f = f;
      last.current.pk = p;
      const { ctx, c } = canvas;
      ctx.globalAlpha = 1;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, c.width, c.height);
      for (let j = Math.max(0, k - 1); j <= Math.min(N - 1, k + 1); j++) {
        const pres = itemPresence(j + 0.5 - f);
        if (pres < 0.01) continue;
        const o = drawStep(ctx, j, paces[j].value, pres, c.width);
        if (j === k) out = o;
      }
      ctx.globalAlpha = 1;
      canvas.tex.needsUpdate = true;
    } else out = last.current.out;
    last.current.out = out;

    // 3D props fade with their step
    props.current.forEach((g, j) => {
      if (!g) return;
      const pres = itemPresence(j + 0.5 - f);
      g.visible = pres > 0.002;
      g.scale.setScalar(Math.max(0.0001, pres));
    });
    mirrors.current.forEach((m, j) => { if (m) m.rotation.y = Math.sin(p * 60 + j) * 0.35 + (j ? 0.6 : -0.6); });
    if (encoder.current) encoder.current.rotation.z = -p * 40;
    if (pedalTop.current) pedalTop.current.rotation.x = -0.22 + smooth((p - 0.08) / 0.12) * 0.18 * (1 - smooth((p - 0.3) / 0.1));

    // beam target
    let target: V2 | null = out.head;
    let laserOn = 0, redOn = 0;
    if (k === 7 && rotCyl.current && rotEng) {
      const h = rotEng.draw(smooth((p - 0.12) / 0.72));
      rotCyl.current.rotation.x = -(rotEng.head[0]) * Math.PI * 2;
      if (h) { tmp.set((h[1] - 0.5) * 1.0, 0.36 + 0.26, 0); b.copy(sceneRoot.current.worldToLocal(plate.current.localToWorld(tmp.clone()))); laserOn = 1; }
      target = null;
    } else if (k === 8) {
      let hit = false;
      tagRefs.current.forEach((g, j) => {
        if (!g) return;
        const x = 1.2 - ((p * 2.4 + j * 0.8) % 2.4);
        g.position.x = x;
        const h = tags[j].draw(smooth((0.25 - x) / 0.5));
        if (h && !hit) { hit = true; tmp.set(x + (h[0] - 0.5) * 0.36, 0.12, (h[1] - 0.5) * 0.2); b.copy(sceneRoot.current!.worldToLocal(plate.current!.localToWorld(tmp.clone()))); }
      });
      laserOn = hit ? 1 : 0;
      target = null;
    } else if (target) {
      tmp.set((target[0] - 0.5) * SZ, 0.036, (target[1] - 0.5) * SZ);
      b.copy(sceneRoot.current.worldToLocal(plate.current.localToWorld(tmp.clone())));
      if (out.red) redOn = 1; else laserOn = 1;
    }
    if (lens.current) a.copy(sceneRoot.current.worldToLocal(lens.current.getWorldPosition(new THREE.Vector3())));
    const moving = fire.update(laserOn ? p : 0, dt);
    on.current = laserOn ? moving : on.current * Math.exp(-dt * 8);
    red.current = damp(red.current, redOn, 10, dt);
    s.laser[i] = inView ? on.current : 0;

    // signal pulses along cables (controller traces, pedal, PLC, MES)
    pulses.current.forEach((sp, j) => {
      if (!sp) return;
      let curve: THREE.CatmullRomCurve3 | null = null, u = 0, vis = 0;
      const tm = st.clock.elapsedTime;
      if (k === 0) { curve = curves.ctrl[j % 2]; u = (tm * 0.8 + j * 0.25) % 1; vis = itemPresence(0.5 - f); }
      else if (k === 9 && j < 3) { curve = curves.pedal; u = smooth((p - 0.1 - j * 0.03) / 0.18); vis = u > 0 && u < 1 ? 1 : 0; }
      else if (k === 9) { curve = curves.plc; u = smooth((p - 0.72 - (j - 3) * 0.03) / 0.18); vis = u > 0 && u < 1 ? 1 : 0; }
      else if (k === 10) { curve = curves.mes; u = (tm * 0.6 + j / 6) % 1; vis = itemPresence(10.5 - f); }
      sp.visible = !!curve && vis > 0.02;
      if (curve && sp.visible) { sp.position.copy(curve.getPoint(u)); const sc = 0.12 * vis; sp.scale.set(sc, sc, sc); }
    });
  });

  if (!canvas || !M.plate) return null;
  const setP = (j: number) => (g: THREE.Group | null) => { props.current[j] = g; };
  const tile = (txt: string, x: number, y: number, z: number, j: number) => (
    <group key={txt} position={[x, y, z]} rotation={[0, -0.2 + j * 0.08, 0]}>
      <mesh material={M.tile}><boxGeometry args={[0.42, 0.26, 0.03]} /></mesh>
      <Label text={txt} color="#ffffff" width={0.26} position={[0, 0, 0.017]} />
    </group>
  );

  return (
    <group ref={sceneRoot}>
      {/* the whole station is tilted toward the camera and enlarged so the plate artwork reads */}
      <group position={[0, 0.15, 0.3]} rotation={[0.32, 0, 0]} scale={1.22}>
      {/* marking station: bed + plate with live artwork */}
      <group ref={plate} rotation={[0, -0.35, 0]}>
        <mesh material={M.black} position={[0, -0.1, 0]}><boxGeometry args={[2.8, 0.12, 2.2]} /></mesh>
        <mesh material={M.steel} position={[0, 0, 0]}><boxGeometry args={[SZ, 0.07, SZ]} /></mesh>
        <mesh material={M.plate} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0355, 0]}><planeGeometry args={[SZ, SZ]} /></mesh>

        {/* 7: rotary axis with a cylinder */}
        <group ref={setP(7)}>
          <mesh ref={rotCyl} material={M.rot!} position={[0, 0.36, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.26, 0.26, 1.0, 64]} /></mesh>
          <mesh material={M.black} position={[0.72, 0.36, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.3, 0.3, 0.2, 40]} /></mesh>
          <mesh material={M.black} position={[0.95, 0.3, 0]}><boxGeometry args={[0.3, 0.5, 0.5]} /></mesh>
          <mesh material={M.steel} position={[-0.6, 0.36, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.16, 0.2, 24]} /></mesh>
        </group>

        {/* 8: conveyor bringing parts in on the feeder signal */}
        <group ref={setP(8)}>
          <mesh material={M.belt} position={[0, 0.07, 0]}><boxGeometry args={[2.5, 0.04, 0.5]} /></mesh>
          {[-0.28, 0.28].map((z) => <mesh key={z} material={M.alu} position={[0, 0.08, z]}><boxGeometry args={[2.5, 0.08, 0.04]} /></mesh>)}
          {[0, 1, 2].map((j) => (
            <group key={j} ref={(g) => { tagRefs.current[j] = g; }} position={[0, 0.11, 0]}>
              <mesh material={M.steel}><boxGeometry args={[0.36, 0.03, 0.2]} /></mesh>
              <mesh material={M.tags[j]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}><planeGeometry args={[0.36, 0.2]} /></mesh>
            </group>
          ))}
          <mesh ref={encoder} material={M.steel} position={[1.3, 0.12, 0.38]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.1, 0.1, 0.04, 6]} /></mesh>
          <mesh material={M.black} position={[1.3, 0.12, 0.43]}><boxGeometry args={[0.1, 0.1, 0.06]} /></mesh>
        </group>
      </group>

      {/* 0: controller board feeding the galvo mirrors */}
      <group ref={setP(0)}>
        <group position={[-1.25, 0.95, 0.35]} rotation={[-0.15, 0.55, 0]}>
          <mesh material={M.pcb}><boxGeometry args={[0.8, 0.55, 0.025]} /></mesh>
          <mesh material={M.chip} position={[-0.1, 0.04, 0.025]}><boxGeometry args={[0.24, 0.24, 0.03]} /></mesh>
          <Label text="Controller" color="#ffffff" width={0.2} position={[-0.1, 0.04, 0.042]} />
          {[[0.22, 0.15], [0.22, -0.05], [0.25, -0.18]].map(([x, y], j) => <mesh key={j} material={M.chip} position={[x, y, 0.02]}><boxGeometry args={[0.12, 0.08, 0.02]} /></mesh>)}
          {Array.from({ length: 8 }, (_, j) => <mesh key={`c${j}`} material={M.steel} position={[-0.34 + j * 0.05, -0.24, 0.02]}><boxGeometry args={[0.03, 0.05, 0.02]} /></mesh>)}
        </group>
        {[0, 1].map((j) => (
          <group key={j} position={[j ? 0.42 : -0.42, 1.38, 0.35]}>
            <mesh ref={(m) => { mirrors.current[j] = m; }} material={M.mirror}><boxGeometry args={[0.16, 0.11, 0.008]} /></mesh>
            <mesh material={M.black} position={[0, -0.09, 0]}><cylinderGeometry args={[0.025, 0.025, 0.12, 12]} /></mesh>
            <Label text={j ? "Y mirror" : "X mirror"} color="#9bbfff" width={0.22} position={[0, 0.12, 0]} />
          </group>
        ))}
      </group>

      {/* 1: imported file types floating in */}
      <group ref={setP(1)}>
        {["DXF", "AI", "PLT", "BMP", "JPG", "PNG"].map((t, j) => tile(t, -1.25 + (j % 2) * 0.5, 1.45 - Math.floor(j / 2) * 0.33, 0.3, j))}
      </group>

      {/* 2: pen layers */}
      <group ref={setP(2)}>
        {[["#9bbfff", "Pen 1"], ["#5ad0ff", "Pen 2"], ["#ffffff", "Pen 3"]].map(([col, t], j) => (
          <group key={t} position={[-1.3, 1.3 - j * 0.3, 0.3]}>
            <mesh><boxGeometry args={[0.1, 0.1, 0.02]} /><meshBasicMaterial color={col} toneMapped={false} /></mesh>
            <Label text={t} color="#ffffff" width={0.3} position={[0.26, 0, 0]} />
          </group>
        ))}
      </group>

      {/* 9: foot pedal + PLC with signal cables */}
      <group ref={setP(9)}>
        <group position={[-1.35, -0.18, 0.95]}>
          <mesh material={M.black}><boxGeometry args={[0.36, 0.06, 0.5]} /></mesh>
          <mesh ref={pedalTop} material={M.alu} position={[0, 0.07, 0.02]} rotation={[-0.22, 0, 0]}><boxGeometry args={[0.3, 0.03, 0.42]} /></mesh>
        </group>
        <group position={[1.42, 0.25, -0.3]}>
          <mesh material={M.plastic}><boxGeometry args={[0.5, 0.6, 0.22]} /></mesh>
          <mesh material={M.green} position={[0, 0.22, 0.115]}><boxGeometry args={[0.44, 0.08, 0.02]} /></mesh>
          <Label text="PLC" color="#16171b" width={0.16} position={[-0.12, 0, 0.112]} />
        </group>
        <mesh geometry={tubes[0]} material={M.black} />
        <mesh geometry={tubes[1]} material={M.black} />
      </group>

      {/* 10: MES server feeding jobs over the REST API */}
      <group ref={setP(10)}>
        <group position={[-1.55, 0.55, -0.85]}>
          <mesh material={M.black}><boxGeometry args={[0.55, 1.3, 0.6]} /></mesh>
          {Array.from({ length: 7 }, (_, j) => (
            <group key={j} position={[0, 0.5 - j * 0.16, 0.302]}>
              <mesh material={M.alu}><boxGeometry args={[0.5, 0.12, 0.004]} /></mesh>
              <mesh position={[0.18, 0, 0.004]}><circleGeometry args={[0.012, 10]} /><meshBasicMaterial color={j % 3 ? "#3dff8a" : "#7baaff"} toneMapped={false} /></mesh>
            </group>
          ))}
          <Label text="MES" color="#ffffff" width={0.18} position={[0, 0.78, 0.31]} />
        </group>
        <mesh geometry={tubes[2]} material={M.black} />
      </group>

      {glow && Array.from({ length: 6 }, (_, j) => (
        <sprite key={j} ref={(sp) => { pulses.current[j] = sp; }} visible={false}>
          <spriteMaterial map={glow} color={j % 2 ? PAL.magenta : PAL.violetLight} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      ))}

      <group rotation={[0, -0.35, 0]}>
        <LaserMachine position={[0, 1.6, 0]} reach={1.3} drop={1.85} armAngle={i % 2 ? 0.8 : -0.8} />
        <object3D ref={lens} position={[0, 1.6 + LENS_Y, 0]} /> {/* lens exit */}
      </group>
      </group>
      <pointLight position={[1.6, 2.2, 2.4]} intensity={8} color="#ffffff" distance={9} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Beam get={() => ({ a, b, on: red.current * 0.7 })} color="#ff2020" />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} count={240} />
    </group>
  );
}

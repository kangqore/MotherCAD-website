"use client";
// "The MotherCAD interface": a live mock of the MotherCAD UI rendered to a canvas and shown on
// a 3D monitor. Scrolling tours seven areas; pressing Mark (F2) on screen makes the
// laser machine beside the monitor engrave the same artwork.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Beam, Engraver, PAL, Sparks } from "../three/kit";
import LaserMachine, { LENS_Y } from "../three/LaserMachine";
import { damp, FireMeter, local, MarkPace, smooth, type StoryState } from "./store";
import { sound } from "@/lib/sound";

type Ctx = CanvasRenderingContext2D;
type V2 = [number, number];
const N = 7;
const CW = 2048, CH = 1280;
const C = { bg: "#121218", title: "#0c0c11", panel: "#1a1a23", panel2: "#22222d", line: "#2f2f3d", text: "#dcdce8", dim: "#8a8aa0", acc: "#5291ff", acc2: "#118be1", ws: "#0b0b10", green: "#3dff8a" };
const WS = { x: 440, y: 144, w: 1208, h: 1056 };
const F = { cx: 1044, cy: 676, half: 400 };
const PENS = ["#000000", "#ff4747", "#3ddc6a", "#3b7bff", "#ffd23b", "#118be1"];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---------- canvas primitives ---------- */
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill?: string | null, stroke?: string | null, lw = 2) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function tx(c: Ctx, t: string, x: number, y: number, sz: number, col = C.text, wt = 600, al: CanvasTextAlign = "left") {
  c.font = `${wt} ${sz}px Arial`;
  c.fillStyle = col;
  c.textAlign = al;
  c.textBaseline = "middle";
  c.fillText(t, x, y);
}
function starPath(c: Ctx, cx: number, cy: number, r: number) {
  c.beginPath();
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const rr2 = k % 2 ? r * 0.45 : r;
    const x = cx + Math.cos(a) * rr2, y = cy + Math.sin(a) * rr2;
    if (k) c.lineTo(x, y); else c.moveTo(x, y);
  }
  c.closePath();
}
function cursor(c: Ctx, x: number, y: number, down = false) {
  c.save();
  c.translate(x, y);
  c.scale(1.6, 1.6);
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(0, 26); c.lineTo(7, 20); c.lineTo(12, 31); c.lineTo(16, 29); c.lineTo(11, 18); c.lineTo(20, 18); c.closePath();
  c.fillStyle = "#ffffff"; c.fill();
  c.strokeStyle = "#000000"; c.lineWidth = 1.6; c.stroke();
  c.restore();
  if (down) { c.beginPath(); c.arc(x, y, 26, 0, Math.PI * 2); c.strokeStyle = "rgba(123,170,255,.9)"; c.lineWidth = 4; c.stroke(); }
}
function cursorPath(p: number, keys: [number, number, number][]): V2 {
  if (p <= keys[0][0]) return [keys[0][1], keys[0][2]];
  for (let k = 1; k < keys.length; k++) {
    if (p <= keys[k][0]) {
      const t = smooth((p - keys[k - 1][0]) / (keys[k][0] - keys[k - 1][0]));
      return [lerp(keys[k - 1][1], keys[k][1], t), lerp(keys[k - 1][2], keys[k][2], t)];
    }
  }
  const l = keys[keys.length - 1];
  return [l[1], l[2]];
}
function hl(c: Ctx, x: number, y: number, w: number, h: number, label: string) {
  c.save();
  c.shadowColor = "rgba(82,145,255,.9)";
  c.shadowBlur = 30;
  rr(c, x, y, w, h, 10, null, "#7baaff", 5);
  c.restore();
  c.fillStyle = "rgba(82,145,255,.12)";
  c.fillRect(x, y, w, h);
  c.font = "700 34px Arial";
  const tw = c.measureText(label).width;
  const lx = Math.min(Math.max(x + w / 2 - tw / 2 - 20, 20), CW - tw - 60);
  const ly = y + h + 70 > CH ? y - 70 : y + h + 16;
  rr(c, lx, ly, tw + 40, 54, 27, C.acc);
  tx(c, label, lx + 20, ly + 28, 34, "#ffffff", 700);
}
function toast(c: Ctx, text: string, a = 1) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha = a;
  c.font = "700 40px Arial";
  const w = c.measureText(text).width + 70;
  rr(c, F.cx - w / 2, WS.y + 50, w, 76, 38, "rgba(16,23,36,.94)", "#7baaff", 3);
  tx(c, text, F.cx, WS.y + 89, 40, "#ffffff", 700, "center");
  c.restore();
}
function dialog(c: Ctx, x: number, y: number, w: number, h: number, title: string) {
  c.save();
  c.shadowColor = "rgba(0,0,0,.6)";
  c.shadowBlur = 50;
  rr(c, x, y, w, h, 16, C.panel2, C.line, 2);
  c.restore();
  rr(c, x, y, w, 64, 16, "#2a2a37");
  c.fillStyle = "#2a2a37";
  c.fillRect(x, y + 40, w, 24);
  tx(c, title, x + 28, y + 33, 30, "#ffffff", 700);
  tx(c, "✕", x + w - 40, y + 33, 28, C.dim, 600, "center");
}
function dropdown(c: Ctx, x: number, y: number, items: [string, string][], hover: number) {
  const w = 420, h = items.length * 58 + 16;
  c.save();
  c.shadowColor = "rgba(0,0,0,.6)";
  c.shadowBlur = 30;
  rr(c, x, y, w, h, 10, C.panel2, C.line);
  c.restore();
  items.forEach(([t, k], j) => {
    if (j === hover) rr(c, x + 8, y + 8 + j * 58, w - 16, 54, 8, C.acc);
    tx(c, t, x + 28, y + 35 + j * 58, 28, "#ffffff", 600);
    tx(c, k, x + w - 24, y + 35 + j * 58, 24, j === hover ? "#e2ecff" : C.dim, 600, "right");
  });
}
function chips(c: Ctx, x: number, y: number, list: string[], shown: number) {
  let cx = x;
  list.slice(0, shown).forEach((t) => {
    c.font = "700 30px Arial";
    const w = c.measureText(t).width + 40;
    if (cx + w > x + 760) return;
    rr(c, cx, y, w, 56, 28, "rgba(82,145,255,.2)", "#7baaff", 2);
    tx(c, t, cx + 20, y + 29, 30, "#ffffff", 700);
    cx += w + 14;
  });
}

/* ---------- photo + image processing variants ---------- */
function makePhotos() {
  const w = 360, h = 260;
  const base = document.createElement("canvas");
  base.width = w; base.height = h;
  const x = base.getContext("2d")!;
  const sky = x.createLinearGradient(0, 0, 0, 170);
  sky.addColorStop(0, "#1f376b"); sky.addColorStop(0.6, "#d4568a"); sky.addColorStop(1, "#ffb36b");
  x.fillStyle = sky; x.fillRect(0, 0, w, 170);
  x.fillStyle = "#ffe2a6"; x.beginPath(); x.arc(250, 150, 34, 0, Math.PI * 2); x.fill();
  const sea = x.createLinearGradient(0, 170, 0, h);
  sea.addColorStop(0, "#3b3f8a"); sea.addColorStop(1, "#0f1433");
  x.fillStyle = sea; x.fillRect(0, 170, w, h - 170);
  for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(255,210,170,${0.35 - k * 0.02})`; x.lineWidth = 2; x.beginPath(); x.moveTo(200 - k * 4, 180 + k * 6); x.lineTo(300 + k * 4, 180 + k * 6); x.stroke(); }
  x.fillStyle = "#14121e"; x.beginPath(); x.moveTo(30, 260); x.lineTo(60, 200); x.lineTo(150, 196); x.lineTo(190, 260); x.fill();
  x.fillStyle = "#f2f0ea"; x.beginPath(); x.moveTo(88, 200); x.lineTo(96, 80); x.lineTo(124, 80); x.lineTo(132, 200); x.fill();
  x.fillStyle = "#c8323c"; [100, 140, 178].forEach((y) => { x.fillRect(90, y, 40, 14); });
  x.fillStyle = "#ffe08a"; x.fillRect(98, 64, 24, 16);
  x.fillStyle = "#14121e"; x.beginPath(); x.moveTo(92, 64); x.lineTo(110, 48); x.lineTo(128, 64); x.fill();
  x.fillStyle = "rgba(255,230,150,.28)"; x.beginPath(); x.moveTo(122, 70); x.lineTo(360, 20); x.lineTo(360, 110); x.fill();

  const src = x.getImageData(0, 0, w, h);
  const make = (fn: (d: Uint8ClampedArray) => void) => {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const id = new ImageData(new Uint8ClampedArray(src.data), w, h); fn(id.data);
    cv.getContext("2d")!.putImageData(id, 0, 0); return cv;
  };
  const gray = (d: Uint8ClampedArray) => { for (let k = 0; k < d.length; k += 4) { const g = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; d[k] = d[k + 1] = d[k + 2] = g; } };
  const dither = (d: Uint8ClampedArray, gain = 1, lift = 0) => {
    gray(d);
    const L = new Float32Array(w * h);
    for (let k = 0; k < w * h; k++) L[k] = Math.min(255, d[k * 4] * gain + lift);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const k = yy * w + xx, o = L[k], n = o < 128 ? 0 : 255, e = o - n; L[k] = n;
      if (xx + 1 < w) L[k + 1] += (e * 7) / 16;
      if (yy + 1 < h) { if (xx > 0) L[k + w - 1] += (e * 3) / 16; L[k + w] += (e * 5) / 16; if (xx + 1 < w) L[k + w + 1] += e / 16; }
    }
    for (let k = 0; k < w * h; k++) d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = L[k];
  };
  return [
    base,
    make((d) => { for (let k = 0; k < d.length; k += 4) { d[k] = 255 - d[k]; d[k + 1] = 255 - d[k + 1]; d[k + 2] = 255 - d[k + 2]; } }),
    make(gray),
    make((d) => dither(d)),
    make((d) => dither(d, 1.25, 30)),
  ];
}

/* ---------- UI frame ---------- */
type Row = { icon: string; name: string; sel?: boolean };
type Frame = {
  rows: Row[]; pen: number; params: [string, string][]; props: [string, string][];
  pressed: "light" | "mark" | "param" | null; tool: number; progress: number; status: string;
  ws: string; grid: boolean; panelHl?: "right" | null; bitmapBtn?: number;
};
const MENUS = ["File", "Edit", "Tools", "Arrange", "Laser", "View", "Help"];
const TOOLS = ["New", "Open", "Import", "Save", "|", "Undo", "Redo", "|", "Group", "Ungroup", "|", "Zoom +", "Zoom −", "Fit", "|", "Frame", "Mark", "Stop"];
const DRAW_TOOLS = ["pt", "ln", "cv", "rc", "ci", "el", "pg", "T", "bar", "qr", "img", "vec", "time", "in", "out"];
const menuX = (k: number) => 30 + k * 132;

function drawTool(c: Ctx, kind: string, x: number, y: number, col: string) {
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3;
  const m = x + 30, n = y + 28;
  c.beginPath();
  switch (kind) {
    case "pt": c.arc(m, n, 5, 0, Math.PI * 2); c.fill(); return;
    case "ln": c.moveTo(m - 14, n + 12); c.lineTo(m + 14, n - 12); break;
    case "cv": c.moveTo(m - 15, n + 10); c.bezierCurveTo(m - 5, n - 25, m + 5, n + 25, m + 15, n - 10); break;
    case "rc": c.rect(m - 14, n - 10, 28, 20); break;
    case "ci": c.arc(m, n, 13, 0, Math.PI * 2); break;
    case "el": c.ellipse(m, n, 16, 9, 0, 0, Math.PI * 2); break;
    case "pg": for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI * 2; if (k) c.lineTo(m + Math.cos(a) * 14, n + Math.sin(a) * 14); else c.moveTo(m + 14, n); } break;
    case "T": tx(c, "T", m, n + 2, 32, col, 700, "center"); return;
    case "bar": for (let k = 0; k < 7; k++) c.fillRect(m - 14 + k * 4.5, n - 12, k % 2 ? 2 : 3, 24); return;
    case "qr": c.rect(m - 13, n - 13, 10, 10); c.rect(m + 3, n - 13, 10, 10); c.rect(m - 13, n + 3, 10, 10); c.fillRect(m + 5, n + 5, 6, 6); break;
    case "img": c.rect(m - 15, n - 11, 30, 22); c.moveTo(m - 12, n + 8); c.lineTo(m - 3, n - 2); c.lineTo(m + 4, n + 5); c.lineTo(m + 12, n - 5); break;
    case "vec": c.moveTo(m - 12, n + 10); c.lineTo(m, n - 12); c.lineTo(m + 12, n + 10); c.fillRect(m - 3, n - 15, 6, 6); break;
    case "time": c.arc(m, n, 13, 0, Math.PI * 2); c.moveTo(m, n); c.lineTo(m, n - 8); c.moveTo(m, n); c.lineTo(m + 6, n + 3); break;
    case "in": c.moveTo(m - 14, n); c.lineTo(m + 8, n); c.moveTo(m + 2, n - 7); c.lineTo(m + 9, n); c.lineTo(m + 2, n + 7); c.moveTo(m + 13, n - 12); c.lineTo(m + 13, n + 12); break;
    case "out": c.moveTo(m - 13, n - 12); c.lineTo(m - 13, n + 12); c.moveTo(m - 8, n); c.lineTo(m + 14, n); c.moveTo(m + 7, n - 7); c.lineTo(m + 14, n); c.lineTo(m + 7, n + 7); break;
  }
  c.stroke();
}

function drawChrome(c: Ctx, fr: Frame) {
  c.fillStyle = C.bg; c.fillRect(0, 0, CW, CH);
  // title + menu + toolbar
  c.fillStyle = C.title; c.fillRect(0, 0, CW, 44);
  ["#ff5f57", "#febc2e", "#28c840"].forEach((col, k) => { c.beginPath(); c.arc(28 + k * 30, 22, 9, 0, Math.PI * 2); c.fillStyle = col; c.fill(); });
  tx(c, "MotherCAD — nameplate.mcad", CW / 2, 23, 24, C.dim, 600, "center");
  c.fillStyle = C.panel; c.fillRect(0, 44, CW, 40);
  MENUS.forEach((m, k) => tx(c, m, menuX(k), 64, 26, C.text, 600));
  c.fillStyle = C.panel2; c.fillRect(0, 84, CW, 60);
  let x = 20;
  TOOLS.forEach((t) => {
    if (t === "|") { c.fillStyle = C.line; c.fillRect(x + 4, 96, 2, 36); x += 18; return; }
    c.font = "600 22px Arial";
    const w = c.measureText(t).width + 28;
    rr(c, x, 94, w, 40, 8, "#2a2a37");
    tx(c, t, x + 14, 115, 22, C.text, 600);
    x += w + 8;
  });
  // left draw strip
  c.fillStyle = C.panel; c.fillRect(0, 144, 60, CH - 144 - 80);
  DRAW_TOOLS.forEach((k, j) => {
    const y = 154 + j * 64;
    if (j === fr.tool) rr(c, 4, y, 52, 56, 10, C.acc);
    drawTool(c, k, 0, y, j === fr.tool ? "#ffffff" : C.dim);
  });
  // left panel: object list + properties
  c.fillStyle = C.panel; c.fillRect(62, 144, 376, CH - 144 - 80);
  tx(c, "Objects", 82, 176, 26, "#ffffff", 700);
  fr.rows.slice(0, 11).forEach((r, j) => {
    const y = 200 + j * 50;
    if (r.sel) rr(c, 72, y, 356, 44, 6, "rgba(82,145,255,.35)");
    tx(c, r.icon, 92, y + 22, 22, "#9bbfff", 700);
    tx(c, r.name, 130, y + 22, 24, C.text, 600);
  });
  const py = 760;
  c.fillStyle = C.line; c.fillRect(72, py - 20, 356, 2);
  tx(c, "Properties", 82, py + 14, 26, "#ffffff", 700);
  fr.props.forEach(([k, v], j) => {
    const yy = py + 60 + Math.floor(j / 2) * 64, xx = 82 + (j % 2) * 176;
    tx(c, k, xx, yy, 22, C.dim, 600);
    rr(c, xx + 34, yy - 22, 124, 44, 6, C.ws, C.line);
    tx(c, v, xx + 46, yy, 22, C.text, 600);
  });
  if (fr.bitmapBtn !== undefined) {
    ["Invert", "Grayscale", "Dither", "Adjust"].forEach((t, j) => {
      const xx = 82 + (j % 2) * 176, yy = py + 220 + Math.floor(j / 2) * 64;
      rr(c, xx, yy - 26, 160, 52, 8, j === fr.bitmapBtn ? C.acc : "#2a2a37", j === fr.bitmapBtn ? "#b6d1ff" : null);
      tx(c, t, xx + 80, yy, 24, "#ffffff", 700, "center");
    });
  }
  // right panel: Layers (each colour is a layer with its own laser settings)
  c.fillStyle = C.panel; c.fillRect(1650, 144, 398, CH - 144 - 80);
  tx(c, "Layers", 1672, 176, 26, "#ffffff", 700);
  PENS.forEach((col, j) => {
    const y = 204 + j * 50;
    if (j === fr.pen) rr(c, 1662, y, 374, 44, 6, "rgba(82,145,255,.35)");
    rr(c, 1676, y + 9, 26, 26, 4, col, "#666", 1.5);
    tx(c, LAYER_NAMES[j], 1716, y + 22, 24, C.text, 600);
    tx(c, j < 4 ? "✓" : "guide", 2016, y + 22, 22, C.dim, 600, "right");
  });
  c.fillStyle = C.line; c.fillRect(1662, 524, 374, 2);
  fr.params.forEach(([k, v], j) => {
    const y = 566 + j * 70;
    tx(c, k, 1672, y, 24, C.dim, 600);
    rr(c, 1880, y - 24, 150, 48, 6, C.ws, C.line);
    tx(c, v, 2016, y, 24, "#ffffff", 700, "right");
  });
  if (fr.panelHl === "right") hl(c, 1654, 148, 390, CH - 236, "Layers");
  // bottom controls
  c.fillStyle = C.panel2; c.fillRect(0, CH - 80, CW, 80);
  [["light", "Frame  F11"], ["mark", "Mark  F12"], ["param", "Stop  F10"]].forEach(([id, t], j) => {
    const x0 = 24 + j * 230;
    const on = fr.pressed === id;
    rr(c, x0, CH - 66, 212, 52, 10, on ? (id === "light" ? "#ff3b3b" : C.acc) : "#2f2f3d", on ? "#ffffff" : null);
    tx(c, t, x0 + 106, CH - 40, 26, "#ffffff", 700, "center");
  });
  rr(c, 760, CH - 52, 520, 24, 12, C.ws, C.line);
  if (fr.progress > 0) rr(c, 760, CH - 52, 520 * fr.progress, 24, 12, C.acc);
  tx(c, fr.status, 1310, CH - 40, 24, C.dim, 600);
}

function drawWorkspace(c: Ctx, fr: Frame, zoom = 1) {
  c.fillStyle = fr.ws; c.fillRect(WS.x, WS.y, WS.w, WS.h);
  // rulers
  c.fillStyle = "#17171f"; c.fillRect(WS.x, WS.y, WS.w, 30); c.fillRect(WS.x, WS.y, 30, WS.h);
  c.strokeStyle = C.dim; c.lineWidth = 1.5;
  for (let k = -60; k <= 60; k += 5) {
    const px = F.cx + k * (F.half / 55) * zoom, py = F.cy + k * (F.half / 55) * zoom;
    const big = k % 10 === 0;
    if (px > WS.x + 30 && px < WS.x + WS.w) { c.beginPath(); c.moveTo(px, WS.y + 30); c.lineTo(px, WS.y + (big ? 10 : 20)); c.stroke(); if (big) tx(c, `${k}`, px + 4, WS.y + 12, 16, C.dim, 600); }
    if (py > WS.y + 30 && py < WS.y + WS.h) { c.beginPath(); c.moveTo(WS.x + 30, py); c.lineTo(WS.x + (big ? 10 : 20), py); c.stroke(); }
  }
  c.save();
  c.beginPath(); c.rect(WS.x + 30, WS.y + 30, WS.w - 30, WS.h - 30); c.clip();
  if (fr.grid) {
    c.strokeStyle = "rgba(255,255,255,.05)"; c.lineWidth = 1;
    const step = (F.half / 5.5) * zoom;
    for (let gx = F.cx % step; gx < CW; gx += step) { c.beginPath(); c.moveTo(gx, WS.y); c.lineTo(gx, WS.y + WS.h); c.stroke(); }
    for (let gy = F.cy % step; gy < CH; gy += step) { c.beginPath(); c.moveTo(WS.x, gy); c.lineTo(WS.x + WS.w, gy); c.stroke(); }
  }
  // marking field + guides
  c.setLineDash([14, 10]); c.strokeStyle = "rgba(123,170,255,.7)"; c.lineWidth = 2.5;
  c.strokeRect(F.cx - F.half * zoom, F.cy - F.half * zoom, F.half * 2 * zoom, F.half * 2 * zoom);
  c.setLineDash([]);
  c.strokeStyle = "rgba(61,255,138,.35)"; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(F.cx, WS.y + 30); c.lineTo(F.cx, WS.y + WS.h); c.moveTo(WS.x + 30, F.cy); c.lineTo(WS.x + WS.w, F.cy); c.stroke();
  c.restore();
}
function inWorkspace(c: Ctx, fn: () => void) {
  c.save();
  c.beginPath(); c.rect(WS.x + 30, WS.y + 30, WS.w - 30, WS.h - 30); c.clip();
  fn();
  c.restore();
}
function bbox(c: Ctx, x: number, y: number, w: number, h: number) {
  c.setLineDash([10, 8]); c.strokeStyle = "#7baaff"; c.lineWidth = 3;
  c.strokeRect(x, y, w, h); c.setLineDash([]);
  [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([a, b]) => { c.fillStyle = "#ffffff"; c.fillRect(a - 7, b - 7, 14, 14); });
}
function logo(c: Ctx, ox: number, oy: number, col = C.text, lw = 5) {
  starPath(c, F.cx - 150 + ox, F.cy - 70 + oy, 130);
  c.strokeStyle = col; c.lineWidth = lw; c.stroke();
  tx(c, "MOTHERCAD", F.cx + 90 + ox, F.cy - 70 + oy, 96, col, 800, "center");
  c.beginPath(); c.moveTo(F.cx - 290 + ox, F.cy + 110 + oy); c.lineTo(F.cx + 290 + ox, F.cy + 110 + oy); c.stroke();
  tx(c, "SN 26-11-0417", F.cx + ox, F.cy + 180 + oy, 54, col, 700, "center");
}

const DEF_PARAMS: [string, string][] = [["Passes", "1"], ["Speed mm/s", "1200"], ["Power %", "80"], ["Freq kHz", "30"], ["Pulse ns", "200"]];
const LAYER_NAMES = ["00  Text", "01  Logo fill", "02  Outline", "03  Serial", "T1  Jig", "T2  Guides"];
const DEF_PROPS: [string, string][] = [["X", "0.00"], ["Y", "0.00"], ["W", "80.0"], ["H", "52.0"]];
const DEF_ROWS: Row[] = [{ icon: "T", name: "Text  MOTHERCAD" }, { icon: "✦", name: "Curve  Star" }, { icon: "T", name: "Text  Serial" }, { icon: "—", name: "Line" }];

/** draws step k at phase p; returns 3D machine state */
/** markOverride: the job's real progress in step 6, so the screen shows exactly what the laser has marked */
function drawUI(c: Ctx, k: number, p: number, photos: HTMLCanvasElement[], markOverride?: number) {
  const fr: Frame = { rows: DEF_ROWS, pen: 0, params: DEF_PARAMS, props: DEF_PROPS, pressed: null, tool: -1, progress: 0, status: "Ready · X 0.00  Y 0.00 mm", ws: C.ws, grid: true };
  let light = 0, mark = 0;
  let cur: V2 = [F.cx, F.cy], down = false;
  const after: (() => void)[] = [];

  switch (k) {
    case 0: {
      const areas: [number, number, number, number, string][] = [
        [4, 48, CW - 8, 92, "Menus & toolbar"],
        [WS.x + 4, WS.y + 4, WS.w - 8, WS.h - 8, "Canvas & marking field"],
        [64, 148, 372, CH - 236, "Objects + Properties"],
        [1654, 148, 390, CH - 236, "Layers · laser settings"],
        [4, CH - 76, 700, 68, "Frame · Mark · Stop"],
      ];
      const ai = Math.min(4, Math.floor(p * 5));
      drawChrome(c, fr); drawWorkspace(c, fr); inWorkspace(c, () => logo(c, 0, 0));
      const [x, y, w, h, l] = areas[ai];
      hl(c, x, y, w, h, l);
      cur = [x + w / 2, y + h / 2];
      break;
    }
    case 1: {
      const opened = p > 0.3, vec = p > 0.62, bmp = p > 0.86;
      fr.rows = opened ? [...DEF_ROWS, ...(vec ? [{ icon: "V", name: "bracket.dxf" }] : []), ...(bmp ? [{ icon: "▣", name: "photo.jpg", sel: true }] : [])] : [];
      drawChrome(c, fr); drawWorkspace(c, fr);
      inWorkspace(c, () => {
        if (opened) logo(c, 0, -60, C.text, 4);
        if (vec) { c.save(); c.translate(F.cx - 250, F.cy + 230); c.strokeStyle = "#9bbfff"; c.lineWidth = 4; c.beginPath(); c.rect(-110, -60, 220, 120); c.moveTo(-60, 0); c.arc(-60, 0, 32, 0, Math.PI * 2); c.moveTo(92, 0); c.arc(60, 0, 32, 0, Math.PI * 2); c.stroke(); c.restore(); }
        if (bmp) c.drawImage(photos[0], F.cx + 70, F.cy + 140, 280, 202);
      });
      if (p < 0.3) {
        cur = cursorPath(p, [[0, F.cx, F.cy], [0.06, menuX(0) + 20, 64], [0.14, menuX(0) + 60, 160], [0.2, 300, 420]]);
        if (p > 0.06 && p < 0.2) dropdown(c, menuX(0) - 10, 84, [["New", "Ctrl+N"], ["Open…", "Ctrl+O"], ["Import…", "Ctrl+I"], ["Save", "Ctrl+S"]], 1);
        if (p >= 0.2) { dialog(c, 560, 260, 960, 560, "Open job"); ["nameplate.mcad", "demo-bracket.mcad", "serial-ring.mcad"].forEach((n, j) => { rr(c, 600, 360 + j * 80, 880, 64, 8, j === 0 ? C.acc : "#2a2a37"); tx(c, n, 630, 392 + j * 80, 30, "#ffffff", 600); }); chips(c, 600, 640, [".mcad  MotherCAD job · open JSON"], 1); }
        down = p > 0.12 && p < 0.16;
      } else if (p < 0.62) {
        cur = cursorPath(p, [[0.3, 300, 420], [0.38, menuX(0) + 20, 64], [0.46, menuX(0) + 60, 210]]);
        if (p > 0.38 && p < 0.47) dropdown(c, menuX(0) - 10, 84, [["New", "Ctrl+N"], ["Open…", "Ctrl+O"], ["Import…", "Ctrl+I"], ["Save", "Ctrl+S"]], 2);
        if (p >= 0.47) { dialog(c, 560, 280, 960, 420, "Import  Ctrl+I"); tx(c, "Logos, outlines and CAD drawings", 600, 380, 28, C.dim); chips(c, 600, 430, ["SVG", "DXF", "PLT", "AI"], Math.ceil(seg(p, 0.47, 0.58) * 4)); }
      } else {
        cur = cursorPath(p, [[0.62, F.cx - 250, F.cy + 230], [0.68, menuX(0) + 20, 64], [0.74, menuX(0) + 60, 210]]);
        if (p > 0.68 && p < 0.75) dropdown(c, menuX(0) - 10, 84, [["New", "Ctrl+N"], ["Open…", "Ctrl+O"], ["Import…", "Ctrl+I"], ["Save", "Ctrl+S"]], 2);
        if (p >= 0.75 && p < 0.86) { dialog(c, 560, 280, 960, 420, "Import  Ctrl+I"); tx(c, "Photographs and logos as images", 600, 380, 28, C.dim); chips(c, 600, 430, ["PNG", "JPG", "BMP"], Math.ceil(seg(p, 0.75, 0.84) * 3)); }
        if (bmp) toast(c, "photo.jpg imported · ready to process", seg(p, 0.86, 0.9));
      }
      break;
    }
    case 2: {
      const ungroup = p > 0.15, del = seg(p, 0.3, 0.42), regroup = p > 0.45, mv = smooth(seg(p, 0.6, 0.74)), comb = p > 0.75, zoom = 1 + 0.38 * smooth(seg(p, 0.88, 1));
      fr.rows = !ungroup ? [{ icon: "⧉", name: "Group (2 items)", sel: true }, { icon: "T", name: "Text  MOTHERCAD" }]
        : !regroup ? [{ icon: "✦", name: "Curve  Star" }, ...(del < 1 ? [{ icon: "✦", name: "Curve  Star", sel: p > 0.3 }] : []), { icon: "T", name: "Text  MOTHERCAD" }]
        : [{ icon: comb ? "∿" : "⧉", name: comb ? "Union (1 shape)" : "Group (2 items)", sel: true }];
      drawChrome(c, fr); drawWorkspace(c, fr, zoom);
      const ox = 150 * mv, oy = 0;
      inWorkspace(c, () => {
        c.save(); c.translate(F.cx, F.cy); c.scale(zoom, zoom); c.translate(-F.cx, -F.cy);
        const col = comb ? "#b6d1ff" : C.text;
        starPath(c, F.cx - 200 + ox, F.cy - 60 + oy, 120); c.strokeStyle = col; c.lineWidth = 5; c.stroke();
        if (del < 1) { c.globalAlpha = 1 - del; starPath(c, F.cx + 140, F.cy - 60, 120); c.strokeStyle = C.text; c.stroke(); c.globalAlpha = 1; }
        tx(c, "MOTHERCAD", F.cx - 30 + ox, F.cy + 170 + oy, 96, col, 800, "center");
        if (!ungroup) bbox(c, F.cx - 330, F.cy - 190, 600, 260);
        else if (!regroup) { bbox(c, F.cx - 325, F.cy - 185, 250, 250); if (p > 0.3 && del < 1) bbox(c, F.cx + 15, F.cy - 185, 250, 250); }
        else bbox(c, F.cx - 330 + ox, F.cy - 190, 600, 430);
        c.restore();
      });
      const t = p < 0.15 ? "Grouped — one click selects both" : p < 0.3 ? "Ctrl+Shift+G  ·  Ungroup" : p < 0.45 ? "Delete  ·  remove one copy" : p < 0.6 ? "Ctrl+G  ·  Group" : p < 0.75 ? "Arrange  ·  align to centre" : p < 0.88 ? "Arrange → Shapes  ·  Union" : "Zoom to selection";
      toast(c, t);
      cur = cursorPath(p, [[0, F.cx - 100, F.cy - 40], [0.3, F.cx - 200, F.cy - 60], [0.34, F.cx + 140, F.cy - 60], [0.46, F.cx - 200, F.cy], [0.6, F.cx - 200, F.cy], [0.74, F.cx - 50, F.cy], [1, F.cx, F.cy]]);
      down = (p > 0.02 && p < 0.06) || (p > 0.33 && p < 0.36) || (p > 0.6 && p < 0.74);
      break;
    }
    case 3: {
      if (p < 0.5) {
        const v = Math.min(4, Math.floor(p / 0.1));
        fr.rows = [{ icon: "▣", name: "photo.jpg", sel: true }];
        fr.props = [["X", "0.00"], ["Y", "0.00"], ["W", "96.0"], ["H", "69.3"]];
        fr.bitmapBtn = v - 1;
        drawChrome(c, fr); drawWorkspace(c, fr);
        inWorkspace(c, () => { c.imageSmoothingEnabled = v < 3; c.drawImage(photos[v], F.cx - 360, F.cy - 260, 720, 520); c.imageSmoothingEnabled = true; bbox(c, F.cx - 360, F.cy - 260, 720, 520); });
        toast(c, ["Original photo", "Invert · swap light and dark", "Grayscale · how the laser sees it", "Dither · shades as dot density", "Adjust image · brightness, contrast, gamma"][v]);
        cur = v === 0 ? [F.cx, F.cy] : [82 + ((v - 1) % 2) * 176 + 80, 980 + Math.floor((v - 1) / 2) * 64];
        down = v > 0 && (p / 0.1) % 1 < 0.3;
      } else {
        const q = seg(p, 0.52, 0.95);
        const spacing = lerp(24, 10, smooth(seg(p, 0.7, 0.95)));
        fr.rows = [{ icon: "T", name: "Text  O", sel: true }, ...(q > 0 ? [{ icon: "▦", name: "Hatch  45°" }] : [])];
        drawChrome(c, fr); drawWorkspace(c, fr);
        inWorkspace(c, () => {
          const cx = F.cx - 120, cy = F.cy;
          c.save();
          c.beginPath(); c.ellipse(cx, cy, 250, 300, 0, 0, Math.PI * 2); c.ellipse(cx, cy, 140, 190, 0, 0, Math.PI * 2, true); c.clip("evenodd");
          c.translate(cx, cy); c.rotate(Math.PI / 4);
          c.strokeStyle = "#b6d1ff"; c.lineWidth = 3;
          const n = Math.floor((800 / spacing) * q);
          for (let j = 0; j < n; j++) { const y = -400 + j * spacing; c.beginPath(); c.moveTo(-400, y); c.lineTo(400, y); c.stroke(); }
          c.restore();
          c.strokeStyle = C.text; c.lineWidth = 5;
          c.beginPath(); c.ellipse(cx, cy, 250, 300, 0, 0, Math.PI * 2); c.stroke();
          c.beginPath(); c.ellipse(cx, cy, 140, 190, 0, 0, Math.PI * 2); c.stroke();
        });
        dialog(c, F.cx + 190, F.cy - 230, 380, 430, "Layer · hatch fill");
        [["Spacing", `${(spacing / 200).toFixed(3)} mm`], ["Angle", "45°"], ["Pattern", "Zigzag"], ["Border", "1 loop"]].forEach(([kk, vv], j) => {
          tx(c, kk, F.cx + 218, F.cy - 130 + j * 76, 26, C.dim); rr(c, F.cx + 360, F.cy - 156 + j * 76, 186, 52, 6, C.ws, C.line); tx(c, vv, F.cx + 376, F.cy - 130 + j * 76, 24, "#ffffff", 700);
        });
        toast(c, q < 1 ? "Hatch fills between the inner and outer edges" : "Closer spacing → denser fill");
        cur = [F.cx + 450, F.cy - 104]; down = p > 0.7 && p < 0.74;
      }
      break;
    }
    case 4: {
      const shapes = ["rc", "ci", "el", "pg", "cv", "T", "qr"];
      const toolIdx = [3, 4, 5, 6, 2, 7, 9];
      const names = ["Rectangle", "Circle", "Ellipse", "Polygon", "Curve", "Text  ABC", "QR code"];
      const icons = ["▭", "○", "⬭", "⬡", "∿", "T", "▦"];
      const dq = seg(p, 0, 0.55) * 7;
      const shown = Math.min(7, Math.floor(dq) + 1);
      const drag = smooth(seg(p, 0.58, 0.74));
      const order = drag > 0.5 ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
      const extra = [["◷", "Delay  500 ms"], ["⇥", "Wait for input  IN1"], ["⇤", "Pulse output  OUT1"]].slice(0, Math.floor(seg(p, 0.78, 0.98) * 3.99));
      fr.rows = [...order.filter((j) => j < shown).map((j) => ({ icon: icons[j], name: names[j], sel: j === 6 && p > 0.56 && p < 0.76 })), ...extra.map(([i2, n]) => ({ icon: i2, name: n }))];
      fr.tool = p < 0.55 ? toolIdx[Math.min(6, Math.floor(dq))] : p > 0.78 ? 12 + Math.min(2, Math.floor(seg(p, 0.78, 0.98) * 3)) : -1;
      drawChrome(c, fr);
      if (p > 0.56 && p < 0.76) { const y0 = 200 + 6 * 50, y1 = 200; const y = lerp(y0, y1, drag); rr(c, 72, y, 356, 44, 6, "rgba(17,139,225,.45)", "#ffffff", 2); tx(c, "▦  QR code", 92, y + 22, 24, "#ffffff", 700); }
      drawWorkspace(c, fr);
      const pos: V2[] = [[-250, -230], [0, -230], [250, -230], [-250, 30], [0, 30], [250, 30], [0, 260]];
      inWorkspace(c, () => {
        c.strokeStyle = C.text; c.lineWidth = 5;
        for (let j = 0; j < shown; j++) {
          const [x, y] = pos[j]; const X = F.cx + x, Y = F.cy + y;
          const part = j === shown - 1 && p < 0.55 ? dq - Math.floor(dq) : 1;
          c.save(); c.globalAlpha = 0.3 + 0.7 * part; c.beginPath();
          switch (shapes[j]) {
            case "rc": c.rect(X - 90, Y - 60, 180 * part, 120); break;
            case "ci": c.arc(X, Y, 80, 0, Math.PI * 2 * part); break;
            case "el": c.ellipse(X, Y, 110, 60, 0, 0, Math.PI * 2 * part); break;
            case "pg": for (let q = 0; q <= Math.ceil(6 * part); q++) { const a = (q / 6) * Math.PI * 2; if (q) c.lineTo(X + Math.cos(a) * 80, Y + Math.sin(a) * 80); else c.moveTo(X + 80, Y); } break;
            case "cv": c.moveTo(X - 100, Y + 40); c.bezierCurveTo(X - 40, Y - 120, X + 40, Y + 120, X + 100 * part, Y - 40); break;
            case "T": tx(c, "ABC", X, Y, 100, C.text, 800, "center"); break;
            case "qr": for (let a = 0; a < 9; a++) for (let b2 = 0; b2 < 9; b2++) if (((a * 7 + b2 * 13) % 3 !== 0 || a < 3 && b2 < 3) && a * 9 + b2 < 81 * part) { c.fillStyle = C.text; c.fillRect(X - 90 + b2 * 20, Y - 90 + a * 20, 18, 18); } break;
          }
          c.stroke(); c.restore();
          if (p > 0.6) { const ord = order.indexOf(j) + 1; c.beginPath(); c.arc(X + 110, Y - 70, 26, 0, Math.PI * 2); c.fillStyle = ord === 1 ? C.acc2 : C.acc; c.fill(); tx(c, `${ord}`, X + 110, Y - 69, 28, "#ffffff", 800, "center"); }
        }
      });
      toast(c, p < 0.55 ? `Draw · ${names[Math.min(6, Math.floor(dq))]}` : p < 0.76 ? "Drag in Objects — top marks first" : "Laser → Input / output signals");
      cur = p < 0.55 ? [30, 182 + toolIdx[Math.min(6, Math.floor(dq))] * 64] : p < 0.76 ? [300, lerp(200 + 6 * 50 + 22, 222, drag)] : [30, 182 + (fr.tool > 0 ? fr.tool : 12) * 64];
      down = p < 0.55 ? (dq % 1) < 0.15 : p < 0.76;
      break;
    }
    case 5: {
      const ti = Math.min(3, Math.floor(p * 4));
      const lp = (p * 4) % 1;
            if (ti === 0) fr.grid = lp < 0.35 || lp > 0.6;
      drawChrome(c, fr); drawWorkspace(c, fr); inWorkspace(c, () => logo(c, 0, 0));
      const dx = 520, dy = 250, dw = 1040, dh = 700;
      dialog(c, dx, dy, dw, dh, "Settings  (Edit → Settings…)");
      ["Editing", "Text", "Marking field", "Autosave"].forEach((t, j) => { rr(c, dx + 20, dy + 90 + j * 70, 240, 58, 8, j === ti ? C.acc : "#2a2a37"); tx(c, t, dx + 44, dy + 119 + j * 70, 28, "#ffffff", 600); });
      const fld = (label: string, v: string, j: number, active = false) => { const y = dy + 130 + j * 92; tx(c, label, dx + 300, y, 28, C.dim); rr(c, dx + 640, y - 30, 340, 60, 8, C.ws, active ? "#7baaff" : C.line, active ? 3 : 2); tx(c, v, dx + 664, y, 28, "#ffffff", 700); };
      const type = (s: string) => s.slice(0, Math.max(1, Math.ceil(s.length * smooth(seg(lp, 0.1, 0.6)))));
      if (ti === 0) { fld("Units", "mm", 0); fld("Snap step", "0.1 mm", 1); fld("Show grid", fr.grid ? "✓ On" : "Off", 2, true); fld("Grid", type("10 mm · 1 mm"), 3, true); fld("Mouse wheel", "Zoom", 4); }
      if (ti === 1) { fld("Default font", "Arial", 0); fld("Text height", type("5.0 mm"), 1, true); fld("Letter spacing", "0.0 mm", 2); }
      if (ti === 2) { fld("Field width", type("110.0 mm"), 0, true); fld("Field height", type("110.0 mm"), 1, true); fld("Origin", "Centre · y up", 2); }
      if (ti === 3) { fld("Autosave", "✓ Separate copy", 0); fld("Interval", type("5 min"), 1, true); fld("Recover", "File → Open autosaved copy…", 2); }
      toast(c, ["Units, snap and grid", "Default font and text height", "Field size, origin at the centre", "Autosave interval"][ti]);
      cur = [dx + 150, dy + 119 + ti * 70]; down = lp < 0.12;
      break;
    }
    case 6: {
      const setP = seg(p, 0.05, 0.38);
      fr.panelHl = p < 0.4 ? "right" : null;
      fr.params = [["Passes", setP > 0.25 ? "2" : "1"], ["Speed mm/s", `${Math.round(1200 * smooth(seg(setP, 0.3, 0.55)))}`], ["Power %", `${Math.round(80 * smooth(seg(setP, 0.5, 0.75)))}`], ["Freq kHz", `${Math.round(30 * smooth(seg(setP, 0.7, 0.95)))}`], ["Pulse ns", "200"]];
      light = p > 0.4 && p < 0.58 ? 1 : 0;
      mark = markOverride ?? seg(p, 0.58, 0.86);
      fr.pressed = light ? "light" : mark > 0 && mark < 1 ? "mark" : null;
      fr.progress = mark;
      fr.status = light ? "Frame · red light traces the outline" : mark > 0 && mark < 1 ? `Marking · pass ${mark < 0.5 ? 1 : 2} of 2 · ${(mark * 6.4).toFixed(1)} s` : mark >= 1 ? "Mark complete · 6.4 s" : "Layer 00 · ready";
      fr.rows = DEF_ROWS.map((r) => ({ ...r, sel: true }));
      drawChrome(c, fr); drawWorkspace(c, fr);
      inWorkspace(c, () => {
        logo(c, 0, 0, "rgba(220,220,232,.45)", 4);
        if (mark > 0) { c.save(); c.beginPath(); c.rect(F.cx - 300, F.cy - 220, 600 * mark, 460); c.clip(); logo(c, 0, 0, "#ffffff", 6); c.restore(); }
        if (light) { c.setLineDash([16, 10]); c.lineDashOffset = -p * 2000; c.strokeStyle = "#ff3b3b"; c.lineWidth = 5; c.strokeRect(F.cx - 300, F.cy - 220, 600, 460); c.setLineDash([]); }
      });
      if (p < 0.4) toast(c, setP < 0.25 ? "Layer 00 · 2 passes" : "Speed · Power · Frequency");
      else if (light) toast(c, "F11 · Frame — red light shows where it will mark");
      else if (p < 0.86 || mark < 1) toast(c, "F12 · Mark — laser on");
      if (p >= 0.86 && mark >= 1) {
        const ti = Math.min(4, Math.floor(seg(p, 0.86, 1) * 5));
        after.push(() => {
          dialog(c, 520, 230, 1040, 640, "Laser device…");
          ["Connection", "Laser", "Field", "Rotary", "Device info"].forEach((t, j) => { c.font = "600 26px Arial"; rr(c, 548 + j * 200, 320, 190, 56, 8, j === ti ? C.acc : "#2a2a37"); tx(c, t, 643 + j * 200, 348, 24, "#ffffff", 600, "center"); });
          const rows = [[["Controller", "JCZ / EZCAD2 LMC"], ["Port", "USB 9588:9899"], ["Also", "Ruida · Epilog · GRBL"]], [["Source", "Fiber"], ["Power", "20 W"], ["Red light", "✓ Frame"]], [["Field", "110 × 110 mm"], ["Lens correction", "✓ Calibrated"], ["Origin", "Centre"]], [["Rotary", "Chuck"], ["Part diameter", "25.0 mm"], ["Band height", "40.0 mm"]], [["Board", "LMC · USB"], ["Firmware", "read by lmc-info"], ["Machines", "Import / export"]]][ti];
          rows.forEach(([kk, vv], j) => { tx(c, kk, 580, 450 + j * 100, 30, C.dim); rr(c, 960, 418 + j * 100, 520, 64, 8, C.ws, C.line); tx(c, vv, 990, 450 + j * 100, 30, "#ffffff", 700); });
          toast(c, "Laser → Laser device… · machine setup");
        });
      }
      cur = p < 0.4 ? [1950, 566 + Math.min(3, Math.floor(setP * 4)) * 70] : light ? [130, CH - 40] : p < 0.86 ? [360, CH - 40] : [590, CH - 40];
      down = (p > 0.4 && p < 0.43) || (p > 0.58 && p < 0.61) || (p > 0.86 && p < 0.89);
      break;
    }
  }
  after.forEach((fn) => fn());
  cursor(c, cur[0], cur[1], down);
  return { light, mark };
}

/* ---------- scene ---------- */
export function InterfaceScene({ s, i }: { s: StoryState; i: number }) {
  const ui = useMemo(() => {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = CW; c.height = CH;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { c, ctx: c.getContext("2d")!, t, photos: makePhotos() };
  }, []);
  const eng = useMemo(() => {
    if (typeof document === "undefined") return null;
    const e = new Engraver(512, { bg: null, mark: "#f2f3f6", glow: "rgba(140,189,255,.95)", aspect: 1.5 });
    const star: V2[] = Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI * 2 - Math.PI / 2; const r = k % 2 ? 0.09 : 0.2; return [0.24 + (Math.cos(a) * r) / 1.5, 0.36 + Math.sin(a) * r]; });
    e.setOps([
      { kind: "path", pts: star, width: 0.012 },
      { kind: "text", text: "MOTHERCAD", x: 0.62, y: 0.36, size: 0.15, align: "center" },
      { kind: "path", pts: [[0.1, 0.62], [0.9, 0.62]], width: 0.01 },
      { kind: "text", text: "SN 26-11-0417", x: 0.5, y: 0.78, size: 0.1, align: "center" },
    ]);
    return e;
  }, []);
  useEffect(() => () => { ui?.t.dispose(); eng?.dispose(); }, [ui, eng]);
  const M = useMemo(() => ({
    screen: ui ? new THREE.MeshBasicMaterial({ map: ui.t, toneMapped: false }) : null,
    bezel: new THREE.MeshPhysicalMaterial({ color: "#0f1013", metalness: 0.5, roughness: 0.35, clearcoat: 0.6 }),
    stand: new THREE.MeshStandardMaterial({ color: "#a9adb4", metalness: 1, roughness: 0.3 }),
    desk: new THREE.MeshPhysicalMaterial({ color: "#16171b", metalness: 0.4, roughness: 0.5, clearcoat: 0.3 }),
    steel: new THREE.MeshStandardMaterial({ color: "#c3c7cd", metalness: 1, roughness: 0.3 }),
    decal: eng ? new THREE.MeshStandardMaterial({ map: eng.texture, transparent: true, alphaTest: 0.2, roughness: 0.8, emissive: "#ffffff", emissiveMap: eng.heat, emissiveIntensity: 2.6, polygonOffset: true, polygonOffsetFactor: -2 }) : null,
  }), [ui, eng]);
  useEffect(() => () => Object.values(M).forEach((m) => m?.dispose()), [M]);

  const sceneRoot = useRef<THREE.Group>(null);
  const decal = useRef<THREE.Mesh>(null);
  const sm = useRef(0.2);
  const last = useRef({ f: -1, k: -1, light: 0, mark: 0 });
  const markPace = useMemo(() => new MarkPace(), []);
  const fire = useMemo(() => new FireMeter(), []);
  const on = useRef(0), red = useRef(0);
  const lens = useRef<THREE.Object3D>(null);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);

  useFrame((st, dtRaw) => {
    if (!ui || !eng || !sceneRoot.current || !decal.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    sm.current = damp(sm.current, s.lib.ui, 10, Math.min(dtRaw, 0.25));
    const f = sm.current;
    const k = Math.max(0, Math.min(N - 1, Math.floor(f)));
    const p = Math.max(0, Math.min(1, f - k));
    const L = last.current;
    if (inView && k !== L.k) { if (L.k >= 0) sound?.whoosh(); L.k = k; }
    // step 6: the job's progress follows scroll
    const job = markPace.update(k === 6 ? (p - 0.58) / 0.28 : 0, dt);
    if (Math.abs(f - L.f) > 0.0005 || L.f < 0 || (k === 6 && Math.abs(job - L.mark) > 0.0004)) {
      L.f = f;
      const r = drawUI(ui.ctx, k, p, ui.photos, k === 6 ? job : undefined);
      L.light = r.light; L.mark = r.mark;
      ui.t.needsUpdate = true;
    }
    const head = eng.draw(k === 6 ? L.mark : 0);
    if (lens.current) a.copy(sceneRoot.current.worldToLocal(lens.current.getWorldPosition(new THREE.Vector3())));
    let target: [number, number] | null = head ?? null;
    if (L.light) { const q = (st.clock.elapsedTime * 0.8) % 1 * 4, sd = Math.floor(q), u = q - sd; const pts: [number, number][] = [[0.08, 0.12], [0.92, 0.12], [0.92, 0.88], [0.08, 0.88], [0.08, 0.12]]; target = [pts[sd][0] + (pts[sd + 1][0] - pts[sd][0]) * u, pts[sd][1] + (pts[sd + 1][1] - pts[sd][1]) * u]; }
    if (target) b.copy(sceneRoot.current.worldToLocal(decal.current.localToWorld(new THREE.Vector3(target[0] - 0.5, 0.5 - target[1], 0.002))));
    on.current = fire.update(k === 6 ? L.mark : 0, dt);
    red.current = damp(red.current, L.light, 12, dt);
    s.laser[i] = inView ? on.current : 0;
  });

  if (!ui || !M.screen || !M.decal) return null;
  return (
    <group ref={sceneRoot}>
      <group position={[0.45, 0.15, 0]} scale={0.84}>
      {/* desk */}
      <mesh material={M.desk} position={[0, -0.1, 0]}><boxGeometry args={[6.4, 0.1, 2.6]} /></mesh>
      {/* monitor turned slightly toward the copy */}
      <group position={[0.35, 1.48, 0.25]} rotation={[0, 0.36, 0]}>
        <RoundedBox args={[4.36, 2.8, 0.1]} radius={0.05} material={M.bezel} position={[0, 0, -0.06]} />
        <mesh material={M.screen}><planeGeometry args={[4.2, 2.625]} /></mesh>
        <mesh material={M.stand} position={[0, -1.6, -0.2]}><boxGeometry args={[0.24, 0.6, 0.06]} /></mesh>
        <mesh material={M.stand} position={[0, -1.53 - 0.38, -0.05]}><boxGeometry args={[1.1, 0.03, 0.6]} /></mesh>
      </group>
      {/* laser machine with a steel tag, marking what the screen sends */}
      <group position={[-2.55, 0, -0.75]} rotation={[0, 0.35, 0]}>
        <mesh material={M.steel} position={[0, -0.03, 0]}><boxGeometry args={[0.9, 0.04, 0.6]} /></mesh>
        <mesh ref={decal} material={M.decal} position={[0, -0.0085, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.88, 0.586, 1]}><planeGeometry args={[1, 1]} /></mesh>
        <LaserMachine position={[0, 1.1, 0]} scale={0.8} reach={1.2} drop={1.5} armAngle={0.9} />
        <object3D ref={lens} position={[0, 1.1 + LENS_Y * 0.8, 0]} /> {/* lens exit */}
      </group>
      </group>
      <pointLight position={[1.2, 2.4, 2.4]} intensity={6} color="#ffffff" distance={9} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Beam get={() => ({ a, b, on: red.current * 0.8 })} color="#ff2020" />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} count={200} />
    </group>
  );
}

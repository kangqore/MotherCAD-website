"use client";
// "Flat work": leather patch, wood sign and anodized business cards on a honeycomb bed.
// Scroll-driven like the other libraries; original artwork.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Beam, circlePath, Engraver, PAL, Sparks, type Op } from "../three/kit";
import LaserMachine from "../three/LaserMachine";
import { damp, FireMeter, itemPresence, itemProgress, local, smooth, type StoryState } from "./store";
import { sound } from "@/lib/sound";

type V2 = [number, number];
const GAP = 3.8;
const TILT = 0.55;

function tex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, repeat = 1) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}
const honeycomb = () => tex(256, 222, (x) => {
  x.fillStyle = "#0b0b0e"; x.fillRect(0, 0, 256, 222);
  x.strokeStyle = "#8d919a"; x.lineWidth = 5;
  const r = 32, h = Math.sqrt(3) * r;
  for (let row = -1; row < 4; row++) for (let col = -1; col < 5; col++) {
    const cx = col * r * 3 + (row % 2 ? r * 1.5 : 0), cy = row * (h / 2) * 2 / 1 * 0.5 + row * h / 2;
    x.beginPath();
    for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI * 2; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; if (k) x.lineTo(px, py); else x.moveTo(px, py); }
    x.stroke();
  }
}, 7);
const leather = () => tex(512, 512, (x) => {
  x.fillStyle = "#b98f62"; x.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 9000; k++) { const v = Math.random(); x.fillStyle = `rgba(${90 + v * 60},${60 + v * 40},${35},${0.08})`; x.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 4, 2 + Math.random() * 4); }
});
const wood = () => tex(512, 512, (x) => {
  x.fillStyle = "#d9b98a"; x.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2 + Math.random() * 6) { x.strokeStyle = `rgba(${150 + Math.random() * 30},${105 + Math.random() * 20},${60},${0.15 + Math.random() * 0.2})`; x.lineWidth = 1 + Math.random() * 3; x.beginPath(); x.moveTo(0, y); for (let px = 0; px <= 512; px += 32) x.lineTo(px, y + Math.sin(px / 70 + y) * 4); x.stroke(); }
});
const brushedDark = () => tex(256, 256, (x) => {
  x.fillStyle = "#1c1d21"; x.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 400; k++) { const v = 30 + Math.random() * 25; x.strokeStyle = `rgba(${v},${v},${v + 4},.5)`; x.beginPath(); const y = Math.random() * 256; x.moveTo(0, y); x.lineTo(256, y); x.stroke(); }
});

const T = (text: string, x: number, y: number, size: number, font?: string, align: "left" | "center" = "center"): Op => ({ kind: "text", text, x, y, size, font, align });
const dashed = (pts: V2[], every = 3): Op[] => { const o: Op[] = []; for (let k = 0; k + 1 < pts.length; k += every) o.push({ kind: "path", pts: [pts[k], pts[Math.min(pts.length - 1, k + 1)]], width: 0.012 }); return o; };
function roundRect(x0: number, y0: number, x1: number, y1: number, r: number, aspect: number, n = 24): V2[] {
  const rx = r / aspect, pts: V2[] = [];
  const corner = (cx: number, cy: number, a0: number) => { for (let k = 0; k <= n; k++) { const a = a0 + (k / n) * (Math.PI / 2); pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * r]); } };
  corner(x1 - rx, y0 + r, -Math.PI / 2); corner(x1 - rx, y1 - r, 0); corner(x0 + rx, y1 - r, Math.PI / 2); corner(x0 + rx, y0 + r, Math.PI);
  pts.push(pts[0]);
  return pts;
}
// compass-rose badge (wood sign)
function compass(): Op[] {
  const o: Op[] = [
    { kind: "path", pts: circlePath(0.5, 0.5, 0.42, 160), width: 0.012 },
    { kind: "path", pts: circlePath(0.5, 0.5, 0.36, 160), width: 0.006 },
  ];
  for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; const r0 = k % 4 ? 0.385 : 0.37; o.push({ kind: "path", pts: [[0.5 + Math.cos(a) * r0 / 1.4, 0.5 + Math.sin(a) * r0], [0.5 + Math.cos(a) * 0.4 / 1.4, 0.5 + Math.sin(a) * 0.4]], width: 0.004 }); }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - Math.PI / 2, L = k % 2 ? 0.17 : 0.3, w = 0.045;
    const tip: V2 = [0.5 + (Math.cos(a) * L) / 1.4, 0.5 + Math.sin(a) * L];
    const l: V2 = [0.5 + (Math.cos(a + Math.PI / 2) * w) / 1.4, 0.5 + Math.sin(a + Math.PI / 2) * w];
    const r: V2 = [0.5 + (Math.cos(a - Math.PI / 2) * w) / 1.4, 0.5 + Math.sin(a - Math.PI / 2) * w];
    o.push({ kind: "path", pts: [l, tip, r], width: 0.008 });
    if (k % 2 === 0) for (let h = 0; h < 6; h++) { const f = h / 6; o.push({ kind: "path", pts: [[l[0] + (tip[0] - l[0]) * f, l[1] + (tip[1] - l[1]) * f], [0.5, 0.5]], width: 0.006 }); }
  }
  o.push(T("N", 0.5, 0.06, 0.07, "700 36px Georgia"), T("WAYPOINT", 0.5, 0.93, 0.06, "700 30px Arial"));
  return o;
}

type Item = { aspect: number; mark: string; ops: Op[] };
const LEATHER_A = 1.45, WOOD_A = 1.4, CARD_A = 1.75;
const ITEMS: Item[] = [
  { aspect: LEATHER_A, mark: "#3d2412", ops: [
    ...dashed(roundRect(0.07, 0.1, 0.93, 0.9, 0.12, LEATHER_A, 30)),
    T("— WORKSHOP GOODS —", 0.5, 0.27, 0.07, "700 34px Arial"),
    T("Made to Last", 0.5, 0.52, 0.17, "italic 700 88px Georgia"),
    T("✦  No. 0417  ✦", 0.5, 0.74, 0.07, "700 34px Arial"),
  ] },
  { aspect: WOOD_A, mark: "#3a2210", ops: compass() },
  { aspect: CARD_A, mark: "#e8e9ec", ops: [
    { kind: "path", pts: roundRect(0.05, 0.08, 0.95, 0.92, 0.08, CARD_A), width: 0.008 },
    { kind: "path", pts: circlePath(0.2, 0.5, 0.2, 80).map(([x, y]) => [0.2 + (x - 0.2) / CARD_A, y] as V2), width: 0.012 },
    ...Array.from({ length: 8 }, (_, k): Op => { const a = (k / 8) * Math.PI * 2; return { kind: "path", pts: [[0.2, 0.5], [0.2 + Math.cos(a) * 0.12 / CARD_A, 0.5 + Math.sin(a) * 0.12]], width: 0.008 }; }),
    T("Asha Rao", 0.4, 0.36, 0.14, "700 72px Arial", "left"),
    T("LASER STUDIO", 0.4, 0.52, 0.07, "700 34px Arial", "left"),
    { kind: "path", pts: [[0.4, 0.6], [0.88, 0.6]], width: 0.006 },
    T("Signs · Gifts · Custom parts", 0.4, 0.7, 0.06, "600 30px Arial", "left"),
  ] },
];
const CARD_POS: [number, number, number][] = [[-0.62, 0, -0.38], [0.62, 0, -0.44], [-0.6, 0, 0.42], [0.62, 0.06, 0.38]];

export function FlatWorkScene({ s, i }: { s: StoryState; i: number }) {
  const engs = useMemo(() => {
    if (typeof document === "undefined") return [];
    return ITEMS.map((it) => { const e = new Engraver(512, { bg: null, mark: it.mark, glow: "rgba(140,189,255,.95)", aspect: it.aspect }); e.setOps(it.ops); return e; });
  }, []);
  const R = useMemo(() => {
    if (!engs.length) return null;
    const tx = { hex: honeycomb(), leather: leather(), wood: wood(), card: brushedDark() };
    const M = {
      bed: new THREE.MeshStandardMaterial({ map: tx.hex, metalness: 0.8, roughness: 0.45 }),
      leather: new THREE.MeshStandardMaterial({ map: tx.leather, roughness: 0.85 }),
      leatherEdge: new THREE.MeshStandardMaterial({ color: "#6b4426", roughness: 0.9 }),
      backing: new THREE.MeshStandardMaterial({ color: "#a17a51", roughness: 0.9 }),
      wood: new THREE.MeshStandardMaterial({ map: tx.wood, roughness: 0.7 }),
      ply: new THREE.MeshStandardMaterial({ color: "#c9a26f", roughness: 0.8 }),
      card: new THREE.MeshStandardMaterial({ map: tx.card, metalness: 0.85, roughness: 0.38 }),
      decals: engs.map((e, k) => new THREE.MeshStandardMaterial({ map: e.texture, transparent: true, alphaTest: 0.15, roughness: 0.8, metalness: k === 2 ? 0.6 : 0, polygonOffset: true, polygonOffsetFactor: -2, emissive: k === 2 ? "#ffffff" : "#000000", emissiveMap: k === 2 ? e.texture : null, emissiveIntensity: k === 2 ? 0.3 : 0 })),
    };
    return { tx, M };
  }, [engs]);
  useEffect(() => () => {
    engs.forEach((e) => e.texture.dispose());
    if (!R) return;
    Object.values(R.tx).forEach((t) => t.dispose());
    Object.values(R.M).flat().forEach((m) => (m as THREE.Material).dispose());
  }, [engs, R]);

  const roots = useRef<(THREE.Group | null)[]>([]);
  const decal = useRef<(THREE.Mesh | null)[]>([]);
  const sceneRoot = useRef<THREE.Group>(null);
  const sm = useRef(0.2);
  const lastK = useRef(-1);
  const timed = useRef(ITEMS.map(() => 0));
  const fire = useMemo(() => new FireMeter(), []);
  const on = useRef(0);
  const a = useMemo(() => new THREE.Vector3(0, 1.18, 0), []);
  const b = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dtRaw) => {
    if (!R || !sceneRoot.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    sm.current = damp(sm.current, s.lib.flat, 10, Math.min(dtRaw, 0.25));
    const f = sm.current;
    const k = Math.max(0, Math.min(ITEMS.length - 1, Math.floor(f)));
    if (inView && k !== lastK.current) { if (lastK.current >= 0) sound?.whoosh(); lastK.current = k; }
    let head: [number, number] | null = null;
    let prog = 0;
    ITEMS.forEach((_, j) => {
      const off = Math.abs(j + 0.5 - f);
      if (off < 0.3) timed.current[j] = Math.min(1, timed.current[j] + dt / 3.2);
      else if (off > 0.95) timed.current[j] = 0;
      const p = Math.max(itemProgress(f, j), smooth(timed.current[j]));
      if (off > 1.3) return;
      const h = engs[j].draw(p);
      if (j === k) { head = h ?? null; prog = p; }
    });
    on.current = fire.update(prog, dt);
    s.laser[i] = inView ? on.current : 0;
    ITEMS.forEach((_, j) => {
      const g = roots.current[j];
      if (!g) return;
      const off = j + 0.5 - f;
      const pres = itemPresence(off);
      if (off > 1.6 || (off < 0 && pres <= 0.002)) { g.visible = false; return; }
      g.visible = true;
      if (off > 0.32) { const o = off - 0.32; g.position.set(-o * GAP, 0, -o * 0.6); g.scale.setScalar(1); }
      else if (off < -0.36) { const o = off + 0.36; g.position.set(0, o * 1.6, 0); g.scale.setScalar(Math.max(0.0001, pres)); }
      else { g.position.set(0, 0, 0); g.scale.setScalar(1); }
    });
    const hd = head as [number, number] | null;
    if (hd && decal.current[k]) b.copy(sceneRoot.current.worldToLocal(decal.current[k]!.localToWorld(new THREE.Vector3(hd[0] - 0.5, 0.5 - hd[1], 0.002))));
  });

  if (!R) return null;
  const { M } = R;
  const setRoot = (j: number) => (g: THREE.Group | null) => { roots.current[j] = g; };
  const top = (j: number, w: number, h: number, y: number, ref = true) => (
    <mesh ref={ref ? (m) => { decal.current[j] = m; } : undefined} material={M.decals[j]} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[w, h, 1]}><planeGeometry args={[1, 1]} /></mesh>
  );
  const bed = (children: React.ReactNode) => (
    <group position={[0, 0.2, 0.1]} rotation={[TILT, 0, 0]}>
      <mesh material={M.bed} position={[0, -0.06, 0]}><boxGeometry args={[3, 0.04, 2.1]} /></mesh>
      {children}
    </group>
  );

  return (
    <group ref={sceneRoot}>
      {/* 1. leather patch on its backing */}
      <group ref={setRoot(0)}>{bed(<>
        <RoundedBox args={[2.2, 0.03, 1.55]} radius={0.012} position={[0, -0.03, 0]} material={M.backing} />
        <RoundedBox args={[1.6, 0.05, 1.1]} radius={0.02} position={[0, 0.01, -0.02]} material={M.leather} />
        <mesh material={M.leatherEdge} position={[0, -0.005, -0.02]}><boxGeometry args={[1.55, 0.02, 1.05]} /></mesh>
        {top(0, 1.54, 1.06, 0.0365)}
      </>)}</group>

      {/* 2. plywood sign */}
      <group ref={setRoot(1)}>{bed(<>
        <mesh material={M.ply} position={[0, -0.01, 0]}><boxGeometry args={[2.2, 0.08, 1.57]} /></mesh>
        <mesh material={M.wood} position={[0, 0.0305, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2.2, 1.57]} /></mesh>
        {top(1, 1.47, 1.05, 0.032)}
      </>)}</group>

      {/* 3. anodized aluminium business cards — the front card is the one being marked */}
      <group ref={setRoot(2)}>{bed(<>
        {CARD_POS.map(([x, y, z], n) => (
          <group key={n} position={[x, y - 0.02, z]} rotation={[0, n === 3 ? 0.06 : -0.04 + n * 0.03, 0]}>
            <RoundedBox args={[1.1, 0.02, 0.63]} radius={0.01} material={M.card} />
            <mesh ref={n === 3 ? (m) => { decal.current[2] = m; } : undefined} material={M.decals[2]} position={[0, 0.0115, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.08, 0.617, 1]}><planeGeometry args={[1, 1]} /></mesh>
          </group>
        ))}
      </>)}</group>

      <LaserMachine position={[0, 1.6, 0]} reach={1.3} drop={2.15} armAngle={i % 2 ? 0.8 : -0.8} />
      <pointLight position={[1.4, 2.4, 2.8]} intensity={10} color="#ffffff" distance={9} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} count={220} normal={[0, 0.6, 0.6]} />
    </group>
  );
}

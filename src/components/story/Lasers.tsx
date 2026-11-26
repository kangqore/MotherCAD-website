"use client";
// Laser-source library: Fiber, MOPA, CO₂ and UV. Each source has its own unit model,
// workpiece material and mark style. Scroll slides each set in along the bed.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Beam, circlePath, Engraver, glowTexture, PAL, qrHatch, Sparks, type Op } from "../three/kit";
import LaserMachine, { LENS_Y } from "../three/LaserMachine";
import { damp, FireMeter, itemPresence, local, MarkPace, markTarget, type StoryState } from "./store";
import { sound } from "@/lib/sound";

type V2 = [number, number];
const GAP = 3.8;

/* ---------- canvas textures ---------- */
function tex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const brushed = () =>
  tex(512, 512, (x) => {
    x.fillStyle = "#b9bdc4";
    x.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 900; k++) {
      const v = 170 + Math.random() * 60;
      x.strokeStyle = `rgba(${v},${v + 3},${v + 8},.35)`;
      x.lineWidth = Math.random() * 1.5;
      const y = Math.random() * 512;
      x.beginPath();
      x.moveTo(0, y);
      x.lineTo(512, y + (Math.random() - 0.5) * 2);
      x.stroke();
    }
  });
const wood = () =>
  tex(512, 512, (x) => {
    x.fillStyle = "#c08a55";
    x.fillRect(0, 0, 512, 512);
    for (let r = 4; r < 380; r += 3 + Math.random() * 5) {
      x.strokeStyle = `rgba(${110 + Math.random() * 40},${60 + Math.random() * 25},${25},${0.18 + Math.random() * 0.25})`;
      x.lineWidth = 1 + Math.random() * 2.5;
      x.beginPath();
      x.ellipse(200 + Math.sin(r) * 6, 300, r, r * 0.82, 0.2, 0, Math.PI * 2);
      x.stroke();
    }
  });
const label = (lines: [string, number, string][], bg: string, w = 512, h = 160) =>
  tex(w, h, (x) => {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    let y = 26;
    lines.forEach(([t, sz, col]) => {
      x.font = `700 ${sz}px Arial`;
      x.fillStyle = col;
      x.textBaseline = "top";
      x.fillText(t, 24, y);
      y += sz + 12;
    });
  });

/* ---------- mark designs ---------- */
/** squash an op list horizontally so square artwork stays square on a non-square face */
function squash(ops: Op[], x0: number, aspect: number): Op[] {
  return ops.map((o) => (o.kind === "path" ? { ...o, pts: o.pts.map(([x, y]) => [x0 + (x - x0) / aspect, y] as V2) } : o));
}
const T = (text: string, x: number, y: number, size: number, extra: Partial<Extract<Op, { kind: "text" }>> = {}): Op => ({ kind: "text", text, x, y, size, ...extra });
const petal = (cx: number, cy: number, ang: number, r0: number, r1: number, w: number): V2[] =>
  Array.from({ length: 41 }, (_, k) => {
    const t = (k / 40) * Math.PI * 2;
    const along = r0 + ((Math.cos(t) + 1) / 2) * (r1 - r0);
    const side = Math.sin(t) * w;
    return [cx + Math.cos(ang) * along - Math.sin(ang) * side, cy + Math.sin(ang) * along + Math.cos(ang) * side];
  });

type Laser = { aspect: number; mark: string; beam: string; spark: string; ops: Op[] };
const LASERS: Laser[] = [
  {
    aspect: 1.6667, mark: "#18191d", beam: PAL.magenta, spark: PAL.orange,
    ops: [
      { kind: "path", pts: [[0.03, 0.06], [0.97, 0.06], [0.97, 0.94], [0.03, 0.94], [0.03, 0.06]], width: 0.012 },
      ...squash(qrHatch(0.07, 0.16, 0.68, 21, 13), 0.07, 1.6667),
      T("MOTHERCAD", 0.5, 0.3, 0.2),
      T("SS304 · 1064 nm", 0.5, 0.52, 0.1),
      T("SN 26-11-0417", 0.5, 0.7, 0.1),
    ],
  },
  {
    aspect: 1, mark: "#2f6fd6", beam: PAL.magenta, spark: "#ffb070",
    ops: [
      ...["#d9a441", "#c0702f", "#8a3f9e", "#4a5fd6", "#2f9fd6", "#39c9b5"].map((col, k) => ({ kind: "path" as const, pts: circlePath(0.5, 0.5, 0.44 - k * 0.028, 160), width: 0.018, color: col })),
      T("MOPA", 0.5, 0.44, 0.16, { align: "center", color: "#3a6fe0" }),
      T("COLOUR MARK", 0.5, 0.58, 0.07, { align: "center", color: "#d9a441" }),
      T("2 – 500 ns", 0.5, 0.68, 0.06, { align: "center", color: "#8a3f9e" }),
    ],
  },
  {
    aspect: 1, mark: "#3a1c0b", beam: PAL.magenta, spark: "#ffa45a",
    ops: [
      { kind: "path", pts: circlePath(0.5, 0.5, 0.45, 160), width: 0.014 },
      { kind: "path", pts: circlePath(0.5, 0.5, 0.42, 160), width: 0.006 },
      ...Array.from({ length: 8 }, (_, k) => ({ kind: "path" as const, pts: petal(0.5, 0.5, (k / 8) * Math.PI * 2, 0.24, 0.39, 0.045), width: 0.008 })),
      T("MOTHERCAD", 0.5, 0.48, 0.12, { align: "center" }),
      T("CO₂ · 10.6 µm", 0.5, 0.6, 0.055, { align: "center" }),
    ],
  },
  {
    aspect: 1.5, mark: "#565a63", beam: "#8a5cff", spark: "#cbb8ff",
    ops: [
      { kind: "path", pts: [[0.05, 0.08], [0.95, 0.08], [0.95, 0.92], [0.05, 0.92], [0.05, 0.08]], width: 0.006 },
      T("MOTHERCAD POWER UNIT", 0.09, 0.2, 0.08),
      T("INPUT 100–240V~ 50/60Hz 0.5A", 0.09, 0.34, 0.045),
      T("OUTPUT 5V ⎓ 2A · IP67", 0.09, 0.44, 0.045),
      T("UV 355 nm · MICRO-TEXT 0.15 mm · COLD MARK", 0.09, 0.56, 0.03),
      ...squash(qrHatch(0.66, 0.6, 0.26, 21, 4), 0.66, 1.5),
      T("PN 7012-UV · LOT 26K", 0.09, 0.78, 0.045),
    ],
  },
];

/* ---------- smoke for CO₂ ---------- */
function Smoke({ get }: { get: () => { p: THREE.Vector3; on: number } }) {
  const n = 36;
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const st = useRef(Array.from({ length: n }, () => ({ life: 0, x: 0, y: 0, z: 0 })));
  const head = useRef(0);
  const map = useMemo(() => (typeof document === "undefined" ? null : glowTexture()), []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const { p, on } = get();
    if (on > 0.3 && Math.random() < on * 0.6) {
      const k = head.current;
      head.current = (k + 1) % n;
      st.current[k] = { life: 1, x: p.x, y: p.y, z: p.z };
    }
    st.current.forEach((q, k) => {
      const sp = sprites.current[k];
      if (!sp) return;
      if (q.life <= 0) { sp.visible = false; return; }
      q.life -= dt * 0.55;
      q.y += dt * 0.45;
      q.x += Math.sin(q.y * 6 + k) * dt * 0.08;
      sp.visible = true;
      sp.position.set(q.x, q.y, q.z);
      const s = 0.08 + (1 - q.life) * 0.45;
      sp.scale.set(s, s, s);
      (sp.material as THREE.SpriteMaterial).opacity = q.life * 0.22;
    });
  });
  if (!map) return null;
  return (
    <>
      {Array.from({ length: n }, (_, k) => (
        <sprite key={k} ref={(s) => { sprites.current[k] = s; }} visible={false}>
          <spriteMaterial map={map} color="#9a958f" transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </>
  );
}

/* ---------- source units ---------- */
function SourceBox({ body, face, labelTex, w = 1.15 }: { body: THREE.Material; face: THREE.Material; labelTex: THREE.Material; w?: number }) {
  return (
    <group>
      <RoundedBox args={[w, 0.34, 0.8]} radius={0.03} material={body} />
      <mesh material={face} position={[0, 0, 0.402]}><planeGeometry args={[w - 0.04, 0.3]} /></mesh>
      <mesh material={labelTex} position={[-w / 2 + 0.36, 0.02, 0.404]}><planeGeometry args={[0.6, 0.19]} /></mesh>
      {[-w / 2 + 0.05, w / 2 - 0.05].map((x) => (
        <mesh key={x} material={face} position={[x, 0, 0.44]} rotation={[0, 0, 0]}><boxGeometry args={[0.03, 0.24, 0.06]} /></mesh>
      ))}
      <mesh position={[w / 2 - 0.16, 0.08, 0.405]}><circleGeometry args={[0.018, 16]} /><meshBasicMaterial color="#3dff8a" toneMapped={false} /></mesh>
      <mesh position={[w / 2 - 0.22, 0.08, 0.405]}><circleGeometry args={[0.018, 16]} /><meshBasicMaterial color="#7baaff" toneMapped={false} /></mesh>
      {Array.from({ length: 7 }, (_, k) => (
        <mesh key={k} material={face} position={[w / 2 - 0.36 + k * 0.03, -0.07, 0.405]}><planeGeometry args={[0.012, 0.11]} /></mesh>
      ))}
    </group>
  );
}

export function LasersScene({ s, i }: { s: StoryState; i: number }) {
  const engs = useMemo(() => {
    if (typeof document === "undefined") return [];
    return LASERS.map((l) => {
      const e = new Engraver(512, { bg: null, mark: l.mark, glow: "rgba(140,189,255,.95)", aspect: l.aspect });
      e.setOps(l.ops);
      return e;
    });
  }, []);

  const R = useMemo(() => {
    if (!engs.length) return null;
    const textures = { brushed: brushed(), wood: wood(),
      fiber: label([["FIBER LASER", 34, "#ffffff"], ["1064 nm · 50 W", 26, "#9bbfff"]], "#141519"),
      mopa: label([["MOPA LASER", 34, "#16171b"], ["1064 nm · 2–500 ns", 26, "#2b76ff"]], "#d9dce1"),
      uv: label([["UV LASER", 34, "#ffffff"], ["355 nm · 5 W", 26, "#b6d1ff"]], "#2a2b33"),
      co2: label([["CO₂ · 10.6 µm · 80 W", 30, "#ffffff"]], "#141519", 512, 80) };
    const M = {
      bed: new THREE.MeshPhysicalMaterial({ color: "#16171b", metalness: 0.6, roughness: 0.45, clearcoat: 0.3 }),
      slat: new THREE.MeshStandardMaterial({ color: "#9a9ea6", metalness: 1, roughness: 0.4 }),
      steel: new THREE.MeshStandardMaterial({ map: textures.brushed, metalness: 1, roughness: 0.32 }),
      steelSide: new THREE.MeshStandardMaterial({ color: "#aeb2b9", metalness: 1, roughness: 0.3 }),
      mopaDisc: new THREE.MeshStandardMaterial({ map: textures.brushed, metalness: 1, roughness: 0.24, color: "#e4e6ea" }),
      wood: new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.75, metalness: 0 }),
      woodSide: new THREE.MeshStandardMaterial({ color: "#9a6a3d", roughness: 0.8 }),
      abs: new THREE.MeshPhysicalMaterial({ color: "#eceef1", roughness: 0.42, metalness: 0, clearcoat: 0.3 }),
      darkBody: new THREE.MeshPhysicalMaterial({ color: "#1a1b20", metalness: 0.5, roughness: 0.45, clearcoat: 0.4 }),
      lightBody: new THREE.MeshPhysicalMaterial({ color: "#d7dade", metalness: 0.6, roughness: 0.35, clearcoat: 0.4 }),
      greyBody: new THREE.MeshPhysicalMaterial({ color: "#3a3b44", metalness: 0.5, roughness: 0.4, clearcoat: 0.4 }),
      face: new THREE.MeshStandardMaterial({ color: "#0d0e11", metalness: 0.4, roughness: 0.5 }),
      faceLight: new THREE.MeshStandardMaterial({ color: "#c3c6cc", metalness: 0.7, roughness: 0.35 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#dff4ff", roughness: 0.04, ior: 1.47, transparent: true, opacity: 0.6 }),
      water: new THREE.MeshPhysicalMaterial({ color: "#7fd0ff", roughness: 0.1, transparent: true, opacity: 0.35 }),
      plasma: new THREE.MeshStandardMaterial({ color: "#ffd6f7", emissive: "#ff4fd8", emissiveIntensity: 0.2, toneMapped: false }),
      cap: new THREE.MeshStandardMaterial({ color: "#c7cad0", metalness: 1, roughness: 0.25 }),
      hose: new THREE.MeshStandardMaterial({ color: "#2b6cff", roughness: 0.6 }),
      labels: { fiber: new THREE.MeshBasicMaterial({ map: textures.fiber, toneMapped: false }), mopa: new THREE.MeshBasicMaterial({ map: textures.mopa, toneMapped: false }), uv: new THREE.MeshBasicMaterial({ map: textures.uv, toneMapped: false }), co2: new THREE.MeshBasicMaterial({ map: textures.co2, toneMapped: false }) },
      decals: engs.map((e, k) => new THREE.MeshStandardMaterial({ map: e.texture, transparent: true, alphaTest: 0.15, roughness: k === 1 ? 0.3 : 0.75, metalness: k === 1 ? 0.6 : 0.1, polygonOffset: true, polygonOffsetFactor: -2, emissive: "#ffffff", emissiveMap: e.heat, emissiveIntensity: 2.6 })),
    };
    return { textures, M };
  }, [engs]);
  useEffect(() => () => {
    engs.forEach((e) => e.dispose());
    if (!R) return;
    Object.values(R.textures).forEach((t) => t.dispose());
    const all: THREE.Material[] = [];
    Object.values(R.M).forEach((v) => (Array.isArray(v) ? all.push(...v) : v instanceof THREE.Material ? all.push(v) : all.push(...Object.values(v))));
    all.forEach((m) => m.dispose());
  }, [engs, R]);

  const roots = useRef<(THREE.Group | null)[]>([]);
  const decal = useRef<(THREE.Mesh | null)[]>([]);
  const sceneRoot = useRef<THREE.Group>(null);
  const sm = useRef(0.2);
  const lastK = useRef(-1);
  const fire = useMemo(() => new FireMeter(), []);
  const paces = useMemo(() => LASERS.map(() => new MarkPace()), []);
  const on = useRef(0);
  const beamCol = useRef(0);
  const a = useMemo(() => new THREE.Vector3(0, 1.6 + LENS_Y, 0), []); // lens exit
  const b = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dtRaw) => {
    if (!R || !sceneRoot.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    sm.current = damp(sm.current, s.lib.source, 10, Math.min(dtRaw, 0.25));
    const f = sm.current;
    const k = Math.max(0, Math.min(LASERS.length - 1, Math.floor(f)));
    if (inView && k !== lastK.current) { if (lastK.current >= 0) sound?.whoosh(); lastK.current = k; }
    let head: [number, number] | null = null;
    LASERS.forEach((_, j) => {
      if (Math.abs(j + 0.5 - f) > 1.3) return;
      const h = engs[j].draw(paces[j].update(markTarget(f, j), dt));
      if (j === k) head = h ?? null;
    });
    on.current = fire.update(paces[k].value, dt);
    s.laser[i] = inView ? on.current : 0;
    beamCol.current = k;
    (R.M.plasma as THREE.MeshStandardMaterial).emissiveIntensity = k === 2 ? 0.2 + on.current * 3.2 + Math.random() * 0.3 * on.current : 0.2;

    LASERS.forEach((_, j) => {
      const g = roots.current[j];
      if (!g) return;
      const off = j + 0.5 - f;
      const pres = itemPresence(off);
      if (off > 1.6 || (off < 0 && pres <= 0.002)) { g.visible = false; return; }
      g.visible = true;
      // rest in place while being marked; arrive from the far side before, sink away after
      if (off > 0.32) { const o = off - 0.32; g.position.set(-o * GAP, 0, -o * 0.6); g.scale.setScalar(1); }
      else if (off < -0.36) { const o = off + 0.36; g.position.set(0, o * 1.6, 0); g.scale.setScalar(Math.max(0.0001, pres)); }
      else { g.position.set(0, 0, 0); g.scale.setScalar(1); }
    });
    const hd = head as [number, number] | null;
    const dm = decal.current[k];
    if (hd && dm) b.copy(sceneRoot.current.worldToLocal(dm.localToWorld(new THREE.Vector3(hd[0] - 0.5, 0.5 - hd[1], 0.002))));
  });

  if (!R) return null;
  const { M } = R;
  const setRoot = (j: number) => (g: THREE.Group | null) => { roots.current[j] = g; };
  const setDecal = (j: number) => (m: THREE.Mesh | null) => { decal.current[j] = m; };
  const top = (j: number, w: number, h: number, y: number, rot: [number, number, number] = [-Math.PI / 2, 0, 0]) => (
    <mesh ref={setDecal(j)} material={M.decals[j]} position={[0, y, 0]} rotation={rot} scale={[w, h, 1]}><planeGeometry args={[1, 1]} /></mesh>
  );

  return (
    <group ref={sceneRoot}>
      {/* long slat bed the parts travel along */}
      <mesh material={M.bed} position={[0, -0.12, 0]}><boxGeometry args={[14, 0.1, 2.2]} /></mesh>
      {Array.from({ length: 9 }, (_, k) => (
        <mesh key={k} material={M.slat} position={[0, -0.06, -0.9 + k * 0.225]}><boxGeometry args={[14, 0.03, 0.04]} /></mesh>
      ))}

      {/* 1. FIBER: brushed stainless tag + fiber source */}
      <group ref={setRoot(0)}>
        <RoundedBox args={[1.5, 0.05, 0.9]} radius={0.02} position={[0, -0.02, 0]} material={M.steel} />
        {top(0, 1.46, 0.876, 0.006)}
        <group position={[0.55, 0.13, -1.55]} rotation={[0, -0.2, 0]}>
          <SourceBox body={M.darkBody} face={M.face} labelTex={M.labels.fiber} />
        </group>
      </group>

      {/* 2. MOPA: stainless disc with colour marking + MOPA source */}
      <group ref={setRoot(1)}>
        <mesh material={M.mopaDisc} position={[0, -0.02, 0]}><cylinderGeometry args={[0.62, 0.62, 0.05, 96]} /></mesh>
        <mesh material={M.steelSide} position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.62, 0.025, 8, 96]} /></mesh>
        {top(1, 1.2, 1.2, 0.006)}
        <group position={[0.55, 0.13, -1.55]} rotation={[0, -0.2, 0]}>
          <SourceBox body={M.lightBody} face={M.faceLight} labelTex={M.labels.mopa} />
        </group>
      </group>

      {/* 3. CO₂: wood coaster + glass laser tube that glows while firing */}
      <group ref={setRoot(2)}>
        <mesh material={M.woodSide} position={[0, -0.01, 0]}><cylinderGeometry args={[0.66, 0.66, 0.09, 96]} /></mesh>
        <mesh material={M.wood} position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.66, 96]} /></mesh>
        {top(2, 1.28, 1.28, 0.038)}
        <group position={[0.75, 0.3, -1.25]} rotation={[0, Math.PI / 2 - 0.35, 0]}>
          <mesh material={M.glass} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.13, 1.9, 48, 1, true]} /></mesh>
          <mesh material={M.water} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.085, 0.085, 1.8, 32, 1, true]} /></mesh>
          <mesh material={M.plasma} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.028, 0.028, 1.78, 16]} /></mesh>
          {[-0.98, 0.98].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh material={M.cap} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.14, 0.14, 0.1, 32]} /></mesh>
              <mesh material={M.hose} position={[x > 0 ? -0.12 : 0.12, 0.15, 0]}><cylinderGeometry args={[0.025, 0.025, 0.18, 12]} /></mesh>
            </group>
          ))}
          {[-0.6, 0.6].map((x) => <mesh key={x} material={M.darkBody} position={[x, -0.2, 0]}><boxGeometry args={[0.1, 0.26, 0.32]} /></mesh>)}
          <mesh material={M.labels.co2} position={[0, -0.36, 0.17]}><planeGeometry args={[0.9, 0.14]} /></mesh>
        </group>
      </group>

      {/* 4. UV: white ABS power-unit housing + compact UV source with chiller hoses */}
      <group ref={setRoot(3)}>
        <RoundedBox args={[1.3, 0.24, 0.87]} radius={0.06} smoothness={5} position={[0, 0.06, 0]} material={M.abs} />
        {top(3, 1.14, 0.76, 0.181)}
        <group position={[0.55, 0.13, -1.55]} rotation={[0, -0.2, 0]}>
          <SourceBox body={M.greyBody} face={M.face} labelTex={M.labels.uv} w={0.95} />
          {[-0.12, 0.12].map((z) => <mesh key={z} material={M.hose} position={[-0.5, 0.05, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.2, 12]} /></mesh>)}
        </group>
      </group>

      <LaserMachine position={[0, 1.6, 0]} reach={1.3} drop={2.15} armAngle={i % 2 ? 0.8 : -0.8} />
      <pointLight position={[1.6, 2.2, 2.4]} intensity={9} color="#ffffff" distance={9} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Beam get={() => ({ a, b, on: beamCol.current === 3 ? on.current : 0 })} color="#7a4dff" />
      <Sparks get={() => ({ p: b, on: on.current * (beamCol.current === 3 ? 0.25 : 1) })} color={PAL.orange} count={240} />
      <Smoke get={() => ({ p: b, on: beamCol.current === 2 ? on.current : 0 })} />
    </group>
  );
}

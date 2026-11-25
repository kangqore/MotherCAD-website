"use client";
// Factory-floor library: realistic heavy-industry parts (steel plant + automotive) on a
// steel fixture next to an industrial robot arm. Each part gets traceability marks
// (heat numbers, VIN / engine numbers, DataMatrix) laser-marked onto a face.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Beam, Engraver, PAL, Sparks, type Op } from "../three/kit";
import LaserMachine from "../three/LaserMachine";
import { damp, FireMeter, itemPresence, itemProgress, local, type StoryState } from "./store";
import { sound } from "@/lib/sound";

const TOP = -0.69; // fixture top surface
const LINE_GAP = 3.6; // spacing between parts on the production line

/* ---------- marking content ---------- */
type V2 = [number, number];
/** DataMatrix-style code drawn as galvo hatch rows; aspect-corrected so it stays square */
function dataMatrix(x: number, y: number, sv: number, aspect: number, n = 14, seed = 3): Op[] {
  let r = seed * 7919 + 1;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const m = Array.from({ length: n }, (_, row) =>
    Array.from({ length: n }, (_, c) => (c === 0 || row === n - 1 ? true : row === 0 ? c % 2 === 0 : c === n - 1 ? row % 2 === 1 : rnd() > 0.5)),
  );
  const cu = sv / aspect / n, cv = sv / n;
  const ops: Op[] = [];
  for (let row = 0; row < n; row++) {
    let c = 0;
    while (c < n) {
      if (!m[row][c]) { c++; continue; }
      const st = c;
      while (c < n && m[row][c]) c++;
      const yy = y + (row + 0.5) * cv;
      const pts: V2[] = row % 2 ? [[x + c * cu, yy], [x + st * cu, yy]] : [[x + st * cu, yy], [x + c * cu, yy]];
      ops.push({ kind: "path", pts, width: cv * 0.92 });
    }
  }
  return ops;
}
const T = (text: string, x: number, y: number, size: number, weight = 700, align: "left" | "center" = "left"): Op => ({
  kind: "text", text, x, y, size, font: `${weight} ${size * 256}px Arial`, align,
});

type Part = { name: string; aspect: number; light?: boolean; ops: Op[] };
export const PARTS: Part[] = [
  { name: "coil", aspect: 2.2, ops: [...dataMatrix(0.04, 0.12, 0.76, 2.2, 14, 1), T("COIL 26-0417", 0.43, 0.27, 0.2), T("CRCA · 2.0 × 1250", 0.43, 0.54, 0.13, 600), T("HSM-2 · 14.2 T", 0.43, 0.78, 0.13, 600)] },
  { name: "billet", aspect: 5, light: true, ops: [...dataMatrix(0.015, 0.1, 0.8, 5, 14, 2), T("HEAT 4A-11427", 0.2, 0.34, 0.34), T("Fe 500D · 150 SQ · 12.0 M", 0.2, 0.76, 0.2, 600)] },
  { name: "engine", aspect: 2.6, ops: [T("ENGINE NO.", 0.05, 0.2, 0.14, 600), T("EN2604170089", 0.05, 0.45, 0.22), T("VIN CDC4X2026M0417", 0.05, 0.75, 0.13, 600), ...dataMatrix(0.72, 0.12, 0.76, 2.6, 14, 3)] },
  { name: "crank", aspect: 1, ops: [{ kind: "path", pts: circle(0.5, 0.5, 0.44), width: 0.02 }, T("CS-2604", 0.5, 0.26, 0.15, 700, "center"), ...dataMatrix(0.36, 0.38, 0.28, 1, 12, 4), T("LOT 0417", 0.5, 0.78, 0.11, 600, "center")] },
  { name: "gear", aspect: 2.5, ops: [...dataMatrix(0.03, 0.1, 0.8, 2.5, 14, 5), T("PN 26-GR-3417", 0.38, 0.3, 0.2), T("Z30 · m3 · 20CrMnTi", 0.38, 0.62, 0.14, 600)] },
  { name: "brake", aspect: 1, ops: [T("BD-0417", 0.5, 0.16, 0.13, 700, "center"), ...dataMatrix(0.32, 0.27, 0.36, 1, 12, 6), T("MIN TH 22MM", 0.5, 0.82, 0.11, 600, "center")] },
  { name: "wheel", aspect: 1, ops: [{ kind: "path", pts: circle(0.5, 0.5, 0.45), width: 0.03 }, T("18×7.5J", 0.5, 0.36, 0.17, 700, "center"), T("ET45", 0.5, 0.58, 0.15, 700, "center"), T("CDC-26", 0.5, 0.77, 0.1, 600, "center")] },
  { name: "piston", aspect: 1, ops: [{ kind: "path", pts: [[0.5, 0.14], [0.5, 0.36]], width: 0.04 }, { kind: "path", pts: [[0.42, 0.24], [0.5, 0.13], [0.58, 0.24]], width: 0.04 }, T("FRONT", 0.5, 0.44, 0.09, 700, "center"), T("PST-2604", 0.5, 0.58, 0.12, 700, "center"), ...dataMatrix(0.41, 0.67, 0.18, 1, 10, 7)] },
  { name: "chassis", aspect: 5.3, ops: [T("VIN  CDC4X2026M0417", 0.04, 0.38, 0.36), T("FRAME 26-CH-1180 · LH", 0.04, 0.78, 0.2, 600), ...dataMatrix(0.86, 0.12, 0.76, 5.3, 14, 8)] },
  { name: "reactor", aspect: 4, ops: [T("CORE-01", 0.04, 0.36, 0.42), T("MOTHERCAD · 3 GJ/s", 0.04, 0.78, 0.22, 600), ...dataMatrix(0.82, 0.1, 0.8, 4, 14, 9)] },
];
function circle(cx: number, cy: number, r: number, n = 120): V2[] {
  return Array.from({ length: n + 1 }, (_, k) => [cx + Math.cos((k / n) * Math.PI * 2) * r, cy + Math.sin((k / n) * Math.PI * 2) * r]);
}

/* ---------- procedural textures ---------- */
function coilFaceTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const x = c.getContext("2d")!;
  for (let r = 512; r > 0.37 * 512; r -= 2.2) {
    const k = Math.random();
    x.strokeStyle = `rgb(${200 + k * 40},${204 + k * 40},${210 + k * 40})`;
    x.lineWidth = 2.4;
    x.beginPath();
    x.arc(512, 512, r, 0, Math.PI * 2);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function hazardTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 32;
  const x = c.getContext("2d")!;
  x.fillStyle = "#121212";
  x.fillRect(0, 0, 512, 32);
  x.fillStyle = "#f2c230";
  for (let i = -2; i < 20; i++) {
    x.beginPath();
    x.moveTo(i * 32, 32);
    x.lineTo(i * 32 + 16, 32);
    x.lineTo(i * 32 + 48, 0);
    x.lineTo(i * 32 + 32, 0);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function gearGeometry(teeth = 30, r1 = 0.83, r2 = 0.95, hole = 0.25, depth = 0.28) {
  const sh = new THREE.Shape();
  const N = teeth * 4;
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * Math.PI * 2;
    const phase = k % 4;
    const r = phase === 1 || phase === 2 ? r2 : r1;
    if (k === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const h = new THREE.Path();
  h.absarc(0, 0, hole, 0, Math.PI * 2, true);
  sh.holes.push(h);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}
const lathe = (pts: V2[], seg = 128) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/* ---------- industrial robot arm (idle motion) ---------- */
function RobotArm({ paint, joint }: { paint: THREE.Material; joint: THREE.Material }) {
  const base = useRef<THREE.Group>(null);
  const shoulder = useRef<THREE.Group>(null);
  const elbow = useRef<THREE.Group>(null);
  const wrist = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (base.current) base.current.rotation.y = -0.6 + Math.sin(t * 0.35) * 0.45;
    if (shoulder.current) shoulder.current.rotation.z = 0.35 + Math.sin(t * 0.5) * 0.18;
    if (elbow.current) elbow.current.rotation.z = -1.2 + Math.sin(t * 0.5 + 1) * 0.25;
    if (wrist.current) wrist.current.rotation.z = 0.6 + Math.sin(t * 0.8) * 0.3;
  });
  return (
    <group>
      <mesh material={joint} position={[0, 0.08, 0]}><cylinderGeometry args={[0.42, 0.48, 0.16, 48]} /></mesh>
      <group ref={base} position={[0, 0.16, 0]}>
        <mesh material={paint} position={[0, 0.22, 0]}><cylinderGeometry args={[0.32, 0.36, 0.44, 48]} /></mesh>
        <group ref={shoulder} position={[0, 0.5, 0]}>
          <mesh material={joint} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.2, 0.5, 32]} /></mesh>
          <RoundedBox args={[0.26, 1.3, 0.3]} radius={0.08} position={[0, 0.62, 0]} material={paint} />
          <group ref={elbow} position={[0, 1.25, 0]}>
            <mesh material={joint} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.16, 0.16, 0.42, 32]} /></mesh>
            <RoundedBox args={[1.05, 0.2, 0.24]} radius={0.07} position={[0.5, 0, 0]} material={paint} />
            <group ref={wrist} position={[1.05, 0, 0]}>
              <mesh material={joint} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.1, 0.1, 0.28, 24]} /></mesh>
              <mesh material={paint} position={[0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.08, 0.09, 0.22, 24]} /></mesh>
              <mesh material={joint} position={[0.3, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.11, 0.11, 0.05, 24]} /></mesh>
              {/* two-finger gripper */}
              {[-0.06, 0.06].map((z) => (
                <mesh key={z} material={joint} position={[0.4, 0, z]}><boxGeometry args={[0.16, 0.05, 0.03]} /></mesh>
              ))}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

export function IndustrialScene({ s, i }: { s: StoryState; i: number }) {
  const engravers = useMemo(() => {
    if (typeof document === "undefined") return [];
    return PARTS.map((p) => {
      const e = new Engraver(256, { bg: null, mark: "#f6f6f4", glow: "rgba(140,189,255,.95)", aspect: p.aspect });
      e.setOps(p.ops);
      return e;
    });
  }, []);

  const res = useMemo(() => {
    if (!engravers.length) return null;
    const coilTex = coilFaceTexture();
    const hazard = hazardTexture();
    hazard.wrapS = THREE.RepeatWrapping;
    hazard.repeat.set(12, 1);
    const mats = {
      steel: new THREE.MeshStandardMaterial({ color: "#c3c7cd", metalness: 1, roughness: 0.3 }),
      coilFace: new THREE.MeshStandardMaterial({ map: coilTex, metalness: 0.75, roughness: 0.42, color: "#ffffff" }),
      cast: new THREE.MeshStandardMaterial({ color: "#6d7075", metalness: 0.85, roughness: 0.62 }),
      hot: new THREE.MeshStandardMaterial({ color: "#3e4045", metalness: 0.8, roughness: 0.58 }),
      hotGlow: new THREE.MeshStandardMaterial({ color: "#3a2a22", metalness: 0.6, roughness: 0.6, emissive: "#ff5a14", emissiveIntensity: 0.55 }),
      dark: new THREE.MeshStandardMaterial({ color: "#121316", metalness: 0.4, roughness: 0.8 }),
      fixture: new THREE.MeshStandardMaterial({ color: "#2a2c31", metalness: 0.9, roughness: 0.45 }),
      hazard: new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.6 }),
      paint: new THREE.MeshPhysicalMaterial({ color: "#e8691c", metalness: 0.2, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
      joint: new THREE.MeshStandardMaterial({ color: "#2b2d32", metalness: 0.7, roughness: 0.4 }),
      rubber: new THREE.MeshStandardMaterial({ color: "#0d0d0f", metalness: 0, roughness: 0.82 }),
      alloy: new THREE.MeshPhysicalMaterial({ color: "#c9ccd2", metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
      piston: new THREE.MeshStandardMaterial({ color: "#c7cad0", metalness: 0.95, roughness: 0.38 }),
      chassis: new THREE.MeshPhysicalMaterial({ color: "#141518", metalness: 0.5, roughness: 0.5, clearcoat: 0.4 }),
      coilWire: new THREE.MeshStandardMaterial({ color: "#c9cdd4", metalness: 1, roughness: 0.28 }),
      glow: new THREE.MeshStandardMaterial({ color: "#dff6ff", emissive: "#7fd7ff", emissiveIntensity: 3, toneMapped: false }),
      glowRing: new THREE.MeshStandardMaterial({ color: "#bfefff", emissive: "#5fc9ff", emissiveIntensity: 2.2, toneMapped: false }),
    };
    const decals = engravers.map(
      (e, k) =>
        new THREE.MeshStandardMaterial({
          map: e.texture, transparent: true, alphaTest: 0.2, metalness: 0.2, roughness: 0.85,
          polygonOffset: true, polygonOffsetFactor: -2,
          emissive: "#ffffff", emissiveMap: e.texture, emissiveIntensity: PARTS[k].light ? 0.3 : 0.22,
        }),
    );
    const geos = {
      coil: lathe([[0.38, -0.55], [1, -0.55], [1, 0.55], [0.38, 0.55], [0.38, -0.55]], 160),
      coilFace: new THREE.RingGeometry(0.38, 1, 160, 1),
      strap: new THREE.TorusGeometry(1.006, 0.012, 8, 160),
      gear: gearGeometry(),
      disc: lathe([[0.45, -0.07], [1, -0.07], [1, 0.07], [0.45, 0.07], [0.45, -0.07]], 160),
      piston: lathe([[0, 0.55], [0.4, 0.55], [0.42, 0.53], [0.42, 0.47], [0.405, 0.465], [0.405, 0.445], [0.42, 0.44], [0.42, 0.4], [0.405, 0.395], [0.405, 0.375], [0.42, 0.37], [0.42, 0.33], [0.405, 0.325], [0.405, 0.305], [0.42, 0.3], [0.415, -0.05], [0.37, -0.05], [0.37, 0.4], [0, 0.4]], 96),
      chassis: (() => {
        const sh = new THREE.Shape();
        ([[0, 0], [0.14, 0], [0.14, 0.035], [0.035, 0.035], [0.035, 0.565], [0.14, 0.565], [0.14, 0.6], [0, 0.6]] as V2[]).forEach(([x, y], k) => (k ? sh.lineTo(x, y) : sh.moveTo(x, y)));
        const g = new THREE.ExtrudeGeometry(sh, { depth: 2.8, bevelEnabled: false });
        g.rotateY(-Math.PI / 2); // length along x, web facing the camera
        g.translate(1.4, -0.3, 0.07);
        return g;
      })(),
      tyre: new THREE.TorusGeometry(0.78, 0.2, 24, 96),
      rimBarrel: new THREE.CylinderGeometry(0.62, 0.62, 0.42, 96, 1, true),
      lip: new THREE.TorusGeometry(0.62, 0.035, 12, 96),
      spoke: new THREE.BoxGeometry(0.46, 0.11, 0.07),
      coilBlock: new THREE.BoxGeometry(0.17, 0.2, 0.15),
      winding: new THREE.TorusGeometry(0.105, 0.012, 6, 24),
      plane: new THREE.PlaneGeometry(1, 1),
    };
    return { mats, decals, geos, textures: [coilTex, hazard] };
  }, [engravers]);

  useEffect(
    () => () => {
      engravers.forEach((e) => e.texture.dispose());
      if (!res) return;
      Object.values(res.mats).forEach((m) => m.dispose());
      res.decals.forEach((m) => m.dispose());
      Object.values(res.geos).forEach((g) => g.dispose());
      res.textures.forEach((t) => t.dispose());
    },
    [engravers, res],
  );

  const roots = useRef<(THREE.Group | null)[]>([]);
  const turn = useRef<(THREE.Group | null)[]>([]);
  const decalMesh = useRef<(THREE.Mesh | null)[]>([]);
  const S = useRef({ lastK: -1, angle: 0 });
  const sm = useRef(0.2);
  const fire = useMemo(() => new FireMeter(), []);
  const on = useRef(0);
  const sceneRoot = useRef<THREE.Group>(null);
  const a = useMemo(() => new THREE.Vector3(0, 1.98, 1.25), []);
  const b = useMemo(() => new THREE.Vector3(), []);

  useFrame((st, dtRaw) => {
    if (!engravers.length) return;
    const dt = Math.min(dtRaw, 0.05);
    const now = st.clock.elapsedTime;
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    sm.current = damp(sm.current, s.lib.machine, 10, Math.min(dtRaw, 0.25));
    const f = sm.current;
    const k = Math.max(0, Math.min(PARTS.length - 1, Math.floor(f)));
    if (inView && k !== S.current.lastK) {
      if (S.current.lastK >= 0) sound?.whoosh();
      S.current.lastK = k;
    }

    let head: [number, number] | null = null;
    PARTS.forEach((_, j) => {
      if (Math.abs(j + 0.5 - f) > 1.3) return;
      const h = engravers[j].draw(itemProgress(f, j));
      if (j === k) head = h ?? null;
    });
    const prog = itemProgress(f, k);
    on.current = fire.update(prog, dt);
    s.laser[i] = inView ? on.current : 0;
    const hd = head as [number, number] | null;
    const [u, v] = hd ?? engravers[k].head;
    const marking = prog > 0.001 && prog < 0.999;

    // parts face the laser while marking, drift gently otherwise
    const target = marking ? 0 : Math.sin(now * 0.4) * 0.35;
    S.current.angle = damp(S.current.angle, target, marking ? 8 : 2, dt);

    // production line: parts slide in from the right and move on to the left
    PARTS.forEach((_, j) => {
      const g = roots.current[j];
      if (!g) return;
      const off = j + 0.5 - f;
      const pres = itemPresence(off);
      if (off > 1.6 || (off < 0 && pres <= 0.002)) { g.visible = false; return; }
      g.position.set(off * LINE_GAP, 0, 0);
      // incoming parts arrive off-screen at full size; finished parts shrink away as they leave
      g.scale.setScalar(off > 0 ? 1 : Math.max(0.0001, pres));
      g.visible = off > 0 ? off < 1.6 : pres > 0.002;
      const tr = turn.current[j];
      if (tr) tr.rotation.y = j === k ? S.current.angle : off * 0.6;
    });

    if (res) (res.mats.glow as THREE.MeshStandardMaterial).emissiveIntensity = 2.6 + Math.sin(now * 3) * 0.6;
    const dm = decalMesh.current[k];
    if (dm && sceneRoot.current) b.copy(sceneRoot.current.worldToLocal(dm.localToWorld(new THREE.Vector3(u - 0.5, 0.5 - v, 0.002))));
  });

  if (!res) return null;
  const { mats, decals, geos } = res;
  const decal = (k: number, w: number, h: number, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => (
    <mesh ref={(m) => { decalMesh.current[k] = m; }} geometry={geos.plane} material={decals[k]} position={pos} rotation={rot} scale={[w, h, 1]} />
  );
  const setR = (arr: React.RefObject<(THREE.Group | null)[]>, j: number) => (g: THREE.Group | null) => {
    arr.current[j] = g;
  };

  return (
    <group ref={sceneRoot}>
      {/* steel fixture table with T-slots and a safety-stripe edge */}
      <mesh material={mats.fixture} position={[0, TOP - 0.08, 0]}><boxGeometry args={[13, 0.16, 2]} /></mesh>
      {[-0.6, -0.2, 0.2, 0.6].map((z) => (
        <mesh key={z} material={mats.dark} position={[0, TOP + 0.001, z]}><boxGeometry args={[12.98, 0.002, 0.05]} /></mesh>
      ))}
      <mesh material={mats.hazard} position={[0, TOP - 0.08, 1.002]}><planeGeometry args={[13, 0.16]} /></mesh>
      <mesh material={mats.fixture} position={[0, TOP - 0.55, 0]}><boxGeometry args={[12.6, 0.8, 1.7]} /></mesh>

      {/* industrial robot arm beside the fixture */}
      <group position={[2.15, TOP - 0.95, -1.35]} scale={0.95}>
        <RobotArm paint={mats.paint} joint={mats.joint} />
      </group>

      {/* 1. steel coil, eye facing the camera */}
      <group ref={setR(roots, 0)}>
        <group position={[0, TOP + 0.86, 0]} scale={0.86}>
          <group ref={setR(turn, 0)}>
            <mesh geometry={geos.coil} material={mats.steel} rotation={[Math.PI / 2, 0, 0]} />
            <mesh geometry={geos.coilFace} material={mats.coilFace} position={[0, 0, 0.552]} />
            <mesh geometry={geos.coilFace} material={mats.coilFace} position={[0, 0, -0.552]} rotation={[0, Math.PI, 0]} />
            {[-0.32, 0.32].map((z) => <mesh key={z} geometry={geos.strap} material={mats.dark} position={[0, 0, z]} />)}
            {decal(0, 0.52, 0.236, [0, 0.69, 0.556])}
          </group>
        </group>
      </group>

      {/* 2. hot-rolled steel billets */}
      <group ref={setR(roots, 1)}>
        <group position={[0, TOP + 0.25, 0.1]}>
          <group ref={setR(turn, 1)}>
            <RoundedBox args={[2.4, 0.5, 0.5]} radius={0.04} material={mats.hot} />
            <RoundedBox args={[2.4, 0.5, 0.5]} radius={0.04} material={mats.hot} position={[0.1, 0, -0.58]} />
            <RoundedBox args={[2.4, 0.5, 0.5]} radius={0.04} material={mats.hotGlow} position={[-0.05, 0.52, -0.3]} />
            {decal(1, 2.1, 0.42, [0, 0, 0.252])}
          </group>
        </group>
      </group>

      {/* 3. engine block */}
      <group ref={setR(roots, 2)}>
        <group position={[0, TOP, 0]}>
          <group ref={setR(turn, 2)}>
            <RoundedBox args={[1.5, 0.25, 0.75]} radius={0.05} material={mats.cast} position={[0, 0.125, 0]} />
            <RoundedBox args={[1.7, 0.85, 0.9]} radius={0.05} material={mats.cast} position={[0, 0.675, 0]} />
            <mesh material={mats.steel} position={[0, 1.13, 0]}><boxGeometry args={[1.72, 0.06, 0.92]} /></mesh>
            {[-0.6, -0.2, 0.2, 0.6].map((x) => (
              <group key={x} position={[x, 1.162, 0]}>
                <mesh material={mats.dark}><cylinderGeometry args={[0.17, 0.17, 0.006, 48]} /></mesh>
                <mesh material={mats.steel} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.17, 0.012, 8, 48]} /></mesh>
              </group>
            ))}
            {[-0.78, 0.78].flatMap((x) => [-0.38, 0.38].map((z) => (
              <mesh key={`${x}${z}`} material={mats.steel} position={[x, 1.165, z]}><cylinderGeometry args={[0.025, 0.025, 0.02, 12]} /></mesh>
            )))}
            {[-0.78, 0.78].map((x) => (
              <mesh key={x} material={mats.cast} position={[x, 0.66, 0.46]}><boxGeometry args={[0.06, 0.7, 0.04]} /></mesh>
            ))}
            {/* machined marking pad */}
            <mesh material={mats.steel} position={[0, 0.7, 0.459]}><boxGeometry args={[1.0, 0.4, 0.02]} /></mesh>
            {decal(2, 0.96, 0.37, [0, 0.7, 0.4705])}
          </group>
        </group>
      </group>

      {/* 4. crankshaft on V-blocks, flange turned toward the camera */}
      <group ref={setR(roots, 3)}>
        <group position={[0, TOP + 0.36, 0]}>
          {[-0.5, 0.5].map((x) => (
            <mesh key={x} material={mats.fixture} position={[x * 0.8, -0.2, 0]}><boxGeometry args={[0.2, 0.32, 0.4]} /></mesh>
          ))}
          <group ref={setR(turn, 3)}>
            <group rotation={[0, -0.85, 0]}>
              {[-1, -0.5, 0, 0.5, 1].map((x) => (
                <mesh key={x} material={mats.steel} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.09, 0.09, 0.18, 32]} /></mesh>
              ))}
              {[[-0.75, 1], [-0.25, -1], [0.25, -1], [0.75, 1]].map(([x, d]) => (
                <group key={x} position={[x, 0, 0]}>
                  {[-0.11, 0.11].map((o) => (
                    <mesh key={o} material={mats.cast} position={[o, d * 0.07, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.25, 0.25, 0.07, 40]} /></mesh>
                  ))}
                  <mesh material={mats.steel} position={[0, d * 0.16, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.085, 0.085, 0.16, 32]} /></mesh>
                </group>
              ))}
              <mesh material={mats.steel} position={[-1.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.24, 24]} /></mesh>
              <mesh material={mats.steel} position={[1.15, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.32, 0.32, 0.08, 64]} /></mesh>
              {decal(3, 0.5, 0.5, [1.1905 + 0.002, 0, 0], [0, Math.PI / 2, 0])}
            </group>
          </group>
        </group>
      </group>

      {/* 5. transmission gear on a stand */}
      <group ref={setR(roots, 4)}>
        <group position={[0, TOP + 0.98, 0]}>
          <mesh material={mats.fixture} position={[0, -0.9, 0]}><boxGeometry args={[0.6, 0.16, 0.4]} /></mesh>
          <group ref={setR(turn, 4)}>
            <mesh geometry={geos.gear} material={mats.steel} />
            {decal(4, 0.9, 0.36, [0, -0.52, 0.157])}
          </group>
        </group>
      </group>

      {/* 6. drilled brake disc */}
      <group ref={setR(roots, 5)}>
        <group position={[0, TOP + 0.9, 0]} scale={0.88}>
          <mesh material={mats.fixture} position={[0, -0.95, 0]}><boxGeometry args={[0.6, 0.16, 0.4]} /></mesh>
          <group ref={setR(turn, 5)}>
            <mesh geometry={geos.disc} material={mats.steel} rotation={[Math.PI / 2, 0, 0]} />
            {[0.6, 0.73, 0.86].flatMap((r, ri) =>
              Array.from({ length: 14 }, (_, k) => {
                const ang = (k / 14) * Math.PI * 2 + ri * 0.22;
                return <mesh key={`${ri}-${k}`} material={mats.dark} position={[Math.cos(ang) * r, Math.sin(ang) * r, 0.071]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.032, 0.032, 0.004, 12]} /></mesh>;
              }),
            )}
            <mesh material={mats.cast} position={[0, 0, 0.21]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.45, 0.28, 64]} /></mesh>
            <mesh material={mats.dark} position={[0, 0, 0.352]}><circleGeometry args={[0.13, 40]} /></mesh>
            {Array.from({ length: 5 }, (_, k) => {
              const ang = (k / 5) * Math.PI * 2 + Math.PI / 2;
              return <mesh key={k} material={mats.dark} position={[Math.cos(ang) * 0.3, Math.sin(ang) * 0.3, 0.352]}><circleGeometry args={[0.045, 24]} /></mesh>;
            })}
            {decal(5, 0.34, 0.34, [0, 0, 0.353])}
          </group>
        </group>
      </group>
            {/* 7. alloy wheel with tyre */}
      <group ref={setR(roots, 6)}>
        <group position={[0, TOP + 0.98, 0]}>
          <mesh material={mats.fixture} position={[0, -0.93, 0]}><boxGeometry args={[0.7, 0.1, 0.5]} /></mesh>
          <group ref={setR(turn, 6)}>
            <mesh geometry={geos.tyre} material={mats.rubber} scale={[1, 1, 1.15]} />
            <mesh geometry={geos.rimBarrel} material={mats.alloy} rotation={[Math.PI / 2, 0, 0]} />
            {[-0.21, 0.21].map((z) => <mesh key={z} geometry={geos.lip} material={mats.alloy} position={[0, 0, z]} />)}
            {Array.from({ length: 5 }, (_, n) => {
              const ang = (n / 5) * Math.PI * 2 + Math.PI / 2;
              return <mesh key={n} geometry={geos.spoke} material={mats.alloy} position={[Math.cos(ang) * 0.38, Math.sin(ang) * 0.38, 0.15]} rotation={[0, 0, ang]} />;
            })}
            <mesh material={mats.alloy} position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.17, 0.17, 0.2, 48]} /></mesh>
            <mesh material={mats.steel} position={[0, 0, 0.224]}><circleGeometry args={[0.13, 48]} /></mesh>
            {decal(6, 0.24, 0.24, [0, 0, 0.226])}
          </group>
        </group>
      </group>

      {/* 8. piston + connecting rod, crown tilted toward the laser */}
      <group ref={setR(roots, 7)}>
        <group position={[0, TOP + 0.95, 0]}>
          <mesh material={mats.fixture} position={[0, -0.9, 0]}><boxGeometry args={[0.5, 0.1, 0.4]} /></mesh>
          <group ref={setR(turn, 7)}>
            <group rotation={[0.55, 0, 0]}>
              <mesh geometry={geos.piston} material={mats.piston} />
              <mesh material={mats.steel} position={[0, 0.12, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.09, 0.09, 0.86, 24]} /></mesh>
              <mesh material={mats.steel} position={[0, -0.35, 0]}><boxGeometry args={[0.12, 0.9, 0.07]} /></mesh>
              <mesh material={mats.steel} position={[0, -0.85, 0]}><torusGeometry args={[0.2, 0.06, 16, 48]} /></mesh>
              {decal(7, 0.56, 0.56, [0, 0.552, 0], [-Math.PI / 2, 0, 0])}
            </group>
          </group>
        </group>
      </group>

      {/* 9. chassis rail with stamped VIN */}
      <group ref={setR(roots, 8)}>
        <group position={[0, TOP + 0.55, 0]}>
          {[-0.9, 0.9].map((x) => <mesh key={x} material={mats.fixture} position={[x, -0.4, 0]}><boxGeometry args={[0.2, 0.3, 0.4]} /></mesh>)}
          <group ref={setR(turn, 8)}>
            <mesh geometry={geos.chassis} material={mats.chassis} />
            {[-1.15, -0.6, 0.6, 1.15].map((x) => (
              <mesh key={x} material={mats.dark} position={[x, 0.12, 0.107]}><circleGeometry args={[0.05, 24]} /></mesh>
            ))}
            {decal(8, 1.6, 0.3, [0, -0.06, 0.107])}
          </group>
        </group>
      </group>

      {/* 10. Reactor Core (original concept piece) */}
      <group ref={setR(roots, 9)}>
        <group position={[0, TOP + 1.05, 0]}>
          <mesh material={mats.fixture} position={[0, -0.98, 0]}><boxGeometry args={[0.9, 0.1, 0.6]} /></mesh>
          <mesh material={mats.joint} position={[0, -0.62, -0.1]}><boxGeometry args={[0.14, 0.6, 0.14]} /></mesh>
          <group ref={setR(turn, 9)}>
            <mesh material={mats.hot} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.72, 0.72, 0.22, 96]} /></mesh>
            <mesh material={mats.steel} position={[0, 0, 0.115]}><torusGeometry args={[0.66, 0.045, 16, 96]} /></mesh>
            {Array.from({ length: 10 }, (_, n) => {
              const ang = (n / 10) * Math.PI * 2;
              return (
                <group key={n} position={[Math.cos(ang) * 0.46, Math.sin(ang) * 0.46, 0.17]} rotation={[0, 0, ang]}>
                  <mesh geometry={geos.coilBlock} material={mats.joint} />
                  {[-0.05, 0, 0.05].map((o) => <mesh key={o} geometry={geos.winding} material={mats.coilWire} position={[o, 0, 0]} rotation={[0, Math.PI / 2, 0]} />)}
                </group>
              );
            })}
            <mesh material={mats.glowRing} position={[0, 0, 0.2]}><torusGeometry args={[0.27, 0.03, 16, 64]} /></mesh>
            <mesh material={mats.steel} position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.22, 0.22, 0.12, 64]} /></mesh>
            <mesh material={mats.glow} position={[0, 0, 0.225]}><circleGeometry args={[0.17, 64]} /></mesh>
            <pointLight position={[0, 0, 0.6]} intensity={4} color="#7fd7ff" distance={3} />
            {/* steel ID plaque under the core */}
            <mesh material={mats.steel} position={[0, -0.86, 0.13]}><boxGeometry args={[0.92, 0.24, 0.02]} /></mesh>
            {decal(9, 0.88, 0.22, [0, -0.86, 0.1415])}
          </group>
        </group>
      </group>

<LaserMachine position={[0, 2.38, 1.25]} scale={0.75} reach={3.2} drop={5.8} armAngle={i % 2 ? 0.8 : -0.8} />
      <pointLight position={[1.5, 2.2, 2.6]} intensity={9} color="#ffffff" distance={9} />
      <pointLight position={[-2.6, 1, 1]} intensity={6} color={PAL.violet} distance={8} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} normal={[0, 0.3, 1]} count={300} />
    </group>
  );
}

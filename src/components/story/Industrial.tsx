"use client";
// Factory-floor library: realistic heavy-industry parts (steel plant + automotive) on a
// steel fixture next to an industrial robot arm. Each part gets traceability marks
// (heat numbers, VIN / engine numbers, DataMatrix) laser-marked onto a face.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Beam, Engraver, Holo, PAL, Sparks, type Op } from "../three/kit";
import { local, smooth, type StoryState } from "./store";
import { sound } from "@/lib/sound";

const TOP = -0.69; // fixture top surface
const ENGRAVE_SECONDS = 3;
const RISE = 0.85;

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
      const e = new Engraver(256, { bg: null, mark: "#f6f6f4", glow: "rgba(255,150,70,.95)", aspect: p.aspect });
      e.setOps(p.ops);
      return e;
    });
  }, []);

  const res = useMemo(() => {
    if (!engravers.length) return null;
    const coilTex = coilFaceTexture();
    const hazard = hazardTexture();
    hazard.wrapS = THREE.RepeatWrapping;
    hazard.repeat.set(3, 1);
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
  const S = useRef({ last: -1, start: -1, angle: 0, boost: 0 });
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
    const k = s.machine;
    const st8 = S.current;
    if (inView && k !== st8.last) {
      if (st8.last >= 0) sound?.whoosh();
      st8.last = k;
      st8.boost = 7;
      st8.start = now + RISE + 0.2;
    }
    const el = st8.start < 0 ? -1 : now - st8.start;
    const prog = el < 0 ? 0 : smooth(el / ENGRAVE_SECONDS);
    const firing = el > 0 && el < ENGRAVE_SECONDS ? 1 : 0;
    on.current += (firing - on.current) * 0.25;
    s.laser[i] = inView ? on.current : 0;
    const head = engravers[k].draw(prog);
    const [u, v] = head ?? engravers[k].head;

    // parts turn to face the laser while marking, and drift gently otherwise
    const target = firing ? 0 : Math.sin(now * 0.4) * 0.45;
    st8.angle += (target - st8.angle) * (firing ? 0.12 : 0.04);
    st8.boost *= Math.pow(0.05, dt);

    PARTS.forEach((_, j) => {
      const g = roots.current[j];
      if (!g) return;
      const want = j === k ? 1 : 0;
      const cur = (g.userData.k as number | undefined) ?? want;
      const nk = want ? Math.min(1, cur + dt / RISE) : Math.max(0, cur - dt / 0.4);
      g.userData.k = nk;
      const e = smooth(nk);
      g.visible = nk > 0.001;
      g.scale.setScalar(Math.max(0.0001, e));
      g.position.y = (1 - e) * (want ? 1.4 : 1.0); // parts lower in from above, like a crane
      const tr = turn.current[j];
      if (tr && j === k) tr.rotation.y = st8.angle + st8.boost * 0.3;
    });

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
      <mesh material={mats.fixture} position={[0, TOP - 0.08, 0]}><boxGeometry args={[3.4, 0.16, 2]} /></mesh>
      {[-0.6, -0.2, 0.2, 0.6].map((z) => (
        <mesh key={z} material={mats.dark} position={[0, TOP + 0.001, z]}><boxGeometry args={[3.38, 0.002, 0.05]} /></mesh>
      ))}
      <mesh material={mats.hazard} position={[0, TOP - 0.08, 1.002]}><planeGeometry args={[3.4, 0.16]} /></mesh>
      <mesh material={mats.fixture} position={[0, TOP - 0.55, 0]}><boxGeometry args={[3, 0.8, 1.7]} /></mesh>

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

      {/* galvo head on the line */}
      <group position={[0, 2.4, 1.25]} scale={0.75}>
        <Holo edge={PAL.copper} fill={PAL.copperDeep} fillOpacity={0.12}><boxGeometry args={[0.5, 0.4, 0.5]} /></Holo>
        <Holo edge={PAL.copper} fill={PAL.copperDeep} position={[0, -0.3, 0]} fillOpacity={0.2}><cylinderGeometry args={[0.14, 0.12, 0.22, 32]} /></Holo>
        <Holo edge={PAL.copper} fill={PAL.copperDeep} position={[0.32, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.15, 20]} /></Holo>
      </group>
      <pointLight position={[1.5, 2.2, 2.6]} intensity={9} color="#fff1dc" distance={9} />
      <pointLight position={[-2.6, 1, 1]} intensity={6} color={PAL.copper} distance={8} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} normal={[0, 0.3, 1]} count={300} />
    </group>
  );
}

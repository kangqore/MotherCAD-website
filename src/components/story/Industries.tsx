"use client";
// "Built for industry": one realistic, laser-marked object per industry, scroll-driven.
// Workpieces sit on a tilted jig so the marks face the camera.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Beam, circlePath, Engraver, PAL, qrHatch, Sparks, type Op } from "../three/kit";
import LaserMachine, { LENS_Y } from "../three/LaserMachine";
import { damp, FireMeter, itemPresence, local, MarkPace, markTarget, type StoryState } from "./store";
import { sound } from "@/lib/sound";

type V2 = [number, number];
const GAP = 3.8;
const TILT = 0.62; // jig tilt toward the camera

const squash = (ops: Op[], x0: number, aspect: number): Op[] =>
  ops.map((o) => (o.kind === "path" ? { ...o, pts: o.pts.map(([x, y]) => [x0 + (x - x0) / aspect, y] as V2) } : o));
const T = (text: string, x: number, y: number, size: number, extra: Partial<Extract<Op, { kind: "text" }>> = {}): Op => ({ kind: "text", text, x, y, size, ...extra });

// spark plug profile (radius, y) along its axis
const PLUG: V2[] = [
  [0, -0.95], [0.05, -0.95], [0.05, -0.88], [0.13, -0.88], [0.13, -0.38], [0.24, -0.36], [0.24, 0.02], [0.2, 0.05],
  [0.2, 0.75], [0.17, 0.8], [0.17, 0.88], [0.2, 0.92], [0.17, 0.96], [0.2, 1.0], [0.17, 1.04], [0.12, 1.1], [0.07, 1.12], [0.07, 1.3], [0.1, 1.32], [0.1, 1.42], [0, 1.44],
];
const BAND = { y0: 0.12, y1: 0.7, r: 0.202 };
const BAND_ASPECT = (2 * Math.PI * BAND.r) / (BAND.y1 - BAND.y0);

type Item = { aspect: number; mark: string; light: boolean; beam?: string; ops: Op[] };
const ITEMS: Item[] = [
  { aspect: BAND_ASPECT, mark: "#1d2030", light: false, ops: [
    T("MOTHERCAD", 0.04, 0.3, 0.2), T("CDC26 · 0.8 mm", 0.04, 0.58, 0.13), T("IRIDIUM · 2604", 0.04, 0.8, 0.11),
    T("MOTHERCAD", 0.54, 0.3, 0.2), T("CDC26 · 0.8 mm", 0.54, 0.58, 0.13), T("IRIDIUM · 2604", 0.54, 0.8, 0.11),
  ] },
  { aspect: 5.4, mark: "#16171b", light: false, ops: [
    ...squash(qrHatch(0.02, 0.1, 0.8, 21, 21), 0.02, 5.4),
    T("UDI (01) 08901234567892", 0.21, 0.32, 0.26), T("(17) 281231   (10) LOT 26A", 0.21, 0.72, 0.22),
  ] },
  { aspect: 1, mark: "#e9e9ee", light: true, ops: [
    { kind: "path", pts: circlePath(0.16, 0.16, 0.05, 40), width: 0.03 },
    T("MOTHERCAD", 0.5, 0.32, 0.16, { align: "center" }), T("CDC-MCU", 0.5, 0.52, 0.12, { align: "center" }), T("2604 · A7", 0.5, 0.7, 0.11, { align: "center" }),
  ] },
  { aspect: 1, mark: "#26282e", light: false, ops: [
    { kind: "path", pts: circlePath(0.5, 0.5, 0.45, 160), width: 0.014 },
    { kind: "path", pts: circlePath(0.5, 0.5, 0.41, 160), width: 0.005 },
    T("MOTHERCAD", 0.5, 0.3, 0.12, { align: "center" }), T("AUTOMATIC · 21 JEWELS", 0.5, 0.45, 0.05, { align: "center" }),
    T("SAPPHIRE · 10 ATM", 0.5, 0.56, 0.05, { align: "center" }), T("No. 0417", 0.5, 0.7, 0.08, { align: "center" }),
  ] },
  { aspect: 1.8, mark: "#ffffff", light: true, beam: PAL.magenta, ops: [
    T("MOTHERCAD", 0.5, 0.36, 0.3, { align: "center" }), { kind: "path", pts: [[0.2, 0.58], [0.8, 0.58]], width: 0.012 }, T("SUITE 1104 · LEVEL 11", 0.5, 0.74, 0.1, { align: "center" }),
  ] },
];

function gearShape() {
  const sh = new THREE.Shape();
  const t = 40;
  for (let k = 0; k <= t * 4; k++) {
    const a = (k / (t * 4)) * Math.PI * 2;
    const r = k % 4 === 1 || k % 4 === 2 ? 0.95 : 0.88;
    if (k) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(r, 0);
  }
  return sh;
}

export function IndustriesScene({ s, i }: { s: StoryState; i: number }) {
  const engs = useMemo(() => {
    if (typeof document === "undefined") return [];
    return ITEMS.map((it, k) => {
      const e = new Engraver(512, { bg: k === 0 ? "#f1efe9" : null, mark: it.mark, glow: "rgba(140,189,255,.95)", aspect: it.aspect });
      if (k === 0) e.texture.wrapS = THREE.RepeatWrapping;
      e.setOps(it.ops);
      return e;
    });
  }, []);

  const R = useMemo(() => {
    if (!engs.length) return null;
    const M = {
      jig: new THREE.MeshPhysicalMaterial({ color: "#1a1b20", metalness: 0.6, roughness: 0.45, clearcoat: 0.3 }),
      slat: new THREE.MeshStandardMaterial({ color: "#9a9ea6", metalness: 1, roughness: 0.4 }),
      ceramic: new THREE.MeshPhysicalMaterial({ color: "#f1efe9", roughness: 0.35, clearcoat: 0.6 }),
      band: new THREE.MeshPhysicalMaterial({ map: engs[0].texture, roughness: 0.35, clearcoat: 0.6 }),
      steel: new THREE.MeshStandardMaterial({ color: "#c6cad0", metalness: 1, roughness: 0.28 }),
      zinc: new THREE.MeshStandardMaterial({ color: "#d9d3b8", metalness: 1, roughness: 0.35 }),
      blade: new THREE.MeshStandardMaterial({ color: "#e6e9ee", metalness: 1, roughness: 0.12 }),
      pcb: new THREE.MeshStandardMaterial({ color: "#0e5a36", roughness: 0.5 }),
      mask: new THREE.MeshStandardMaterial({ color: "#0b4a2c", roughness: 0.45 }),
      chip: new THREE.MeshStandardMaterial({ color: "#16171a", roughness: 0.55, metalness: 0.2 }),
      pad: new THREE.MeshStandardMaterial({ color: "#e3b55d", metalness: 1, roughness: 0.3 }),
      cap: new THREE.MeshStandardMaterial({ color: "#c9b48a", roughness: 0.5 }),
      watch: new THREE.MeshPhysicalMaterial({ color: "#d7dade", metalness: 1, roughness: 0.18, clearcoat: 0.4 }),
      acrylic: new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.04, ior: 1.49, transparent: true, opacity: 0.22 }),
      decals: engs.map((e, k) => (k === 0 ? null : new THREE.MeshStandardMaterial({
        map: e.texture, transparent: true, alphaTest: 0.15, roughness: 0.75, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2,
        emissive: "#ffffff", emissiveMap: e.heat, emissiveIntensity: 2.6,
        depthWrite: !ITEMS[k].light,
      }))),
    };
    const G = {
      plug: new THREE.LatheGeometry(PLUG.map(([r, y]) => new THREE.Vector2(r, y)), 64),
      band: new THREE.LatheGeometry([new THREE.Vector2(BAND.r, BAND.y0), new THREE.Vector2(BAND.r, BAND.y1)], 96, -Math.PI / 2, Math.PI * 2),
      gear: new THREE.ExtrudeGeometry(gearShape(), { depth: 0.05, bevelEnabled: false }),
      threads: Array.from({ length: 9 }, (_, k) => k).map(() => new THREE.TorusGeometry(0.13, 0.012, 6, 32)),
    };
    return { M, G };
  }, [engs]);
  useEffect(() => () => {
    engs.forEach((e) => e.dispose());
    if (!R) return;
    Object.values(R.M).flat().forEach((m) => (m as THREE.Material | null)?.dispose());
    Object.values(R.G).flat().forEach((g) => (g as THREE.BufferGeometry).dispose());
  }, [engs, R]);

  const roots = useRef<(THREE.Group | null)[]>([]);
  const decal = useRef<(THREE.Mesh | null)[]>([]);
  const plugSpin = useRef<THREE.Group>(null);
  const sceneRoot = useRef<THREE.Group>(null);
  const sm = useRef(0.2);
  const lastK = useRef(-1);
  const spin = useRef(0);
  const fire = useMemo(() => new FireMeter(), []);
  const paces = useMemo(() => ITEMS.map(() => new MarkPace()), []);
  const on = useRef(0);
  const a = useMemo(() => new THREE.Vector3(0, 1.6 + LENS_Y, 0), []); // lens exit
  const b = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dtRaw) => {
    if (!R || !sceneRoot.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    sm.current = damp(sm.current, s.lib.industry, 10, Math.min(dtRaw, 0.25));
    const f = sm.current;
    const k = Math.max(0, Math.min(ITEMS.length - 1, Math.floor(f)));
    if (inView && k !== lastK.current) { if (lastK.current >= 0) sound?.whoosh(); lastK.current = k; }
    let head: [number, number] | null = null;
    ITEMS.forEach((_, j) => {
      if (Math.abs(j + 0.5 - f) > 1.3) return;
      const h = engs[j].draw(paces[j].update(markTarget(f, j), dt));
      if (j === k) head = h ?? null;
    });
    const prog = paces[k].value;
    on.current = fire.update(prog, dt);
    s.laser[i] = inView ? on.current : 0;
    const hd = head as [number, number] | null;

    // spark plug turns so the column being marked faces straight up, into the laser.
    // The band starts at phi = -π/2 (local -x); the plug lies with local +x pointing up, so turn by π - u·2π.
    if (k === 0 && hd && prog > 0.001 && prog < 0.999) {
      let target = Math.PI - hd[0] * Math.PI * 2;
      while (target - spin.current > Math.PI) target -= Math.PI * 2;
      while (target - spin.current < -Math.PI) target += Math.PI * 2;
      spin.current = damp(spin.current, target, 28, dt);
    } else spin.current += dt * 0.25;
    if (plugSpin.current) plugSpin.current.rotation.y = spin.current;

    ITEMS.forEach((_, j) => {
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

    if (hd) {
      if (k === 0 && plugSpin.current?.parent) {
        // on the band column being drawn (lathe starts at phi = −π/2), at the plug's actual rotation
        const y = BAND.y1 - hd[1] * (BAND.y1 - BAND.y0);
        const phi = -Math.PI / 2 + hd[0] * Math.PI * 2;
        plugSpin.current.updateWorldMatrix(true, false);
        b.copy(sceneRoot.current.worldToLocal(plugSpin.current.localToWorld(new THREE.Vector3(Math.sin(phi) * (BAND.r + 0.004), y, Math.cos(phi) * (BAND.r + 0.004)))));
      } else if (decal.current[k]) {
        b.copy(sceneRoot.current.worldToLocal(decal.current[k]!.localToWorld(new THREE.Vector3(hd[0] - 0.5, 0.5 - hd[1], 0.002))));
      }
    }
  });

  if (!R) return null;
  const { M, G } = R;
  const setRoot = (j: number) => (g: THREE.Group | null) => { roots.current[j] = g; };
  const setDecal = (j: number) => (m: THREE.Mesh | null) => { decal.current[j] = m; };
  const top = (j: number, w: number, h: number, y: number, x = 0, z = 0) => (
    <mesh ref={setDecal(j)} material={M.decals[j]!} position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[w, h, 1]} renderOrder={2}><planeGeometry args={[1, 1]} /></mesh>
  );
  // every workpiece sits on its own tilted jig
  const jig = (children: React.ReactNode) => (
    <group position={[0, 0.25, 0.1]} rotation={[TILT, 0, 0]}>
      <RoundedBox args={[2.3, 0.08, 1.5]} radius={0.03} position={[0, -0.08, 0]} material={M.jig} />
      {children}
    </group>
  );

  return (
    <group ref={sceneRoot}>
      <mesh material={M.jig} position={[0, -0.32, 0]}><boxGeometry args={[14, 0.1, 2.4]} /></mesh>
      {Array.from({ length: 9 }, (_, k) => <mesh key={k} material={M.slat} position={[0, -0.26, -1 + k * 0.25]}><boxGeometry args={[14, 0.03, 0.04]} /></mesh>)}

      {/* 1. Automotive: spark plug, ceramic insulator marked all the way round */}
      <group ref={setRoot(0)}>
        {jig(
          <>
            {[-0.7, 0.75].map((x) => <mesh key={x} material={M.jig} position={[x, 0.02, 0]}><boxGeometry args={[0.18, 0.12, 0.4]} /></mesh>)}
            <group position={[0.05, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
              <group ref={plugSpin}>
                <mesh geometry={G.plug} material={M.ceramic} />
                <mesh geometry={G.band} material={M.band} />
                <mesh material={M.zinc} position={[0, -0.17, 0]}><cylinderGeometry args={[0.26, 0.26, 0.36, 6]} /></mesh>
                <mesh material={M.zinc} position={[0, -0.63, 0]}><cylinderGeometry args={[0.13, 0.13, 0.5, 32]} /></mesh>
                {G.threads.map((g, n) => <mesh key={n} geometry={g} material={M.steel} position={[0, -0.86 + n * 0.055, 0]} rotation={[Math.PI / 2, 0, 0]} />)}
                <mesh material={M.steel} position={[0, -0.92, 0.06]}><boxGeometry args={[0.05, 0.08, 0.14]} /></mesh>
                <mesh material={M.steel} position={[0, 1.37, 0]}><cylinderGeometry args={[0.1, 0.1, 0.1, 24]} /></mesh>
              </group>
            </group>
          </>,
        )}
      </group>

      {/* 2. Medical: scalpel handle with UDI */}
      <group ref={setRoot(1)}>
        {jig(
          <group scale={1.3} position={[-0.1, 0, 0]}>
            <RoundedBox args={[1.5, 0.06, 0.3]} radius={0.025} position={[-0.15, 0.02, 0]} material={M.steel} />
            {Array.from({ length: 6 }, (_, n) => <mesh key={n} material={M.blade} position={[-0.75 + n * 0.035, 0.052, 0]}><boxGeometry args={[0.012, 0.004, 0.26]} /></mesh>)}
            <mesh material={M.blade} position={[0.77, 0.02, 0.02]}>
              <extrudeGeometry args={[(() => { const sh = new THREE.Shape(); sh.moveTo(0, -0.1); sh.lineTo(0.5, -0.12); sh.quadraticCurveTo(0.68, -0.06, 0.62, 0.1); sh.lineTo(0, 0.12); sh.closePath(); return sh; })(), { depth: 0.012, bevelEnabled: false }]} />
            </mesh>
            {top(1, 1.08, 0.2, 0.051, -0.12)}
          </group>,
        )}
      </group>

      {/* 3. Electronics: PCB with a marked microcontroller */}
      <group ref={setRoot(2)}>
        {jig(
          <>
            <mesh material={M.pcb} position={[0, 0.0, 0]}><boxGeometry args={[1.9, 0.05, 1.25]} /></mesh>
            <mesh material={M.mask} position={[0, 0.026, 0]}><boxGeometry args={[1.86, 0.002, 1.21]} /></mesh>
            <mesh material={M.chip} position={[-0.1, 0.07, 0]}><boxGeometry args={[0.62, 0.08, 0.62]} /></mesh>
            {Array.from({ length: 12 }, (_, n) => (
              <group key={n}>
                {[-1, 1].map((d) => <mesh key={d} material={M.pad} position={[-0.37 + n * 0.048, 0.03, d * 0.34]}><boxGeometry args={[0.022, 0.012, 0.08]} /></mesh>)}
                {[-1, 1].map((d) => <mesh key={`v${d}`} material={M.pad} position={[-0.1 + d * 0.34, 0.03, -0.27 + n * 0.048]}><boxGeometry args={[0.08, 0.012, 0.022]} /></mesh>)}
              </group>
            ))}
            {[[0.6, -0.35], [0.6, -0.05], [0.6, 0.25], [-0.72, 0.4]].map(([x, z], n) => <mesh key={n} material={M.cap} position={[x, 0.05, z]}><boxGeometry args={[0.14, 0.05, 0.08]} /></mesh>)}
            <mesh material={M.chip} position={[0.62, 0.06, 0.48]}><boxGeometry args={[0.3, 0.06, 0.18]} /></mesh>
            {Array.from({ length: 10 }, (_, n) => <mesh key={`e${n}`} material={M.pad} position={[-0.86 + n * 0.06, 0.03, -0.56]}><boxGeometry args={[0.035, 0.01, 0.07]} /></mesh>)}
            {top(2, 0.56, 0.56, 0.111, -0.1)}
          </>,
        )}
      </group>

      {/* 4. Jewellery & watches: stainless watch case back */}
      <group ref={setRoot(3)}>
        {jig(
          <>
            <mesh material={M.watch} position={[0, 0.05, 0]}><cylinderGeometry args={[0.66, 0.68, 0.1, 96]} /></mesh>
            <mesh material={M.watch} position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.6, 0.03, 12, 96]} /></mesh>
            <mesh geometry={G.gear} material={M.steel} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.75} />
            {[0, 1, 2, 3].map((n) => { const ang = (n / 4) * Math.PI * 2 + Math.PI / 4; return <mesh key={n} material={M.chip} position={[Math.cos(ang) * 0.52, 0.101, Math.sin(ang) * 0.52]}><cylinderGeometry args={[0.03, 0.03, 0.004, 16]} /></mesh>; })}
            {top(3, 1.0, 1.0, 0.1015)}
          </>,
        )}
      </group>

      {/* 5. Signage: clear acrylic sign with frosted engraving */}
      <group ref={setRoot(4)}>
        {jig(
          <>
            <mesh material={M.acrylic} position={[0, 0.04, 0]}><boxGeometry args={[1.9, 0.07, 1.05]} /></mesh>
            {[[-0.82, -0.4], [0.82, -0.4], [-0.82, 0.4], [0.82, 0.4]].map(([x, z], n) => <mesh key={n} material={M.steel} position={[x, 0.09, z]}><cylinderGeometry args={[0.045, 0.045, 0.04, 20]} /></mesh>)}
            {top(4, 1.62, 0.9, 0.0765)}
          </>,
        )}
      </group>

      <LaserMachine position={[0, 1.6, 0]} reach={1.3} drop={2.15} armAngle={i % 2 ? 0.8 : -0.8} />
      <pointLight position={[1.4, 2.4, 2.8]} intensity={10} color="#ffffff" distance={9} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} count={220} normal={[0, 1, 0.25]} />
    </group>
  );
}

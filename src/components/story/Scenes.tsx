"use client";
// The six cinematic scenes. Each lives at its own "station" along X; the camera flies between them.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Beam, circlePath, Engraver, Holo, Label, PAL, qrHatch, Sparks, glowTexture, type Op } from "../three/kit";
import { local, smooth, type StoryState } from "./store";

type P = { s: StoryState; i: number };
const COP = { edge: PAL.copper, fill: PAL.copperDeep };

/* Shared: floating galvo head (copper hologram). Lens tip sits at local y = -0.42 */
function GalvoHead({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      <Holo {...COP} fillOpacity={0.12}><boxGeometry args={[0.5, 0.4, 0.5]} /></Holo>
      <Holo {...COP} position={[0.32, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.15, 20]} /></Holo>
      <Holo {...COP} position={[0, 0.05, -0.32]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.15, 20]} /></Holo>
      <Holo {...COP} position={[0, -0.3, 0]} fillOpacity={0.2}><cylinderGeometry args={[0.14, 0.12, 0.22, 32]} /></Holo>
      <Holo {...COP} position={[0, 0.45, 0]}><cylinderGeometry args={[0.03, 0.03, 0.5, 8]} /></Holo>
      <mesh position={[0, -0.415, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.1, 32]} />
        <meshBasicMaterial color={PAL.magenta} transparent opacity={0.55} toneMapped={false} />
      </mesh>
    </group>
  );
}

function useEngraver(ops: Op[], size = 1024, opts: ConstructorParameters<typeof Engraver>[1] = {}) {
  const e = useMemo(() => {
    if (typeof document === "undefined") return null;
    const en = new Engraver(size, opts);
    en.setOps(ops);
    return en;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => e?.texture.dispose(), [e]);
  return e;
}

const metal = (color: string, rough = 0.42, metalness = 0.85) => (
  <meshStandardMaterial color={color} roughness={rough} metalness={metalness} />
);

/* ================================================================ */
/* 1. Flat marking: QR + logo on a steel plate                       */
/* ================================================================ */
export function MarkScene({ s, i }: P) {
  const eng = useEngraver(
    [
      { kind: "path", pts: circlePath(0.5, 0.5, 0.45, 160), width: 0.008 },
      ...qrHatch(0.16, 0.26, 0.32, 21, 5),
      { kind: "text", text: "CADCOM", x: 0.53, y: 0.36, size: 0.09 },
      { kind: "text", text: "LOT 26-11", x: 0.53, y: 0.49, size: 0.05 },
      { kind: "text", text: "FIBER 1064", x: 0.53, y: 0.58, size: 0.05 },
      { kind: "path", pts: [[0.53, 0.66], [0.84, 0.66]], width: 0.004 },
    ],
    1024,
    { bg: "#26282e", mark: "#f4f4f7" },
  );
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const on = useRef(0);
  const plate = useRef<THREE.Group>(null);
  const mroot = useRef<THREE.Group>(null);
  const SZ = 1.6;

  useFrame((st) => {
    const t = local(s, i);
    const prog = smooth((t - 0.08) / 0.72);
    const firing = t > 0.08 && t < 0.8 ? 1 : 0;
    on.current += (firing - on.current) * 0.2;
    s.laser[i] = on.current;
    const head = eng?.draw(prog);
    const [u, v] = head ?? eng?.head ?? [0.5, 0.5];
    if (plate.current) plate.current.rotation.y = -0.5 + Math.sin(st.clock.elapsedTime * 0.2) * 0.05 + t * 0.35;
    a.set(0, 1.18, 0);
    const local3 = new THREE.Vector3((u - 0.5) * SZ, 0.031, (v - 0.5) * SZ);
    if (plate.current && mroot.current) {
      b.copy(mroot.current.worldToLocal(plate.current.localToWorld(local3)));
      a.copy(mroot.current.worldToLocal(plate.current.localToWorld(new THREE.Vector3(0, 1.18, 0))));
    }
  });

  return (
    <group ref={mroot}>
      <group ref={plate} rotation={[0.0, -0.5, 0]}>
        <mesh position={[0, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[SZ, 0.06, SZ]} />
          {metal("#454850", 0.45)}
        </mesh>
        {eng && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.031, 0]}>
            <planeGeometry args={[SZ, SZ]} />
            <meshStandardMaterial map={eng.texture} roughness={0.4} metalness={0.45} emissive="#ffffff" emissiveMap={eng.texture} emissiveIntensity={0.42} />
          </mesh>
        )}
        <group position={[0, 1.6, 0]}>
          <GalvoHead scale={1} />
        </group>
        {/* honeycomb-ish bed lines */}
        {Array.from({ length: 9 }, (_, k) => (
          <Holo key={k} {...COP} position={[0, -0.12, (k - 4) * 0.32]} fillOpacity={0.02}><boxGeometry args={[3, 0.02, 0.02]} /></Holo>
        ))}
      </group>
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} />
    </group>
  );
}

/* ================================================================ */
/* 2. Rotary: a cylinder spins under the beam as the band wraps      */
/* ================================================================ */
export function RotaryScene({ s, i }: P) {
  const wave: [number, number][] = Array.from({ length: 200 }, (_, k) => {
    const x = 0.01 + (k / 199) * 0.98;
    return [x, 0.55 + Math.sin(x * Math.PI * 14) * 0.08 * Math.sin(x * Math.PI * 3)];
  });
  const eng = useEngraver(
    [
      { kind: "text", text: "CADCOM · ROTARY · 360° · SEAMLESS · FIBER · UV · CO₂ · CADCOM · ROTARY · 360° ·", x: 0.01, y: 0.27, size: 0.075 },
      { kind: "path", pts: wave, width: 0.012 },
      { kind: "path", pts: [[0.01, 0.75], [0.99, 0.75]], width: 0.006 },
      { kind: "text", text: "PRECISION THAT COMES FULL CIRCLE  ·  PRECISION THAT COMES FULL CIRCLE", x: 0.01, y: 0.85, size: 0.06 },
    ],
    512,
    { bg: "#141417", mark: "#e9e9ee", aspect: 3.2 },
  );
  const spin = useRef<THREE.Group>(null);
  const phi = useRef(0);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const on = useRef(0);
  const R = 0.55,
    Hh = 2.2;
  const root = useRef<THREE.Group>(null);

  useFrame(() => {
    const t = local(s, i);
    const prog = smooth((t - 0.06) / 0.78);
    const firing = t > 0.06 && t < 0.84 ? 1 : 0;
    on.current += (firing - on.current) * 0.2;
    s.laser[i] = on.current;
    const head = eng?.draw(prog);
    const [u, v] = head ?? eng?.head ?? [0, 0.5];
    // bring the column being engraved to the top of the cylinder
    let target = u * Math.PI * 2 - Math.PI / 2;
    while (target - phi.current > Math.PI) target -= Math.PI * 2;
    while (target - phi.current < -Math.PI) target += Math.PI * 2;
    phi.current += (target - phi.current) * 0.18;
    if (spin.current) spin.current.rotation.x = phi.current;
    const Y = (0.5 - v) * Hh;
    b.set(-Y, R + 0.005, 0);
    a.set(-Y * 0.6, 1.55, 0);
  });

  return (
    <group ref={root} rotation={[0.25, -0.45, 0.12]}>
      <group ref={spin}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[R, R, Hh, 96, 1, true]} />
          {eng ? <meshStandardMaterial map={eng.texture} roughness={0.5} metalness={0.5} emissive="#fff" emissiveMap={eng.texture} emissiveIntensity={0.15} side={THREE.DoubleSide} /> : metal("#222")}
        </mesh>
        {[-1, 1].map((d) => (
          <mesh key={d} position={[(d * Hh) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[R * 1.01, R * 1.01, 0.04, 96]} />
            {metal("#3a3c42", 0.3)}
          </mesh>
        ))}
      </group>
      {/* rotary chuck + motor (copper hologram) */}
      <group position={[Hh / 2 + 0.35, 0, 0]}>
        <Holo {...COP} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.45, 0.45, 0.25, 40]} /></Holo>
        <Holo {...COP} position={[0.45, 0, 0]}><boxGeometry args={[0.6, 0.7, 0.7]} /></Holo>
        <Holo {...COP} position={[0.2, -0.75, 0]}><boxGeometry args={[1.4, 0.08, 1.2]} /></Holo>
      </group>
      <Holo {...COP} position={[-Hh / 2 - 0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.25, 0.3, 24]} /></Holo>
      <group position={[0, 1.97, 0]}><GalvoHead scale={0.9} /></group>
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} />
    </group>
  );
}

/* ================================================================ */
/* 3. Jewellery: engrave a typed name onto a ring                    */
/* ================================================================ */
export function RingScene({ s, i }: P) {
  const eng = useMemo(() => {
    if (typeof document === "undefined") return null;
    const e = new Engraver(256, { bg: "#d8b273", mark: "#3a1f08", glow: "rgba(255,170,90,.9)", aspect: 8 });
    e.texture.wrapS = e.texture.wrapT = THREE.RepeatWrapping;
    e.texture.offset.set(0, 0.36); // engraving band sits on the outer-front face, facing the camera
    return e;
  }, []);
  const lastName = useRef("");
  const ring = useRef<THREE.Group>(null);
  const psi = useRef(0);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const on = useRef(0);
  const R = 0.85,
    r = 0.2;
  const rroot = useRef<THREE.Group>(null);

  useFrame((st) => {
    if (!eng) return;
    const name = (s.name || "Cadcom").slice(0, 18);
    if (name !== lastName.current) {
      lastName.current = name;
      eng.setOps([
        { kind: "text", text: `✦ ${name} ✦`, x: 0.5, y: 0.5, size: 0.5, font: `italic 600 ${0.5 * 256}px Georgia, serif`, align: "center" },
      ]);
    }
    const t = local(s, i);
    const sinceType = (performance.now() - s.nameStamp) / 2600;
    // engrave by scroll on first view; replay over 2.6s whenever a new name is submitted
    const prog = s.nameStamp > 0 && sinceType < 1.15 ? smooth(sinceType) : smooth((t - 0.1) / 0.55);
    const firing = (s.nameStamp > 0 && sinceType < 1) || (t > 0.1 && t < 0.65 && !(s.nameStamp > 0)) ? 1 : 0;
    on.current += (firing - on.current) * 0.2;
    s.laser[i] = on.current;
    const head = eng.draw(prog);
    const u = head ? head[0] : eng.done ? 0.5 : 0.35;
    // rotate the ring so the glyph being engraved is at the top
    const target = Math.PI / 2 - u * Math.PI * 2 - Math.PI;
    psi.current += (target - psi.current) * 0.15;
    if (ring.current) {
      ring.current.rotation.z = psi.current;
      ring.current.parent!.rotation.y = Math.sin(st.clock.elapsedTime * 0.4) * 0.25;
    }
    if (ring.current?.parent && rroot.current) {
      b.copy(rroot.current.worldToLocal(ring.current.parent.localToWorld(new THREE.Vector3(0, R + r + 0.004, 0))));
      a.copy(rroot.current.worldToLocal(ring.current.parent.localToWorld(new THREE.Vector3(0, 2.0, 0))));
    }
  });

  return (
    <group ref={rroot}>
      <group rotation={[0.42, 0, 0]}>
        <group ref={ring}>
          <mesh>
            <torusGeometry args={[R, r, 64, 256]} />
            {eng ? (
              <meshStandardMaterial map={eng.texture} metalness={0.75} roughness={0.32} color="#ffe2b0" emissive="#3a220a" emissiveIntensity={0.1} />
            ) : (
              metal("#d4a35a", 0.3, 1)
            )}
          </mesh>
          {/* inner comfort band */}
          <mesh>
            <torusGeometry args={[R - r * 0.55, r * 0.5, 32, 200]} />
            {metal("#b8854a", 0.25, 1)}
          </mesh>
        </group>
        <group position={[0, 2.15, 0]}><GalvoHead scale={0.8} /></group>
      </group>
      <pointLight position={[2, 2, 3]} intensity={9} color="#ffd9a8" />
      <pointLight position={[-2.5, -1, 2]} intensity={2} color={PAL.magenta} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.yellow} count={240} />
    </group>
  );
}

/* ================================================================ */
/* 4. Serial & batch: tags ride a conveyor, each marked SN+1         */
/* ================================================================ */
function makeTag(n: number) {
  const e = new Engraver(256, { bg: "#2b2d33", mark: "#f0f0f3", aspect: 2 });
  e.setOps([
    { kind: "text", text: `SN-${n}`, x: 0.5, y: 0.38, size: 0.3, align: "center" },
    ...qrHatch(0.38, 0.62, 0.24, 11, n).slice(0, 26).map((o) => o),
  ]);
  return e;
}
export function SerialScene({ s, i }: P) {
  const COUNT = 6,
    GAP = 1.15;
  const tags = useMemo(() => (typeof document === "undefined" ? [] : Array.from({ length: COUNT }, (_, k) => makeTag(1001 + k))), []);
  const serials = useRef(Array.from({ length: COUNT }, (_, k) => 1001 + k));
  const meshes = useRef<(THREE.Group | null)[]>([]);
  const travel = useRef(0);
  const a = useMemo(() => new THREE.Vector3(0, 1.45, 0), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const on = useRef(0);
  const root = useRef<THREE.Group>(null);
  const next = useRef(1001 + COUNT);
  useEffect(() => () => tags.forEach((t) => t.texture.dispose()), [tags]);

  useFrame((_, dt) => {
    const t = local(s, i);
    const active = t > 0.02 && t < 0.98;
    travel.current += Math.min(dt, 0.05) * (active ? 0.55 : 0.15);
    let firing = 0;
    const span = COUNT * GAP;
    for (let k = 0; k < COUNT; k++) {
      let x = ((k * GAP + travel.current) % span) - span / 2;
      const g = meshes.current[k];
      const tag = tags[k];
      if (!g || !tag) continue;
      // wrapped around → new serial
      const prevX = g.userData.x as number | undefined;
      if (prevX !== undefined && x < prevX - span / 2) {
        serials.current[k] = next.current++;
        tag.setOps([
          { kind: "text", text: `SN-${serials.current[k]}`, x: 0.5, y: 0.38, size: 0.3, align: "center" },
          ...qrHatch(0.38, 0.62, 0.24, 11, serials.current[k]).slice(0, 26),
        ]);
      }
      g.userData.x = x;
      g.position.x = x;
      const p = (x + 0.45) / 0.9; // under the beam between -0.45..0.45
      const head = tag.draw(x < -0.45 ? 0 : p);
      if (head && p > 0 && p < 1 && root.current) {
        firing = 1;
        b.set(x + (head[0] - 0.5) * 0.8, 0.13, (head[1] - 0.5) * 0.4);
      }
      x = 0;
    }
    a.set(0, 1.5, 0);
    on.current += (firing * (active ? 1 : 0.4) - on.current) * 0.3;
    s.laser[i] = on.current;
  });

  return (
    <group ref={root} rotation={[0.35, -0.35, 0]}>
      {/* conveyor */}
      <Holo {...COP} position={[0, -0.05, 0]} fillOpacity={0.06}><boxGeometry args={[7.2, 0.14, 0.9]} /></Holo>
      {Array.from({ length: 24 }, (_, k) => (
        <Holo key={k} {...COP} position={[-3.45 + k * 0.3, -0.13, 0]} rotation={[Math.PI / 2, 0, 0]} fillOpacity={0.05}><cylinderGeometry args={[0.06, 0.06, 0.88, 12]} /></Holo>
      ))}
      {tags.map((tag, k) => (
        <group key={k} ref={(g) => { meshes.current[k] = g; }} position={[0, 0.1, 0]}>
          <mesh>
            <boxGeometry args={[0.8, 0.05, 0.4]} />
            {metal("#33363d", 0.4)}
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.026, 0]}>
            <planeGeometry args={[0.8, 0.4]} />
            <meshStandardMaterial map={tag.texture} metalness={0.5} roughness={0.45} emissive="#fff" emissiveMap={tag.texture} emissiveIntensity={0.2} />
          </mesh>
        </group>
      ))}
      <group position={[0, 1.92, 0]}><GalvoHead scale={0.85} /></group>
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} count={220} />
    </group>
  );
}

/* ================================================================ */
/* 5. Industries: switchable hologram objects with a scan pass        */
/* ================================================================ */
function gearShape(teeth = 14, r1 = 0.75, r2 = 0.92, hole = 0.28) {
  const sh = new THREE.Shape();
  for (let k = 0; k < teeth * 2; k++) {
    const a0 = (k / (teeth * 2)) * Math.PI * 2;
    const a1 = ((k + 1) / (teeth * 2)) * Math.PI * 2;
    const r = k % 2 === 0 ? r2 : r1;
    if (k === 0) sh.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
    else sh.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    sh.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
  }
  const h = new THREE.Path();
  h.absarc(0, 0, hole, 0, Math.PI * 2, true);
  sh.holes.push(h);
  return sh;
}

export function IndustryScene({ s, i }: P) {
  const gear = useMemo(() => new THREE.ExtrudeGeometry(gearShape(), { depth: 0.22, bevelEnabled: false }), []);
  const objs = useRef<(THREE.Group | null)[]>([]);
  const sweep = useRef<THREE.Mesh>(null);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const on = useRef(0);
  const root = useRef<THREE.Group>(null);

  useFrame((st) => {
    const t = local(s, i);
    const since = (performance.now() - s.industryStamp) / 1400;
    objs.current.forEach((g, k) => {
      if (!g) return;
      const target = k === s.industry ? 1 : 0;
      const sc = g.scale.x + (target - g.scale.x) * 0.12;
      g.scale.setScalar(Math.max(0.0001, sc));
      g.visible = sc > 0.01;
      g.rotation.y = st.clock.elapsedTime * 0.35 + k;
    });
    // laser pass across the object after switching (and once on arrival)
    const pass = s.industryStamp > 0 && since < 1 ? since : t > 0.15 && t < 0.45 ? (t - 0.15) / 0.3 : -1;
    const firing = pass >= 0 && pass <= 1 ? 1 : 0;
    on.current += (firing - on.current) * 0.25;
    s.laser[i] = on.current;
    const x = -0.8 + Math.max(0, Math.min(1, pass)) * 1.6;
    if (sweep.current) {
      sweep.current.position.x = x;
      (sweep.current.material as THREE.MeshBasicMaterial).opacity = on.current * 0.5;
    }
    b.set(x, 0.15 + Math.sin(st.clock.elapsedTime * 30) * 0.25, 0.3);
    a.set(0, 1.76, 0);
  });

  const set = (k: number) => (g: THREE.Group | null) => {
    objs.current[k] = g;
  };
  return (
    <group ref={root}>
      {/* Automotive: gear */}
      <group ref={set(0)}>
        <Holo {...COP} position={[0, 0, -0.11]} fillOpacity={0.12}><primitive object={gear} attach="geometry" /></Holo>
      </group>
      {/* Medical: scalpel */}
      <group ref={set(1)} scale={0.0001}>
        <Holo {...COP} position={[0.35, 0, 0]}><boxGeometry args={[1.1, 0.18, 0.05]} /></Holo>
        <Holo {...COP} position={[-0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.8, 16]} /></Holo>
        <Holo {...COP} position={[1.05, 0.02, 0]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.35, 0.12, 0.03]} /></Holo>
      </group>
      {/* Electronics: PCB */}
      <group ref={set(2)} scale={0.0001}>
        <Holo {...COP} fillOpacity={0.15}><boxGeometry args={[1.8, 0.06, 1.2]} /></Holo>
        {[[-0.4, 0.2], [0.35, -0.2], [0.5, 0.3], [-0.5, -0.3]].map(([x, z], k) => (
          <Holo key={k} {...COP} position={[x, 0.08, z]} fillOpacity={0.3}><boxGeometry args={[k === 0 ? 0.5 : 0.25, 0.1, k === 0 ? 0.5 : 0.18]} /></Holo>
        ))}
      </group>
      {/* Jewellery: pendant */}
      <group ref={set(3)} scale={0.0001}>
        <Holo {...COP} rotation={[Math.PI / 2, 0, 0]} fillOpacity={0.15}><cylinderGeometry args={[0.7, 0.7, 0.08, 64]} /></Holo>
        <Holo {...COP} position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.12, 0.03, 12, 32]} /></Holo>
      </group>
      {/* Signage: acrylic sign on a stand */}
      <group ref={set(4)} scale={0.0001}>
        <Holo {...COP} fillOpacity={0.12}><boxGeometry args={[2, 1, 0.06]} /></Holo>
        <Holo {...COP} position={[0, -0.75, 0]}><boxGeometry args={[0.8, 0.5, 0.06]} /></Holo>
      </group>
      <mesh ref={sweep} position={[0, 0.2, 0.3]}>
        <planeGeometry args={[0.02, 2.2]} />
        <meshBasicMaterial color={PAL.magenta} transparent opacity={0} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <group position={[0, 2.1, 0]}><GalvoHead scale={0.8} /></group>
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} count={200} />
    </group>
  );
}

/* ================================================================ */
/* 6. Pipeline: Design → Motion engine → every laser                 */
/* ================================================================ */
const TARGETS = ["Fiber", "CO₂", "UV", "MOPA", "Rotary"];
export function PipelineScene({ s, i }: P) {
  const pulses = useRef<(THREE.Sprite | null)[]>([]);
  const root = useRef<THREE.Group>(null);
  const tex = useMemo(() => (typeof document === "undefined" ? null : glowTexture()), []);
  const lines = useMemo(() => {
    const out: [THREE.Vector3, THREE.Vector3][] = [[new THREE.Vector3(0, 1.4, 0), new THREE.Vector3(0, 0.45, 0)]];
    TARGETS.forEach((_, k) => out.push([new THREE.Vector3(0, 0.15, 0), new THREE.Vector3((k - 2) * 1.05, -0.9, 0)]));
    return out;
  }, []);

  useFrame((st) => {
    const t = local(s, i);
    s.laser[i] = 0;
    const time = st.clock.elapsedTime;
    pulses.current.forEach((p, k) => {
      if (!p) return;
      const [a, b] = lines[k % lines.length];
      const f = (time * 0.6 + k * 0.17) % 1;
      p.position.lerpVectors(a, b, f);
      const sc = 0.18 * Math.sin(f * Math.PI) * (0.4 + t);
      p.scale.set(sc, sc, sc);
    });
    if (root.current) root.current.rotation.y = Math.sin(time * 0.2) * 0.15;
  });

  return (
    <group ref={root}>
      <Holo {...COP} position={[0, 1.65, 0]} fillOpacity={0.12}><boxGeometry args={[1.9, 0.45, 0.4]} /></Holo>
      <Label text="Cadcom Design" width={1.5} position={[0, 1.65, 0.21]} />
      <Holo {...COP} position={[0, 0.3, 0]} fillOpacity={0.12}><boxGeometry args={[2.2, 0.38, 0.4]} /></Holo>
      <Label text="Motion Engine" width={1.6} position={[0, 0.3, 0.21]} />
      {TARGETS.map((n, k) => (
        <group key={n} position={[(k - 2) * 1.05, -1.05, 0]}>
          <Holo {...COP} fillOpacity={0.1}><boxGeometry args={[0.9, 0.32, 0.32]} /></Holo>
          <Label text={n} width={n.length > 3 ? 0.62 : 0.4} color="#ffffff" weight={500} position={[0, 0, 0.17]} />
        </group>
      ))}
      {lines.map(([a, b], k) => {
        const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
        return (
          <lineSegments key={k} geometry={geo}>
            <lineBasicMaterial color={PAL.copper} transparent opacity={0.5} toneMapped={false} />
          </lineSegments>
        );
      })}
      {tex &&
        Array.from({ length: 18 }, (_, k) => (
          <sprite key={k} ref={(p) => { pulses.current[k] = p; }}>
            <spriteMaterial map={tex} color={k % 2 ? PAL.magenta : PAL.orange} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        ))}
    </group>
  );
}

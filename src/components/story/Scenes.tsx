"use client";
// The six cinematic scenes. Each lives at its own "station" along X; the camera flies between them.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Beam, circlePath, Engraver, Label, PAL, qrHatch, Sparks, glowTexture, type Op } from "../three/kit";
import LaserMachine, { LENS_Y } from "../three/LaserMachine";
import { local, MarkPace, smooth, type StoryState } from "./store";

type P = { s: StoryState; i: number };

/* Shared: the realistic laser machine. Lens tip sits at local y = -0.42 */
function GalvoHead({ scale = 1, reach = 1.4, drop = 3, i = 0 }: { scale?: number; reach?: number; drop?: number; i?: number }) {
  // column swings back and away from the text side of the screen
  return <LaserMachine scale={scale} reach={reach} drop={drop} armAngle={i % 2 ? 0.8 : -0.8} />;
}

/* realistic shared materials */
const MAT = {
  steel: new THREE.MeshStandardMaterial({ color: "#c3c7cd", metalness: 1, roughness: 0.3 }),
  alu: new THREE.MeshStandardMaterial({ color: "#a9adb4", metalness: 1, roughness: 0.4 }),
  black: new THREE.MeshPhysicalMaterial({ color: "#16171b", metalness: 0.7, roughness: 0.4, clearcoat: 0.3 }),
  belt: new THREE.MeshStandardMaterial({ color: "#111214", metalness: 0.1, roughness: 0.85 }),
  pcb: new THREE.MeshStandardMaterial({ color: "#0e5a36", metalness: 0.1, roughness: 0.55 }),
  chip: new THREE.MeshStandardMaterial({ color: "#121316", metalness: 0.2, roughness: 0.5 }),
  pad: new THREE.MeshStandardMaterial({ color: "#e0b25c", metalness: 1, roughness: 0.3 }),
  gold: new THREE.MeshPhysicalMaterial({ color: "#f2c46d", metalness: 1, roughness: 0.22, clearcoat: 0.3 }),
  acrylic: new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, ior: 1.49, transparent: true, opacity: 0.22 }),
  panel: new THREE.MeshPhysicalMaterial({ color: "#12101c", metalness: 0.3, roughness: 0.35, clearcoat: 0.6 }),
};

function useEngraver(ops: Op[], size = 1024, opts: ConstructorParameters<typeof Engraver>[1] = {}) {
  const e = useMemo(() => {
    if (typeof document === "undefined") return null;
    const en = new Engraver(size, opts);
    en.setOps(ops);
    return en;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => e?.dispose(), [e]);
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
      { kind: "text", text: "MOTHERCAD", x: 0.53, y: 0.36, size: 0.09 },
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
            <meshStandardMaterial map={eng.texture} roughness={0.4} metalness={0.45} emissive="#ffffff" emissiveMap={eng.heat} emissiveIntensity={2.6} />
          </mesh>
        )}
        <group position={[0, 1.6, 0]}>
          <GalvoHead scale={1} reach={1.3} drop={2.2} i={i} />
        </group>
        {/* aluminium slat bed */}
        {Array.from({ length: 11 }, (_, k) => (
          <mesh key={k} material={MAT.alu} position={[0, -0.09, (k - 5) * 0.27]}><boxGeometry args={[2.8, 0.06, 0.05]} /></mesh>
        ))}
        <mesh material={MAT.black} position={[0, -0.16, 0]}><boxGeometry args={[3, 0.08, 3]} /></mesh>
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
      { kind: "text", text: "MOTHERCAD · ROTARY · 360° · SEAMLESS · FIBER · UV · CO₂ · MOTHERCAD · ROTARY · 360° ·", x: 0.01, y: 0.27, size: 0.075 },
      { kind: "path", pts: wave, width: 0.012 },
      { kind: "path", pts: [[0.01, 0.75], [0.99, 0.75]], width: 0.006 },
      { kind: "text", text: "PRECISION THAT COMES FULL CIRCLE  ·  PRECISION THAT COMES FULL CIRCLE", x: 0.01, y: 0.85, size: 0.06 },
    ],
    512,
    // the engraved band is BAND long and wraps the full circumference (2πR): aspect 2πR / BAND keeps text undistorted
    { bg: "#141417", mark: "#e9e9ee", aspect: (2 * Math.PI * 0.55) / 1.0 },
  );
  const spin = useRef<THREE.Group>(null);
  const phi = useRef(0);
  const pace = useMemo(() => new MarkPace(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const on = useRef(0);
  // A real galvo field is ~110 mm across, so only a band of the part is marked under the lens; the rotary
  // turns the part to bring each column of the design to the top. BAND keeps the beam within ~25° of vertical.
  const R = 0.55,
    Hh = 2.2,
    BAND = 1.0;
  const root = useRef<THREE.Group>(null);

  useFrame((_, dtRaw) => {
    const t = local(s, i);
    // the wrap follows scroll (same window as before; the chapter is twice as long, so half the speed)
    const prog = pace.update(smooth((t - 0.06) / 0.78), Math.min(dtRaw, 0.05));
    const firing = prog > 0.001 && prog < 0.999 ? 1 : 0;
    on.current += (firing - on.current) * 0.2;
    s.laser[i] = on.current;
    const head = eng?.draw(prog);
    const [u, v] = head ?? eng?.head ?? [0, 0.5];
    // bring the column being engraved to the top of the cylinder
    let target = u * Math.PI * 2 - Math.PI / 2;
    while (target - phi.current > Math.PI) target -= Math.PI * 2;
    while (target - phi.current < -Math.PI) target += Math.PI * 2;
    phi.current += (target - phi.current) * 0.35;
    if (spin.current) spin.current.rotation.x = phi.current;
    const Y = (0.5 - v) * BAND;
    // the spot sits on the column being drawn, at the cylinder's actual angle (it eases toward the top)
    const d = u * Math.PI * 2 - phi.current;
    b.set(-Y, (R + 0.007) * Math.sin(d), (R + 0.007) * Math.cos(d));
    a.set(0, 1.97 + LENS_Y * 0.9, 0); // lens exit: the beam pivots there as the spot moves
  });

  return (
    <group ref={root} rotation={[0.25, -0.45, 0.12]}>
      <group ref={spin}>
        {/* the part: powder-coated tube, with the engraved band in the middle */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[R, R, Hh, 96, 1, true]} />
          {metal("#16171b", 0.45)}
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[R + 0.002, R + 0.002, BAND, 96, 1, true]} />
          {eng ? <meshStandardMaterial map={eng.texture} roughness={0.5} metalness={0.5} emissive="#fff" emissiveMap={eng.heat} emissiveIntensity={2.6} side={THREE.DoubleSide} /> : metal("#222")}
        </mesh>
        {[-1, 1].map((d) => (
          <mesh key={d} position={[(d * Hh) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[R * 1.01, R * 1.01, 0.04, 96]} />
            {metal("#3a3c42", 0.3)}
          </mesh>
        ))}
      </group>
      {/* rotary chuck (3 jaws) + stepper motor housing + base plate */}
      <group position={[Hh / 2 + 0.35, 0, 0]}>
        <mesh material={MAT.steel} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.45, 0.45, 0.25, 48]} /></mesh>
        {[0, 1, 2].map((k) => (
          <mesh key={k} material={MAT.black} position={[-0.16, Math.cos((k * Math.PI * 2) / 3) * 0.5, Math.sin((k * Math.PI * 2) / 3) * 0.5]} rotation={[(k * Math.PI * 2) / 3, 0, 0]}><boxGeometry args={[0.12, 0.14, 0.1]} /></mesh>
        ))}
        <mesh material={MAT.black} position={[0.45, 0, 0]}><boxGeometry args={[0.6, 0.7, 0.7]} /></mesh>
        <mesh material={MAT.alu} position={[0.76, 0, 0]}><boxGeometry args={[0.02, 0.6, 0.6]} /></mesh>
        <mesh material={MAT.black} position={[0.2, -0.75, 0]}><boxGeometry args={[1.4, 0.08, 1.2]} /></mesh>
      </group>
      <mesh material={MAT.steel} position={[-Hh / 2 - 0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.25, 0.3, 32]} /></mesh>
      <group position={[0, 1.97, 0]}><GalvoHead scale={0.9} reach={1.2} drop={3.5} i={i} /></group>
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
    const name = (s.name || "MotherCAD").slice(0, 18);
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
  const clock = useRef(0);
  const marked = useRef<number[] | null>(null); // each tag's mark progress
  const a = useMemo(() => new THREE.Vector3(0, 1.45, 0), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const on = useRef(0);
  const root = useRef<THREE.Group>(null);
  const next = useRef(1001 + COUNT);
  useEffect(() => () => tags.forEach((t) => t.dispose()), [tags]);

  useFrame((_, dtRaw) => {
    const t = local(s, i);
    const active = t > 0.02 && t < 0.98;
    // Feeder signal, as MotherCAD does it: the conveyor brings the next tag under the lens and stops, the laser
    // marks it, then the line moves on. MARK is half the old ~1.6 s per tag.
    const MOVE = 0.9, MARK = 3.3;
    clock.current += Math.min(dtRaw, 0.05) * (active ? 1 : 0.3);
    const cycle = MOVE + MARK;
    const n = Math.floor(clock.current / cycle), ph = clock.current - n * cycle;
    const travel = (n + (ph < MOVE ? smooth(ph / MOVE) : 1)) * GAP;
    let firing = 0;
    const span = COUNT * GAP;
    for (let k = 0; k < COUNT; k++) {
      const x = ((k * GAP + travel) % span) - span / 2;
      const g = meshes.current[k];
      const tag = tags[k];
      if (!g || !tag) continue;
      // first frame: tags already past the lens (downstream) are marked, the rest are blank
      if (!marked.current) marked.current = Array.from({ length: COUNT }, () => 0);
      if (g.userData.x === undefined) marked.current[k] = x > 0.02 ? 1 : 0;
      // wrapped around → new serial
      const prevX = g.userData.x as number | undefined;
      if (prevX !== undefined && x < prevX - span / 2) {
        marked.current[k] = 0;
        serials.current[k] = next.current++;
        tag.setOps([
          { kind: "text", text: `SN-${serials.current[k]}`, x: 0.5, y: 0.38, size: 0.3, align: "center" },
          ...qrHatch(0.38, 0.62, 0.24, 11, serials.current[k]).slice(0, 26),
        ]);
      }
      g.userData.x = x;
      g.position.x = x;
      // the tag stopped under the lens is marked while the conveyor waits
      if (Math.abs(x) < 0.02 && ph >= MOVE) marked.current[k] = Math.min(1, (ph - MOVE) / MARK);
      const m = marked.current[k];
      const head = tag.draw(m);
      if (head && m > 0 && m < 1 && root.current) {
        firing = 1;
        b.set(x + (head[0] - 0.5) * 0.8, 0.13, (head[1] - 0.5) * 0.4);
      }
    }
    a.set(0, 1.92 + LENS_Y * 0.85, 0); // lens exit
    on.current += (firing * (active ? 1 : 0.4) - on.current) * 0.3;
    s.laser[i] = on.current;
  });

  return (
    <group ref={root} rotation={[0.35, -0.35, 0]}>
      {/* conveyor */}
      <mesh material={MAT.belt} position={[0, -0.02, 0]}><boxGeometry args={[7.2, 0.06, 0.82]} /></mesh>
      {[-0.46, 0.46].map((z) => (
        <mesh key={z} material={MAT.alu} position={[0, -0.02, z]}><boxGeometry args={[7.2, 0.16, 0.06]} /></mesh>
      ))}
      {Array.from({ length: 24 }, (_, k) => (
        <mesh key={k} material={MAT.steel} position={[-3.45 + k * 0.3, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.86, 16]} /></mesh>
      ))}
      {tags.map((tag, k) => (
        <group key={k} ref={(g) => { meshes.current[k] = g; }} position={[0, 0.1, 0]}>
          <mesh>
            <boxGeometry args={[0.8, 0.05, 0.4]} />
            {metal("#33363d", 0.4)}
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.026, 0]}>
            <planeGeometry args={[0.8, 0.4]} />
            <meshStandardMaterial map={tag.texture} metalness={0.5} roughness={0.45} emissive="#fff" emissiveMap={tag.heat} emissiveIntensity={2.6} />
          </mesh>
        </group>
      ))}
      <group position={[0, 1.92, 0]}><GalvoHead scale={0.85} reach={1} drop={2.95} i={i} /></group>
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
        <mesh material={MAT.steel} position={[0, 0, -0.11]}><primitive object={gear} attach="geometry" /></mesh>
      </group>
      {/* Medical: scalpel */}
      <group ref={set(1)} scale={0.0001}>
        <mesh material={MAT.steel} position={[0.35, 0, 0]}><boxGeometry args={[1.1, 0.16, 0.03]} /></mesh>
        <mesh material={MAT.alu} position={[-0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.8, 24]} /></mesh>
        <mesh material={MAT.steel} position={[1.05, 0.02, 0]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.35, 0.1, 0.015]} /></mesh>
      </group>
      {/* Electronics: PCB */}
      <group ref={set(2)} scale={0.0001}>
        <mesh material={MAT.pcb}><boxGeometry args={[1.8, 0.05, 1.2]} /></mesh>
        {[[-0.4, 0.2], [0.35, -0.2], [0.5, 0.3], [-0.5, -0.3]].map(([x, z], k) => (
          <mesh key={k} material={MAT.chip} position={[x, 0.06, z]}><boxGeometry args={[k === 0 ? 0.5 : 0.25, 0.07, k === 0 ? 0.5 : 0.18]} /></mesh>
        ))}
        {Array.from({ length: 10 }, (_, k) => (
          <mesh key={`p${k}`} material={MAT.pad} position={[-0.8 + k * 0.05, 0.027, -0.55]}><boxGeometry args={[0.025, 0.004, 0.06]} /></mesh>
        ))}
      </group>
      {/* Jewellery: pendant */}
      <group ref={set(3)} scale={0.0001}>
        <mesh material={MAT.gold} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.7, 0.7, 0.08, 64]} /></mesh>
        <mesh material={MAT.gold} position={[0, 0.85, 0]}><torusGeometry args={[0.12, 0.03, 12, 32]} /></mesh>
      </group>
      {/* Signage: acrylic sign on standoffs */}
      <group ref={set(4)} scale={0.0001}>
        <mesh material={MAT.acrylic}><boxGeometry args={[2, 1, 0.06]} /></mesh>
        {[[-0.85, 0.38], [0.85, 0.38], [-0.85, -0.38], [0.85, -0.38]].map(([x, y], k) => (
          <mesh key={k} material={MAT.steel} position={[x, y, -0.06]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.04, 0.04, 0.12, 16]} /></mesh>
        ))}
        <mesh material={MAT.black} position={[0, -0.75, 0]}><boxGeometry args={[0.8, 0.5, 0.06]} /></mesh>
      </group>
      <mesh ref={sweep} position={[0, 0.2, 0.3]}>
        <planeGeometry args={[0.02, 2.2]} />
        <meshBasicMaterial color={PAL.magenta} transparent opacity={0} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <group position={[0, 2.1, 0]}><GalvoHead scale={0.8} reach={1.4} drop={4.5} i={i} /></group>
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
      <mesh material={MAT.panel} position={[0, 1.65, 0]}><boxGeometry args={[1.9, 0.45, 0.4]} /></mesh>
      <Label text="MotherCAD Design" color="#ffffff" width={1.5} position={[0, 1.65, 0.21]} />
      <mesh material={MAT.panel} position={[0, 0.3, 0]}><boxGeometry args={[2.2, 0.38, 0.4]} /></mesh>
      <Label text="Motion Engine" color="#ffffff" width={1.6} position={[0, 0.3, 0.21]} />
      {TARGETS.map((n, k) => (
        <group key={n} position={[(k - 2) * 1.05, -1.05, 0]}>
          <mesh material={MAT.panel}><boxGeometry args={[0.9, 0.32, 0.32]} /></mesh>
          <Label text={n} width={n.length > 3 ? 0.62 : 0.4} color="#ffffff" weight={500} position={[0, 0, 0.17]} />
        </group>
      ))}
      {lines.map(([a, b], k) => {
        const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
        return (
          <lineSegments key={k} geometry={geo}>
            <lineBasicMaterial color={PAL.violet} transparent opacity={0.6} toneMapped={false} />
          </lineSegments>
        );
      })}
      {tex &&
        Array.from({ length: 18 }, (_, k) => (
          <sprite key={k} ref={(p) => { pulses.current[k] = p; }}>
            <spriteMaterial map={tex} color={k % 2 ? PAL.magenta : PAL.violet} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        ))}
    </group>
  );
}

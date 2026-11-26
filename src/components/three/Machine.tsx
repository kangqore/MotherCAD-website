"use client";
// Holographic fiber galvo laser marker, built from primitives ("Stark lab" style).
// Parts separate into an exploded view as `explode` rises, then snap back together.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Beam, circlePath, Engraver, Holo, PAL, qrHatch, Sparks } from "./kit";

export type MachineState = { explode: number; mark: number; on: number };

const PLATE = { y: 0.032, z: 0.32, s: 0.9 };
const LENS_TIP = new THREE.Vector3(0, 1.3, PLATE.z);

export default function Machine({
  get,
  edge = PAL.holo,
  fill = "#6f4bff", // hero machine keeps its own hologram colours
  beam = "#62d4f5", // sky blue: reads clearly against the purple hero
  sparks = PAL.orange,
}: {
  get: () => MachineState;
  edge?: string;
  fill?: string;
  beam?: string;
  sparks?: string;
}) {
  const engraver = useMemo(() => {
    if (typeof document === "undefined") return null;
    const e = new Engraver(1024, { bg: "#16171c", mark: "#d9dde6", paintGlow: true });
    e.setOps([
      { kind: "path", pts: circlePath(0.5, 0.5, 0.44, 160), width: 0.006 },
      { kind: "path", pts: circlePath(0.5, 0.5, 0.405, 160), width: 0.003 },
      ...qrHatch(0.17, 0.27, 0.3, 21, 11),
      { kind: "text", text: "MOTHERCAD", x: 0.52, y: 0.38, size: 0.085 },
      { kind: "text", text: "SN-2026-0001", x: 0.52, y: 0.5, size: 0.045 },
      { kind: "text", text: "FIBER · 1064nm", x: 0.52, y: 0.58, size: 0.04 },
    ]);
    return e;
  }, []);
  useEffect(() => () => engraver?.dispose(), [engraver]);

  const parts = useRef<Record<string, THREE.Object3D | null>>({});
  const set = (k: string) => (o: THREE.Object3D | null) => {
    parts.current[k] = o;
  };
  const scan = useRef<THREE.Mesh>(null);
  const disc = useRef<THREE.Group>(null);
  const beamA = useMemo(() => new THREE.Vector3(), []);
  const beamB = useMemo(() => new THREE.Vector3(), []);
  const lensGlow = useRef<THREE.MeshBasicMaterial>(null);
  const live = useRef<MachineState>({ explode: 0, mark: 0, on: 0 });

  // exploded-view offsets for each part [x, y, z]
  const OFF: Record<string, [number, number, number]> = {
    cabinet: [0, -0.7, 0],
    table: [0, -0.25, 0],
    plate: [0, 0.3, 0.25],
    column: [0, 0, -0.55],
    carriage: [0, 0.35, -0.35],
    arm: [0, 0.6, 0],
    head: [0, 1.05, 0.15],
    lens: [0, 0.55, 0.2],
    source: [-0.75, 0.1, -0.2],
    controller: [0.8, 0.15, -0.2],
  };

  useFrame((state) => {
    const s = get();
    live.current = s;
    const e = s.explode;
    for (const k in OFF) {
      const o = parts.current[k];
      if (!o) continue;
      const base = o.userData.base as THREE.Vector3 | undefined;
      if (!base) o.userData.base = o.position.clone();
      const b = o.userData.base as THREE.Vector3;
      o.position.set(b.x + OFF[k][0] * e, b.y + OFF[k][1] * e, b.z + OFF[k][2] * e);
    }
    if (engraver) {
      const head = engraver.draw(s.mark);
      const [u, v] = head ?? engraver.head;
      const plateOff = OFF.plate;
      // the engraving plane is 98% of the plate: map the mark point onto it exactly
      const w = PLATE.s * 0.98;
      beamB.set((u - 0.5) * w, PLATE.y + 0.004 + plateOff[1] * e, PLATE.z + (v - 0.5) * w + plateOff[2] * e);
    }
    beamA.set(LENS_TIP.x, LENS_TIP.y + OFF.lens[1] * e, LENS_TIP.z + OFF.lens[2] * e);
    // the lens exit glows only while the laser fires
    if (lensGlow.current) lensGlow.current.opacity = 0.1 + 0.65 * s.on * (0.85 + Math.random() * 0.15);
    const t = state.clock.elapsedTime;
    if (scan.current) {
      scan.current.position.y = 1.3 + Math.sin(t * 0.9) * 1.45;
      (scan.current.material as THREE.MeshBasicMaterial).opacity = 0.05 + 0.03 * Math.sin(t * 3);
    }
    if (disc.current) disc.current.rotation.y = t * 0.25;
  });

  const H = { edge, fill };

  return (
    <group>
      {/* Hologram projector disc on the floor */}
      <group ref={disc} position={[0, -1.08, 0]}>
        {[1.5, 1.28, 1.02].map((r, i) => (
          <mesh key={r} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[r - 0.008 - i * 0.004, r, 128]} />
            <meshBasicMaterial color={edge} transparent opacity={0.45 - i * 0.1} toneMapped={false} />
          </mesh>
        ))}
        {Array.from({ length: 48 }, (_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, (i / 48) * Math.PI * 2]} position={[Math.cos((i / 48) * Math.PI * 2) * 1.4, 0, -Math.sin((i / 48) * Math.PI * 2) * 1.4]}>
            <planeGeometry args={[i % 4 === 0 ? 0.12 : 0.05, 0.008]} />
            <meshBasicMaterial color={edge} transparent opacity={0.6} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* Scanning plane sweeping through the model */}
      <mesh ref={scan} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.6, 1.8]} />
        <meshBasicMaterial color={edge} transparent opacity={0.12} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>

      {/* Cabinet base */}
      <group ref={set("cabinet")} position={[0, -0.62, 0]}>
        <Holo {...H}><boxGeometry args={[2.3, 0.88, 1.5]} /></Holo>
        {[-0.55, 0.55].map((x) => (
          <Holo key={x} {...H} position={[x, 0, 0.751]} fillOpacity={0.04}><planeGeometry args={[1, 0.7]} /></Holo>
        ))}
        {[-0.95, 0.95].map((x) => (
          <Holo key={x} {...H} position={[x, -0.5, 0.6]}><cylinderGeometry args={[0.06, 0.06, 0.12, 16]} /></Holo>
        ))}
      </group>

      {/* Work table with T-slots */}
      <group ref={set("table")} position={[0, -0.09, 0]}>
        <Holo {...H}><boxGeometry args={[2.5, 0.18, 1.7]} /></Holo>
        {[-0.6, -0.3, 0, 0.3, 0.6].map((z) => (
          <Holo key={z} {...H} position={[0, 0.091, z]} fillOpacity={0.15}><boxGeometry args={[2.4, 0.004, 0.03]} /></Holo>
        ))}
      </group>

      {/* Workpiece: steel plate with live engraving */}
      <group ref={set("plate")} position={[0, 0.015, PLATE.z]}>
        <Holo {...H} fillOpacity={0.2}><boxGeometry args={[PLATE.s, 0.03, PLATE.s]} /></Holo>
        {engraver && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0165, 0]}>
            <planeGeometry args={[PLATE.s * 0.98, PLATE.s * 0.98]} />
            <meshBasicMaterial map={engraver.texture} transparent opacity={0.95} toneMapped={false} />
          </mesh>
        )}
      </group>

      {/* Column with lift screw */}
      <group ref={set("column")} position={[0, 1.3, -0.62]}>
        <Holo {...H}><boxGeometry args={[0.34, 2.6, 0.34]} /></Holo>
        <Holo {...H} position={[0, 0, 0.2]}><cylinderGeometry args={[0.025, 0.025, 2.4, 10]} /></Holo>
        <Holo {...H} position={[0, 1.36, 0]}><boxGeometry args={[0.42, 0.12, 0.42]} /></Holo>
      </group>

      {/* Z carriage */}
      <group ref={set("carriage")} position={[0, 1.95, -0.42]}>
        <Holo {...H}><boxGeometry args={[0.58, 0.52, 0.42]} /></Holo>
        <Holo {...H} position={[0.33, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.1, 20]} /></Holo>
      </group>

      {/* Arm */}
      <group ref={set("arm")} position={[0, 1.95, -0.05]}>
        <Holo {...H}><boxGeometry args={[0.36, 0.26, 0.86]} /></Holo>
      </group>

      {/* Galvo scan head with X/Y mirror motors */}
      <group ref={set("head")} position={[0, 1.72, PLATE.z]}>
        <Holo {...H} fillOpacity={0.14}><boxGeometry args={[0.52, 0.42, 0.52]} /></Holo>
        <Holo {...H} position={[0.33, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.075, 0.075, 0.16, 20]} /></Holo>
        <Holo {...H} position={[0, 0.05, -0.33]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.075, 0.075, 0.16, 20]} /></Holo>
        <Holo {...H} position={[0, 0.215, 0]} fillOpacity={0.05}><boxGeometry args={[0.4, 0.01, 0.4]} /></Holo>
      </group>

      {/* F-theta lens: dark coated glass at the exit, glowing only while the laser fires */}
      <group ref={set("lens")} position={[0, 1.42, PLATE.z]}>
        <Holo {...H} fillOpacity={0.18}><cylinderGeometry args={[0.15, 0.13, 0.24, 32]} /></Holo>
        <mesh position={[0, -0.121, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.11, 32]} />
          <meshBasicMaterial color="#0b1530" transparent opacity={0.85} toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.123, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.11, 32]} />
          <meshBasicMaterial ref={lensGlow} color={beam} transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>

      {/* Fiber laser source + armoured fiber cable */}
      <group ref={set("source")} position={[-1.55, -0.35, -0.35]}>
        <Holo {...H}><boxGeometry args={[0.55, 1.3, 0.9]} /></Holo>
        {[0.35, 0.2, 0.05].map((y) => (
          <Holo key={y} {...H} position={[0.276, y, 0]} fillOpacity={0.3}><boxGeometry args={[0.002, 0.06, 0.6]} /></Holo>
        ))}
      </group>
      <FiberCable edge={edge} />

      {/* Controller with status LEDs */}
      <group ref={set("controller")} position={[1.55, -0.55, -0.3]}>
        <Holo {...H}><boxGeometry args={[0.5, 0.9, 0.7]} /></Holo>
        {[0.25, 0.15, 0.05].map((y, i) => (
          <mesh key={y} position={[-0.252, y, 0.2]}>
            <sphereGeometry args={[0.02, 10, 10]} />
            <meshBasicMaterial color={i === 0 ? "#4dff9a" : beam} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* the laser shot: lens exit → mark point, thicker and with a bigger spot because the hero is seen from afar */}
      <Beam get={() => ({ a: beamA, b: beamB, on: live.current.on })} color={beam} width={1.7} />
      <Sparks get={() => ({ p: beamB, on: live.current.on })} color={sparks} size={3} count={180} />
    </group>
  );
}

// Armoured fiber from the laser source, up behind the column and over the arm into the back of the scan head.
// Drawn as a soft solid tube: a striped wireframe tube read as a stray laser beam crossing the machine.
function FiberCable({ edge }: { edge: string }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.45, 0.3, -0.6),
      new THREE.Vector3(-1.05, 0.8, -0.95),
      new THREE.Vector3(-0.35, 1.55, -1.0),
      new THREE.Vector3(-0.05, 2.28, -0.72),
      new THREE.Vector3(0, 2.18, -0.15),
      new THREE.Vector3(0, 1.97, 0.14),
    ]);
    return new THREE.TubeGeometry(curve, 96, 0.022, 10, false);
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial color={edge} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

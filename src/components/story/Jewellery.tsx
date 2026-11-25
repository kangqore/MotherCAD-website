"use client";
// Jewellery library: six realistic pieces in gold, rose gold and silver. The visitor's
// typed name is laser-engraved onto whichever piece is showing.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Beam, circlePath, Engraver, PAL, Sparks, type Op } from "../three/kit";
import LaserMachine from "../three/LaserMachine";
import { damp, FireMeter, itemPresence, itemProgress, local, smooth, type StoryState } from "./store";
import { sound } from "@/lib/sound";

type V2 = [number, number];
type Metal = "gold" | "rose" | "silver";
type Flat = { w: number; h: number; cx: number; cy: number; z: number };
type Piece = {
  metal: Metal;
  /** "wrap" = engraving wraps a curved surface the piece rotates under; "flat" = decal on a face */
  mode: "wrapRing" | "wrapBangle" | "flat";
  aspect: number;
  hang?: boolean; // hangs from a chain
  flat?: Flat;
  ops: (name: string) => Op[];
};

const serif = (px: number, italic = true) => `${italic ? "italic " : ""}600 ${px}px Georgia, "Times New Roman", serif`;

const heartPts = (cx: number, cy: number, s: number, aspect = 1): V2[] =>
  Array.from({ length: 161 }, (_, k) => {
    const t = (k / 160) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [cx + ((x / 32) * s) / aspect, cy - ((y + 2.5) / 29) * s];
  });

export const PIECES: Piece[] = [
  // 1. classic band ring — name wraps the outside
  {
    metal: "gold", mode: "wrapRing", aspect: 8,
    ops: (n) => [{ kind: "text", text: `✦ ${n} ✦`, x: 0.5, y: 0.5, size: 0.5, font: serif(128), align: "center" }],
  },
  // 2. signet ring — monogram on the face
  {
    metal: "gold", mode: "flat", aspect: 1, flat: { w: 0.8, h: 0.8, cx: 0, cy: 0, z: 0 },
    ops: (n) => [
      { kind: "path", pts: circlePath(0.5, 0.5, 0.45, 140), width: 0.02 },
      { kind: "path", pts: circlePath(0.5, 0.5, 0.39, 140), width: 0.008 },
      { kind: "text", text: (n[0] ?? "C").toUpperCase(), x: 0.5, y: 0.53, size: 0.5, font: serif(0.5 * 512, false), align: "center" },
    ],
  },
  // 3. round pendant on a chain
  {
    metal: "gold", mode: "flat", aspect: 1, hang: true, flat: { w: 1.1, h: 1.1, cx: 0, cy: 0, z: 0 },
    ops: (n) => [
      { kind: "path", pts: circlePath(0.5, 0.5, 0.44, 160), width: 0.012 },
      { kind: "path", pts: circlePath(0.5, 0.5, 0.405, 160), width: 0.005 },
      { kind: "text", text: "✦", x: 0.5, y: 0.27, size: 0.09, font: serif(46, false), align: "center" },
      { kind: "text", text: n, x: 0.5, y: 0.5, size: 0.15, font: serif(0.15 * 512), align: "center" },
      { kind: "text", text: "· 2026 ·", x: 0.5, y: 0.68, size: 0.07, font: serif(36, false), align: "center" },
    ],
  },
  // 4. heart locket
  {
    metal: "rose", mode: "flat", aspect: 1.1, hang: true, flat: { w: 1.44, h: 1.31, cx: 0, cy: 0, z: 0 },
    ops: (n) => [
      { kind: "path", pts: heartPts(0.5, 0.5, 0.78, 1.1), width: 0.012 },
      { kind: "text", text: n, x: 0.5, y: 0.44, size: 0.14, font: serif(0.14 * 512), align: "center" },
      { kind: "text", text: "♡", x: 0.5, y: 0.62, size: 0.08, font: serif(40, false), align: "center" },
    ],
  },
  // 5. bangle — name repeats around the cuff
  {
    metal: "rose", mode: "wrapBangle", aspect: 8,
    ops: (n) => [
      { kind: "path", pts: [[0, 0.14], [1, 0.14]], width: 0.02 },
      { kind: "path", pts: [[0, 0.86], [1, 0.86]], width: 0.02 },
      { kind: "text", text: `${n}  ✦`, x: 0.25, y: 0.5, size: 0.42, font: serif(0.42 * 256), align: "center" },
      { kind: "text", text: `${n}  ✦`, x: 0.75, y: 0.5, size: 0.42, font: serif(0.42 * 256), align: "center" },
    ],
  },
  // 6. silver bar necklace
  {
    metal: "silver", mode: "flat", aspect: 4.4, hang: true, flat: { w: 1.5, h: 0.34, cx: 0, cy: 0, z: 0 },
    ops: (n) => [
      { kind: "text", text: n.toUpperCase(), x: 0.5, y: 0.53, size: 0.5, font: `500 ${0.5 * 256}px Arial`, align: "center" },
      { kind: "path", pts: [[0.05, 0.5], [0.07, 0.38], [0.09, 0.5], [0.07, 0.62], [0.05, 0.5]], width: 0.03 },
      { kind: "path", pts: [[0.91, 0.5], [0.93, 0.38], [0.95, 0.5], [0.93, 0.62], [0.91, 0.5]], width: 0.03 },
    ],
  },
];

const METAL: Record<Metal, string> = { gold: "#f2c46d", rose: "#f0a98e", silver: "#e3e6ea" };
const REPLAY_SECONDS = 2.4; // re-engrave after typing a new name

/* ---------- shared geometry ---------- */
function heartGeometry() {
  const sh = new THREE.Shape();
  for (let k = 0; k <= 120; k++) {
    const t = (k / 120) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3 * 0.045;
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) * 0.045;
    if (k === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 6, curveSegments: 48 });
  g.translate(0, 0, -0.06);
  return g;
}
function barGeometry() {
  const w = 1.6, h = 0.4, r = 0.08;
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2 + r, -h / 2);
  sh.lineTo(w / 2 - r, -h / 2);
  sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  sh.lineTo(w / 2, h / 2 - r);
  sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  sh.lineTo(-w / 2 + r, h / 2);
  sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  sh.lineTo(-w / 2, -h / 2 + r);
  sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4 });
  g.translate(0, 0, -0.025);
  return g;
}

/* Chain of alternating links from a to b, sagging slightly */
function Chain({ a, b, mat }: { a: THREE.Vector3; b: THREE.Vector3; mat: THREE.Material }) {
  const links = useMemo(() => {
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.05, 0.05));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const n = Math.floor(curve.getLength() / 0.055);
    return Array.from({ length: n }, (_, k) => {
      const t = k / n;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), k % 2 ? Math.PI / 2 : 0));
      return { p, q };
    });
  }, [a, b]);
  const geo = useMemo(() => new THREE.TorusGeometry(0.034, 0.009, 8, 20), []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <>
      {links.map((l, k) => (
        <mesh key={k} geometry={geo} material={mat} position={l.p} quaternion={l.q} scale={[1.25, 0.8, 1]} />
      ))}
    </>
  );
}

export function JewelleryScene({ s, i }: { s: StoryState; i: number }) {
  const engravers = useMemo(() => {
    if (typeof document === "undefined") return [];
    return PIECES.map((p) => {
      const wrap = p.mode !== "flat";
      const e = new Engraver(wrap ? 256 : 512, {
        bg: wrap ? "#ffffff" : null,
        mark: wrap ? (p.metal === "silver" ? "#15171a" : "#2a1405") : p.metal === "silver" ? "#ffffff" : "#fff1d6",
        glow: "rgba(140,189,255,.95)",
        aspect: p.aspect,
      });
      if (p.mode === "wrapRing") {
        e.texture.wrapS = e.texture.wrapT = THREE.RepeatWrapping;
        e.texture.offset.set(0, 0.36); // band faces the camera
      }
      return e;
    });
  }, []);

  const mats = useMemo(() => {
    const m = (c: string, map?: THREE.Texture, rough = 0.26) =>
      new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: rough, clearcoat: 0.3, clearcoatRoughness: 0.2, map, envMapIntensity: 2.2 });
    return {
      gold: m(METAL.gold),
      rose: m(METAL.rose),
      silver: m(METAL.silver, undefined, 0.34),
      chainGold: m(METAL.gold),
      chainRose: m(METAL.rose),
      chainSilver: m(METAL.silver, undefined, 0.22),
      wrap: engravers.map((e, k) => (PIECES[k].mode === "flat" ? null : m(METAL[PIECES[k].metal], e.texture, PIECES[k].mode === "wrapBangle" ? 0.34 : 0.24))),
      decal: engravers.map((e, k) =>
        PIECES[k].mode === "flat"
          ? new THREE.MeshStandardMaterial({ map: e.texture, transparent: true, alphaTest: 0.2, metalness: 0.1, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, emissive: "#ffffff", emissiveMap: e.texture, emissiveIntensity: 0.35 })
          : null,
      ),
    };
  }, [engravers]);

  const geos = useMemo(
    () => ({
      band: new THREE.TorusGeometry(0.85, 0.2, 64, 256),
      bandInner: new THREE.TorusGeometry(0.74, 0.1, 32, 200),
      signetBand: new THREE.TorusGeometry(0.66, 0.12, 48, 160),
      signetFace: new THREE.CylinderGeometry(0.45, 0.4, 0.18, 96),
      disc: new THREE.CylinderGeometry(0.6, 0.6, 0.07, 128),
      bail: new THREE.TorusGeometry(0.09, 0.025, 16, 40),
      heart: heartGeometry(),
      bar: barGeometry(),
      bangleOuter: new THREE.CylinderGeometry(0.9, 0.9, 0.55, 160, 1, true),
      bangleInner: new THREE.CylinderGeometry(0.84, 0.84, 0.55, 160, 1, true),
      bangleEdge: new THREE.TorusGeometry(0.87, 0.03, 12, 160),
      plane: new THREE.PlaneGeometry(1, 1),
    }),
    [],
  );
  useEffect(
    () => () => {
      engravers.forEach((e) => e.texture.dispose());
      Object.values(geos).forEach((g) => g.dispose());
    },
    [engravers, geos],
  );

  const roots = useRef<(THREE.Group | null)[]>([]);
  const turn = useRef<(THREE.Group | null)[]>([]);
  const S = useRef({ lastK: -1, stamp: 0, replayAt: -10, angle: 0, names: PIECES.map(() => "") });
  const sm = useRef(0.2);
  const fire = useMemo(() => new FireMeter(), []);
  const on = useRef(0);
  const a = useMemo(() => new THREE.Vector3(0, 2.0, 1.25), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const sceneRoot = useRef<THREE.Group>(null);

  useFrame((st, dtRaw) => {
    if (!engravers.length) return;
    const dt = Math.min(dtRaw, 0.05);
    const st8 = S.current;
    const now = st.clock.elapsedTime;
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    sm.current = damp(sm.current, s.lib.jewel, 10, Math.min(dtRaw, 0.25));
    const f = sm.current;
    const k = Math.max(0, Math.min(PIECES.length - 1, Math.floor(f)));
    const piece = PIECES[k];
    const name = (s.name || "MotherCAD").slice(0, 16);
    if (inView && k !== st8.lastK) {
      if (st8.lastK >= 0) sound?.whoosh();
      st8.lastK = k;
    }
    if (s.nameStamp !== st8.stamp) {
      st8.stamp = s.nameStamp;
      st8.replayAt = now;
    }

    // engraving is scrubbed by scroll; a freshly typed name replays on the current piece
    let head: [number, number] | null = null;
    PIECES.forEach((p, j) => {
      if (Math.abs(j + 0.5 - f) > 1.3) return;
      if (st8.names[j] !== name) {
        st8.names[j] = name;
        engravers[j].setOps(p.ops(name));
      }
      let prog = itemProgress(f, j);
      const since = (now - st8.replayAt) / REPLAY_SECONDS;
      if (j === k && since >= 0 && since < 1) prog = Math.min(prog, smooth(since));
      const h = engravers[j].draw(prog);
      if (j === k) head = h ?? null;
    });
    const since = (now - st8.replayAt) / REPLAY_SECONDS;
    const replaying = since >= 0 && since < 1;
    const prog = replaying ? smooth(since) : itemProgress(f, k);
    on.current = replaying ? 1 : fire.update(prog, dt);
    s.laser[i] = inView ? on.current : 0;
    const hd = head as [number, number] | null;
    const [u, v] = hd ?? engravers[k].head;
    const marking = (prog > 0.001 && prog < 0.999) || replaying;

    // orientation: wrap pieces track the engraving point; flat pieces face the laser
    let target = 0;
    if (piece.mode === "wrapRing") target = Math.PI / 2 - u * Math.PI * 2 - Math.PI;
    if (piece.mode === "wrapBangle") target = -u * Math.PI * 2;
    if (marking || piece.mode === "flat") {
      let d = target - st8.angle;
      if (piece.mode !== "flat") {
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
      }
      st8.angle += d * (1 - Math.exp(-dt * (marking ? 10 : 3)));
    } else st8.angle += dt * 0.3;
    const sway = piece.hang && !marking ? Math.sin(now * 0.7) * 0.3 : 0;

    // pieces float up into place and drift away upward as you scroll
    PIECES.forEach((p, j) => {
      const g = roots.current[j];
      const tr = turn.current[j];
      if (!g || !tr) return;
      const off = j + 0.5 - f;
      const pres = itemPresence(off);
      g.visible = pres > 0.002;
      if (!g.visible) return;
      g.position.set(0, -off * 2.6, -Math.abs(off) * 0.9);
      g.scale.setScalar(Math.max(0.0001, pres));
      const spin = off * 2.4;
      if (j !== k) {
        tr.rotation.set(0, spin, p.mode === "wrapRing" ? st8.angle : 0);
        return;
      }
      if (p.mode === "wrapRing") tr.rotation.set(0, spin, st8.angle);
      else tr.rotation.set(0, (p.mode === "wrapBangle" ? st8.angle : sway) + spin, 0);
    });

    // where the beam lands (in scene space)
    const tr = turn.current[k];
    if (tr && sceneRoot.current) {
      if (piece.mode === "wrapRing") tmp.set(0, 0.85 + 0.2, 0);
      else if (piece.mode === "wrapBangle") tmp.set(0, (0.5 - v) * 0.55, 0.905);
      else {
        const fl = piece.flat!;
        tmp.set(fl.cx + (u - 0.5) * fl.w, fl.cy + (0.5 - v) * fl.h, fl.z);
      }
      const frame = piece.mode !== "flat" ? tr.parent! : tr;
      b.copy(sceneRoot.current.worldToLocal(frame.localToWorld(tmp.clone())));
    }
  });

  const decalZ = (k: number, z: number) => <mesh geometry={geos.plane} material={mats.decal[k]!} position={[0, 0, z]} scale={[PIECES[k].flat!.w, PIECES[k].flat!.h, 1]} />;
  const chainPair = (top: number, mat: THREE.Material) => (
    <>
      <Chain a={new THREE.Vector3(0, top, 0)} b={new THREE.Vector3(-0.85, top + 2.2, -0.3)} mat={mat} />
      <Chain a={new THREE.Vector3(0, top, 0)} b={new THREE.Vector3(0.85, top + 2.2, -0.3)} mat={mat} />
    </>
  );
  const set = (arr: React.RefObject<(THREE.Group | null)[]>, j: number) => (g: THREE.Group | null) => {
    arr.current[j] = g;
  };

  return (
    <group ref={sceneRoot}>
      {/* 1. band ring */}
      <group ref={set(roots, 0)}>
        <group position={[0, 0.3, 0]} rotation={[0.42, 0, 0]}>
          <group ref={set(turn, 0)}>
            <mesh geometry={geos.band} material={mats.wrap[0]!} />
            <mesh geometry={geos.bandInner} material={mats.gold} />
          </group>
        </group>
      </group>

      {/* 2. signet ring: band behind, engraved face toward camera */}
      <group ref={set(roots, 1)}>
        <group position={[0, 0.3, 0]} rotation={[0.25, 0, 0]} scale={1.35}>
          <group ref={set(turn, 1)}>
            <mesh geometry={geos.signetBand} material={mats.gold} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.66]} />
            <mesh geometry={geos.signetFace} material={mats.gold} rotation={[Math.PI / 2, 0, 0]} />
            {decalZ(1, 0.092)}
          </group>
        </group>
      </group>

      {/* 3. round pendant */}
      <group ref={set(roots, 2)}>
        <group position={[0, 0.15, 0]}>
          <group ref={set(turn, 2)}>
            <mesh geometry={geos.disc} material={mats.gold} rotation={[Math.PI / 2, 0, 0]} />
            {decalZ(2, 0.037)}
            <mesh geometry={geos.bail} material={mats.gold} position={[0, 0.68, 0]} rotation={[0, Math.PI / 2, 0]} />
          </group>
          {chainPair(0.76, mats.chainGold)}
        </group>
      </group>

      {/* 4. heart locket */}
      <group ref={set(roots, 3)}>
        <group position={[0, 0.1, 0]}>
          <group ref={set(turn, 3)}>
            <mesh geometry={geos.heart} material={mats.rose} />
            {decalZ(3, 0.102)}
            <mesh geometry={geos.bail} material={mats.rose} position={[0, 0.62, 0]} rotation={[0, Math.PI / 2, 0]} />
          </group>
          {chainPair(0.7, mats.chainRose)}
        </group>
      </group>

      {/* 5. bangle */}
      <group ref={set(roots, 4)}>
        <group position={[0, 0.35, 0]} rotation={[0.38, 0, 0]} scale={[1, 0.72, 1]}>
          <group ref={set(turn, 4)}>
            <mesh geometry={geos.bangleOuter} material={mats.wrap[4]!} />
            <mesh geometry={geos.bangleInner} material={mats.rose} />
            <mesh geometry={geos.bangleEdge} material={mats.rose} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.275, 0]} />
            <mesh geometry={geos.bangleEdge} material={mats.rose} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.275, 0]} />
          </group>
        </group>
      </group>

      {/* 6. silver bar necklace */}
      <group ref={set(roots, 5)}>
        <group position={[0, 0.3, 0]}>
          <group ref={set(turn, 5)}>
            <mesh geometry={geos.bar} material={mats.silver} />
            {decalZ(5, 0.047)}
            <mesh geometry={geos.bail} material={mats.silver} position={[-0.72, 0.25, 0]} rotation={[0, Math.PI / 2, 0]} />
            <mesh geometry={geos.bail} material={mats.silver} position={[0.72, 0.25, 0]} rotation={[0, Math.PI / 2, 0]} />
          </group>
          <Chain a={new THREE.Vector3(-0.72, 0.33, 0)} b={new THREE.Vector3(-1.1, 2.6, -0.3)} mat={mats.chainSilver} />
          <Chain a={new THREE.Vector3(0.72, 0.33, 0)} b={new THREE.Vector3(1.1, 2.6, -0.3)} mat={mats.chainSilver} />
        </group>
      </group>
      <LaserMachine position={[0, 2.38, 1.25]} scale={0.75} reach={3} drop={5} armAngle={i % 2 ? 0.8 : -0.8} />
      <pointLight position={[1.8, 1.8, 2.4]} intensity={7} color="#ffffff" distance={8} />
      <pointLight position={[-2.2, 0.5, 1.5]} intensity={4} color="#ffffff" distance={7} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.yellow} normal={[0, 0.3, 1]} count={220} />
    </group>
  );
}

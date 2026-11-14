"use client";
// Jewellery library: six realistic pieces in gold, rose gold and silver. The visitor's
// typed name is laser-engraved onto whichever piece is showing.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Beam, circlePath, Engraver, Holo, PAL, Sparks, type Op } from "../three/kit";
import { local, smooth, type StoryState } from "./store";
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
const ENGRAVE_SECONDS = 2.8;
const RISE = 0.85;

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
        glow: "rgba(255,170,90,.95)",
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
  const state = useRef({ last: -1, stamp: -1, start: -1, changed: -10, angle: 0, boost: 0, names: PIECES.map(() => "") });
  const on = useRef(0);
  const a = useMemo(() => new THREE.Vector3(0, 2.0, 1.25), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const sceneRoot = useRef<THREE.Group>(null);

  useFrame((st, dtRaw) => {
    if (!engravers.length) return;
    const dt = Math.min(dtRaw, 0.05);
    const S = state.current;
    const now = st.clock.elapsedTime;
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    const k = s.jewel;
    const piece = PIECES[k];
    const eng = engravers[k];
    const name = (s.name || "Aanya").slice(0, 16);
    if (S.names[k] !== name) {
      S.names[k] = name;
      eng.setOps(piece.ops(name));
    }
    if (inView && (k !== S.last || s.nameStamp !== S.stamp)) {
      const switched = k !== S.last;
      if (switched && S.last >= 0) sound?.whoosh();
      if (switched) {
        S.changed = now;
        S.boost = 8;
      }
      S.last = k;
      S.stamp = s.nameStamp;
      S.start = now + (switched ? RISE + 0.2 : 0.1);
    }
    const el = S.start < 0 ? -1 : now - S.start;
    const prog = el < 0 ? 0 : smooth(el / ENGRAVE_SECONDS);
    const firing = el > 0 && el < ENGRAVE_SECONDS ? 1 : 0;
    on.current += (firing - on.current) * 0.25;
    s.laser[i] = inView ? on.current : 0;
    const head = eng.draw(prog);
    const [u, v] = head ?? eng.head;

    // orientation: wrap pieces track the engraving point; flat pieces face the laser
    let target = 0;
    if (piece.mode === "wrapRing") target = Math.PI / 2 - u * Math.PI * 2 - Math.PI;
    if (piece.mode === "wrapBangle") target = -u * Math.PI * 2;
    if (firing || piece.mode === "flat") {
      let d = target - S.angle;
      if (piece.mode !== "flat") {
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
      }
      S.angle += d * (firing ? 0.16 : 0.05);
    } else S.angle += dt * 0.3;
    S.boost *= Math.pow(0.05, dt);
    const sway = piece.hang && !firing ? Math.sin(now * 0.7) * 0.35 : 0;

    PIECES.forEach((p, j) => {
      const g = roots.current[j];
      const tr = turn.current[j];
      if (!g || !tr) return;
      const want = j === k ? 1 : 0;
      const cur = (g.userData.k as number | undefined) ?? want;
      const nk = want ? Math.min(1, cur + dt / RISE) : Math.max(0, cur - dt / 0.4);
      g.userData.k = nk;
      const e = smooth(nk);
      g.visible = nk > 0.001;
      g.scale.setScalar(Math.max(0.0001, e));
      g.position.y = (1 - e) * (want ? -1.0 : -0.6);
      if (j !== k) return;
      const spin = S.boost * 0.35; // burst on arrival
      if (p.mode === "wrapRing") tr.rotation.set(0, spin, S.angle);
      else tr.rotation.set(0, (p.mode === "wrapBangle" ? S.angle : sway) + spin, 0);
    });

    // where the beam lands (in scene space)
    const tr = turn.current[k];
    if (tr && sceneRoot.current) {
      if (piece.mode === "wrapRing") tmp.set(0, 0.85 + 0.2, 0);
      else if (piece.mode === "wrapBangle") tmp.set(0, (0.5 - v) * 0.55, 0.905);
      else {
        const f = piece.flat!;
        tmp.set(f.cx + (u - 0.5) * f.w, f.cy + (0.5 - v) * f.h, f.z);
      }
      if (piece.mode !== "flat") {
        // wrap pieces rotate the engraving point to the front/top: use the tilted, unspun frame
        const parent = tr.parent!;
        b.copy(sceneRoot.current.worldToLocal(parent.localToWorld(tmp.clone())));
      } else {
        b.copy(sceneRoot.current.worldToLocal(tr.localToWorld(tmp.clone())));
      }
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

      {/* galvo head (copper hologram) in front of the piece */}
      <group position={[0, 2.42, 1.25]} scale={0.75}>
        <Holo edge={PAL.copper} fill={PAL.copperDeep} fillOpacity={0.12}><boxGeometry args={[0.5, 0.4, 0.5]} /></Holo>
        <Holo edge={PAL.copper} fill={PAL.copperDeep} position={[0, -0.3, 0]} fillOpacity={0.2}><cylinderGeometry args={[0.14, 0.12, 0.22, 32]} /></Holo>
        <Holo edge={PAL.copper} fill={PAL.copperDeep} position={[0.32, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.15, 20]} /></Holo>
      </group>
      <pointLight position={[1.8, 1.8, 2.4]} intensity={7} color="#fff1dc" distance={8} />
      <pointLight position={[-2.2, 0.5, 1.5]} intensity={4} color={PAL.copper} distance={7} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.yellow} normal={[0, 0.3, 1]} count={220} />
    </group>
  );
}

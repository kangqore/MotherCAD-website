"use client";
// Jewellery library: six realistic pieces in gold, rose gold and silver. The visitor's
// typed name is laser-engraved onto whichever piece is showing.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Beam, circlePath, Engraver, PAL, Sparks, type Op } from "../three/kit";
import { damp, FireMeter, itemPresence, local, MarkPace, markTarget, type StoryState } from "./store";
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
const JEWEL_MARK_SECONDS = 4.8; // one name, engraved at half the old 2.4 s pace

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
        e.texture.offset.set(0, 0.5); // centre the name on the outer equator of the band
      }
      return e;
    });
  }, []);

  const mats = useMemo(() => {
    const m = (c: string, map?: THREE.Texture, rough = 0.26) =>
      new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: rough, clearcoat: 0.3, clearcoatRoughness: 0.2, envMapIntensity: 2.2, ...(map ? { map } : {}) });
    return {
      gold: m(METAL.gold),
      rose: m(METAL.rose),
      silver: m(METAL.silver, undefined, 0.34),
      jig: new THREE.MeshStandardMaterial({ color: "#121316", metalness: 0.6, roughness: 0.55 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#b9bdc5", metalness: 0.85, roughness: 0.38 }),
      wrap: engravers.map((e, k) => (PIECES[k].mode === "flat" ? null : m(METAL[PIECES[k].metal], e.texture, PIECES[k].mode === "wrapBangle" ? 0.34 : 0.24))),
      decal: engravers.map((e, k) =>
        PIECES[k].mode === "flat"
          ? new THREE.MeshStandardMaterial({ map: e.texture, transparent: true, alphaTest: 0.2, metalness: 0.1, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, emissive: "#ffffff", emissiveMap: e.heat, emissiveIntensity: 2.6 })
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
      engravers.forEach((e) => e.dispose());
      Object.values(geos).forEach((g) => g.dispose());
    },
    [engravers, geos],
  );

  const roots = useRef<(THREE.Group | null)[]>([]);
  const turn = useRef<(THREE.Group | null)[]>([]);
  const S = useRef({ lastK: -1, stamp: 0, replayAt: -10, angle: 0, names: PIECES.map(() => "") });
  const sm = useRef(0.2);
  const fire = useMemo(() => new FireMeter(), []);
  const paces = useMemo(() => PIECES.map(() => new MarkPace()), []);
  const replay = useMemo(() => new MarkPace(JEWEL_MARK_SECONDS), []);
  const on = useRef(0);
  const a = useMemo(() => new THREE.Vector3(), []);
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

    // scroll starts each piece's engraving and the laser finishes it at its own pace; a freshly typed name
    // is engraved again from the start on the current piece
    let head: [number, number] | null = null;
    PIECES.forEach((p, j) => {
      if (Math.abs(j + 0.5 - f) > 1.3) return;
      if (st8.names[j] !== name) {
        st8.names[j] = name;
        engravers[j].setOps(p.ops(name));
      }
      if (j === k && st8.replayAt === now) replay.value = 0;
      let pr = paces[j].update(markTarget(f, j), dt);
      if (j === k && replay.value < 1 && st8.replayAt > 0) pr = Math.min(pr, replay.update(1, dt)); // typed name re-engraves
      const h = engravers[j].draw(pr);
      if (j === k) head = h ?? null;
    });
    const prog = st8.replayAt > 0 && replay.value < 1 ? Math.min(paces[k].value, replay.value) : paces[k].value;
    on.current = fire.update(prog, dt);
    s.laser[i] = inView ? on.current : 0;
    const hd = head as [number, number] | null;
    const [u, v] = hd ?? engravers[k].head;
    const marking = prog > 0.001 && prog < 0.999;

    // orientation: wrap pieces track the engraving point; flat pieces face the laser
    // ring: column u sits at angle 2πu round the band, so turn by π/2 − 2πu to bring it to the top;
    // bangle: column u sits at angle 2πu round the cylinder, at the top when turned by −2πu
    let target = 0;
    if (piece.mode === "wrapRing") target = Math.PI / 2 - u * Math.PI * 2;
    if (piece.mode === "wrapBangle") target = -u * Math.PI * 2;
    if (marking || piece.mode === "flat") {
      let d = target - st8.angle;
      if (piece.mode !== "flat") {
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
      }
      st8.angle += d * (1 - Math.exp(-dt * (marking ? 28 : 3)));
    } else st8.angle += dt * 0.3;

    // pieces slide in under the lens and out the other side as you scroll (like a fixture changer)
    PIECES.forEach((p, j) => {
      const g = roots.current[j];
      const tr = turn.current[j];
      if (!g || !tr) return;
      const off = j + 0.5 - f;
      const pres = itemPresence(off);
      g.visible = pres > 0.002;
      if (!g.visible) return;
      g.position.set(off * 2.6, 0, -Math.abs(off) * 0.9); // slide in from one side, out the other, under the lens
      g.scale.setScalar(Math.max(0.0001, pres));
      // arriving / leaving pieces twist about their own axis: flat pieces about the face normal (z),
      // the ring about its axis (z), the bangle about its axis (y) — never tipping onto an edge
      const spin = off * 2.4;
      const turnAngle = j === k ? st8.angle : st8.angle + spin;
      if (p.mode === "wrapRing") tr.rotation.set(0, 0, turnAngle);
      else if (p.mode === "wrapBangle") tr.rotation.set(0, turnAngle, 0);
      else tr.rotation.set(0, 0, j === k ? 0 : spin);
    });

    // where the beam lands: exactly where the engraving is being drawn, from the piece's actual rotation
    const tr = turn.current[k];
    if (tr && sceneRoot.current) {
      const phi = u * Math.PI * 2;
      if (piece.mode === "wrapRing") tmp.set(Math.cos(phi) * 1.055, Math.sin(phi) * 1.055, 0);
      else if (piece.mode === "wrapBangle") tmp.set(Math.sin(phi) * 0.905, (0.5 - v) * 0.55, Math.cos(phi) * 0.905);
      else {
        const fl = piece.flat!;
        tmp.set(fl.cx + (u - 0.5) * fl.w, fl.cy + (0.5 - v) * fl.h, fl.z);
      }
      tr.updateWorldMatrix(true, false);
      b.copy(sceneRoot.current.worldToLocal(tr.localToWorld(tmp)));
      // the lens is straight above the fixture, out of frame: 4.2 units clears the top edge without the beam
      // reaching towards the camera (where perspective would swing it sideways)
      a.set(b.x, b.y + 4.2, b.z);
    }
  });

  const decalZ = (k: number, z: number) => <mesh geometry={geos.plane} material={mats.decal[k]!} position={[0, 0, z]} scale={[PIECES[k].flat!.w, PIECES[k].flat!.h, 1]} />;
  const set = (arr: React.RefObject<(THREE.Group | null)[]>, j: number) => (g: THREE.Group | null) => {
    arr.current[j] = g;
  };
  // black anodised fixture plate the flat pieces lie on (top surface at y = top)
  const jig = (top: number) => <mesh material={mats.jig} position={[0, top - 0.04, 0]}><boxGeometry args={[2.4, 0.08, 1.7]} /></mesh>;
  // ring / bangle on a rotary: a tapered steel mandrel (narrow tip toward the camera) that the piece wedges
  // onto at radius r, held in a three-jaw chuck on the rotary drive behind it
  const mandrel = (r: number, y: number) => (
    <group position={[0, y, 0]}>
      {/* cylinder +y maps to +z (toward the camera): radiusTop is the front end */}
      <mesh material={mats.chrome} position={[0, 0, 0.17]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 0.74, r, 0.34, 48]} /></mesh>
      <mesh material={mats.chrome} position={[0, 0, -0.45]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r * 1.16, 0.9, 48]} /></mesh>
      <mesh material={mats.jig} position={[0, 0, -1.04]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 1.16 + 0.16, r * 1.16 + 0.16, 0.28, 48]} /></mesh>
      {[0, 1, 2].map((j) => {
        const ang = Math.PI / 2 + (j * Math.PI * 2) / 3;
        const rr = r * 1.16 + 0.05;
        return <mesh key={j} material={mats.chrome} position={[Math.cos(ang) * rr, Math.sin(ang) * rr, -0.86]} rotation={[0, 0, ang]}><boxGeometry args={[0.16, 0.1, 0.14]} /></mesh>;
      })}
      <mesh material={mats.jig} position={[0, 0, -1.45]}><boxGeometry args={[0.9, 0.9, 0.55]} /></mesh>
    </group>
  );

  return (
    // Jewellery is small: this is a close-up with the lens far overhead. The whole fixture tilts toward the
    // camera (like looking down at the bench), while the lens still points straight down at each piece.
    <group ref={sceneRoot} rotation={[0.62, 0, 0]}>
      {/* 1. band ring on a mandrel, axis toward the camera, marked on top */}
      <group ref={set(roots, 0)}>
        <group position={[0, 0.3, 0]} rotation={[0, Math.PI, 0]}>
          <group ref={set(turn, 0)}>
            <mesh geometry={geos.band} material={mats.wrap[0]!} />
            <mesh geometry={geos.bandInner} material={mats.gold} />
          </group>
        </group>
        {mandrel(0.62, 0.3)}
      </group>

      {/* 2. signet ring: face up in the fixture */}
      <group ref={set(roots, 1)}>
        <group position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={1.35}>
          <group ref={set(turn, 1)}>
            <mesh geometry={geos.signetBand} material={mats.gold} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.66]} />
            <mesh geometry={geos.signetFace} material={mats.gold} rotation={[Math.PI / 2, 0, 0]} />
            {decalZ(1, 0.092)}
          </group>
        </group>
      </group>

      {/* 3. round pendant, face up */}
      <group ref={set(roots, 2)}>
        <group position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <group ref={set(turn, 2)}>
            <mesh geometry={geos.disc} material={mats.gold} rotation={[Math.PI / 2, 0, 0]} />
            {decalZ(2, 0.037)}
            <mesh geometry={geos.bail} material={mats.gold} position={[0, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]} />
          </group>
        </group>
        {jig(0.005)}
      </group>

      {/* 4. heart locket, face up */}
      <group ref={set(roots, 3)}>
        <group position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <group ref={set(turn, 3)}>
            <mesh geometry={geos.heart} material={mats.rose} />
            {decalZ(3, 0.102)}
            <mesh geometry={geos.bail} material={mats.rose} position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} />
          </group>
        </group>
        {jig(0.0)}
      </group>

      {/* 5. bangle on a mandrel, axis toward the camera, marked on top */}
      <group ref={set(roots, 4)}>
        <group position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.72, 1]}>
          <group ref={set(turn, 4)}>
            <mesh geometry={geos.bangleOuter} material={mats.wrap[4]!} />
            <mesh geometry={geos.bangleInner} material={mats.rose} />
            <mesh geometry={geos.bangleEdge} material={mats.rose} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.275, 0]} />
            <mesh geometry={geos.bangleEdge} material={mats.rose} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.275, 0]} />
          </group>
        </group>
        {mandrel(0.8, 0.35)}
      </group>

      {/* 6. silver bar, face up */}
      <group ref={set(roots, 5)}>
        <group position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <group ref={set(turn, 5)}>
            <mesh geometry={geos.bar} material={mats.silver} />
            {decalZ(5, 0.047)}
            <mesh geometry={geos.bail} material={mats.silver} position={[-0.72, 0.25, 0]} rotation={[Math.PI / 2, 0, 0]} />
            <mesh geometry={geos.bail} material={mats.silver} position={[0.72, 0.25, 0]} rotation={[Math.PI / 2, 0, 0]} />
          </group>
        </group>
        {jig(0.0)}
      </group>
      <pointLight position={[1.8, 1.8, 2.4]} intensity={7} color="#ffffff" distance={8} />
      <pointLight position={[-2.2, 0.5, 1.5]} intensity={4} color="#ffffff" distance={7} />
      <pointLight position={[0, 2.6, -0.6]} intensity={5} color="#ffffff" distance={7} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} width={2.5} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.yellow} normal={[0, 1, 0]} count={160} size={3} />
    </group>
  );
}

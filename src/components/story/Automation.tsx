"use client";
// Mark → Label → Log: one operator trigger (F12 / USB footswitch) marks the part,
// detects completion, prints a matching 100 × 50 mm barcode label and appends a
// tamper-evident row to a CSV audit log. Fully scroll-driven.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Beam, Engraver, Label, PAL, Sparks } from "../three/kit";
import LaserMachine, { LENS_Y } from "../three/LaserMachine";
import { FireMeter, local, MarkPace, smooth, type StoryState } from "./store";

type V2 = [number, number];
const SERIAL = "SN-260417-0042";
const STEPS = ["TRIGGER", "MARK", "DETECT", "PRINT", "LOG"];
// phase windows inside the chapter (0..1 of the hold before the camera moves on)
const W = { trig: [0.02, 0.12], mark: [0.12, 0.48], detect: [0.48, 0.56], print: [0.56, 0.78], log: [0.78, 0.95] } as const;
const win = (p: number, [a, b]: readonly [number, number]) => Math.max(0, Math.min(1, (p - a) / (b - a)));

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { c, x: c.getContext("2d")!, t };
}

function code128(x: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number) {
  let px = x0, k = 0;
  while (px < x0 + w) {
    const bw = (((k * 7919) % 4) + 1) * 2.2;
    if (k % 2 === 0) x.fillRect(px, y0, bw, h);
    px += bw;
    k++;
  }
}

export function AutomationScene({ s, i }: { s: StoryState; i: number }) {
  const eng = useMemo(() => {
    if (typeof document === "undefined") return null;
    const e = new Engraver(256, { bg: null, mark: "#f2f3f6", glow: "rgba(140,189,255,.95)", aspect: 2.4 });
    const dm: V2[][] = [];
    let r = 17;
    const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (let row = 0; row < 14; row++) {
      let c = 0;
      while (c < 14) {
        const on = c === 0 || row === 13 || (row === 0 ? c % 2 === 0 : c === 13 ? row % 2 === 1 : rnd() > 0.5);
        if (!on) { c++; continue; }
        const st = c;
        while (c < 14 && (c === 0 || row === 13 || rnd() > 0.45)) c++;
        const y = 0.12 + (row + 0.5) * (0.76 / 14);
        dm.push([[0.04 + (st * 0.76) / 14 / 2.4, y], [0.04 + (c * 0.76) / 14 / 2.4, y]]);
      }
    }
    e.setOps([
      ...dm.map((pts) => ({ kind: "path" as const, pts, width: 0.05 })),
      { kind: "text", text: SERIAL, x: 0.4, y: 0.32, size: 0.17 },
      { kind: "text", text: "PN 4471-B · LOT 26A", x: 0.4, y: 0.58, size: 0.12 },
      { kind: "text", text: "2026-11-14 14:32", x: 0.4, y: 0.8, size: 0.12 },
    ]);
    return e;
  }, []);

  // printed label (100 × 50 mm), status panel and CSV log panel
  const cv = useMemo(() => {
    if (typeof document === "undefined") return null;
    const label = makeCanvas(800, 400);
    const { x } = label;
    x.fillStyle = "#f7f7f4";
    x.fillRect(0, 0, 800, 400);
    x.fillStyle = "#111";
    x.font = "700 46px Arial";
    x.fillText("MOTHERCAD · PART LABEL", 36, 70);
    x.font = "600 30px Arial";
    x.fillText("PN 4471-B   ·   LOT 26A   ·   QTY 1", 36, 120);
    code128(x, 36, 150, 560, 140);
    x.font = "700 38px Arial";
    x.fillText(SERIAL, 36, 340);
    x.font = "600 24px Arial";
    x.fillText("100 × 50 mm", 640, 370);
    for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) if ((a * 31 + b * 17) % 3 !== 0 || a === 0 || b === 11) x.fillRect(620 + a * 12, 150 + b * 12, 12, 12);
    label.t.needsUpdate = true;
    return { label, status: makeCanvas(1024, 200), log: makeCanvas(1024, 520) };
  }, []);
  useEffect(() => () => {
    eng?.dispose();
    if (cv) [cv.label, cv.status, cv.log].forEach((k) => k.t.dispose());
  }, [eng, cv]);

  const M = useMemo(() => ({
    steel: new THREE.MeshStandardMaterial({ color: "#c3c7cd", metalness: 1, roughness: 0.3 }),
    black: new THREE.MeshPhysicalMaterial({ color: "#16171b", metalness: 0.6, roughness: 0.45, clearcoat: 0.3 }),
    printer: new THREE.MeshPhysicalMaterial({ color: "#e7e8ec", metalness: 0.05, roughness: 0.5, clearcoat: 0.4 }),
    key: new THREE.MeshPhysicalMaterial({ color: "#1d1e22", roughness: 0.55, clearcoat: 0.3 }),
    pedal: new THREE.MeshStandardMaterial({ color: "#f2c230", metalness: 0.3, roughness: 0.45 }),
    decal: eng ? new THREE.MeshStandardMaterial({ map: eng.texture, transparent: true, alphaTest: 0.2, roughness: 0.8, emissive: "#ffffff", emissiveMap: eng.heat, emissiveIntensity: 2.6, polygonOffset: true, polygonOffsetFactor: -2 }) : null,
    label: cv ? new THREE.MeshStandardMaterial({ map: cv.label.t, roughness: 0.7 }) : null,
    status: cv ? new THREE.MeshBasicMaterial({ map: cv.status.t, transparent: true, toneMapped: false }) : null,
    log: cv ? new THREE.MeshBasicMaterial({ map: cv.log.t, transparent: true, toneMapped: false }) : null,
  }), [eng, cv]);
  useEffect(() => () => Object.values(M).forEach((m) => m?.dispose()), [M]);

  const decalRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<THREE.Mesh>(null);
  const pedalTop = useRef<THREE.Mesh>(null);
  const keyRef = useRef<THREE.Group>(null);
  const led = useRef<THREE.MeshBasicMaterial>(null);
  const sceneRoot = useRef<THREE.Group>(null);
  const lastDraw = useRef(-1);
  const fire = useMemo(() => new FireMeter(), []);
  const timeline = useMemo(() => new MarkPace(), []); // synced to scroll
  const on = useRef(0);
  const a = useMemo(() => new THREE.Vector3(0, 2.13 + LENS_Y, 0.55), []); // lens exit
  const b = useMemo(() => new THREE.Vector3(), []);

  useFrame((st, dtRaw) => {
    if (!eng || !cv || !sceneRoot.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    // the trigger → mark → label → log cycle follows scroll
    const p = timeline.update(t / 0.66, dt);

    const trig = win(p, W.trig), mark = win(p, W.mark), det = win(p, W.detect), pr = win(p, W.print), lg = win(p, W.log);
    // trigger: pedal press + F12 key press
    const press = Math.sin(Math.PI * trig);
    if (pedalTop.current) pedalTop.current.rotation.x = -0.2 + press * 0.16;
    if (keyRef.current) keyRef.current.position.y = 0.9 - press * 0.03;
    // marking
    const head = eng.draw(smooth(mark));
    on.current = fire.update(mark, dt);
    s.laser[i] = inView ? on.current : 0;
    if (head && decalRef.current) b.copy(sceneRoot.current.worldToLocal(decalRef.current.localToWorld(new THREE.Vector3(head[0] - 0.5, 0.5 - head[1], 0.002))));
    // label feeds out of the printer
    if (labelRef.current) {
      const out = smooth(pr);
      labelRef.current.position.set(1.55, 0.06 + out * 0.02, 0.14 + out * 0.42);
      labelRef.current.scale.set(1, Math.max(0.001, out), 1);
      labelRef.current.visible = out > 0.01;
    }
    if (led.current) led.current.color.set(pr > 0 && pr < 1 && Math.sin(st.clock.elapsedTime * 18) > 0 ? "#3dff8a" : det >= 1 ? "#3dff8a" : "#2a2c31");

    if (Math.abs(p - lastDraw.current) < 0.0008) return;
    lastDraw.current = p;
    // status pipeline panel
    {
      const { x, t: tex } = cv.status;
      x.clearRect(0, 0, 1024, 200);
      const stage = trig < 1 ? 0 : mark < 1 ? 1 : det < 1 ? 2 : pr < 1 ? 3 : 4;
      STEPS.forEach((name, j) => {
        const cx = 100 + j * 206;
        const done = j < stage || (j === 4 && lg >= 1);
        x.fillStyle = done ? "rgba(61,255,138,.18)" : j === stage ? "rgba(82,145,255,.35)" : "rgba(255,255,255,.06)";
        x.strokeStyle = done ? "#3dff8a" : j === stage ? "#7baaff" : "rgba(255,255,255,.25)";
        x.lineWidth = 3;
        x.beginPath();
        x.roundRect(cx - 88, 30, 176, 70, 35);
        x.fill();
        x.stroke();
        x.fillStyle = "#fff";
        x.font = "700 26px Arial";
        x.textAlign = "center";
        x.fillText(done ? `${name} ✓` : name, cx, 74);
        if (j < 4) { x.fillStyle = "rgba(123,170,255,.8)"; x.fillText("→", cx + 103, 74); }
      });
      x.font = "600 28px Arial";
      x.fillStyle = "rgba(255,255,255,.75)";
      const cyc = (mark * 5).toFixed(1);
      x.fillText(stage === 0 ? "Waiting for F12 / footswitch…" : stage === 1 ? `Marking ${SERIAL} · cycle ${cyc} / 5.0 s` : stage === 2 ? "Mark complete detected" : stage === 3 ? "Printing 100 × 50 mm label…" : "Audit record written", 512, 160);
      tex.needsUpdate = true;
    }
    // CSV audit log panel
    {
      const { x, t: tex } = cv.log;
      x.clearRect(0, 0, 1024, 520);
      x.fillStyle = "rgba(14,12,24,.85)";
      x.beginPath();
      x.roundRect(0, 0, 1024, 520, 28);
      x.fill();
      x.strokeStyle = "rgba(123,170,255,.5)";
      x.lineWidth = 3;
      x.stroke();
      x.fillStyle = "#9bbfff";
      x.font = "700 30px Arial";
      x.textAlign = "left";
      x.fillText("audit_log.csv", 36, 56);
      x.font = "600 22px monospace";
      x.fillStyle = "rgba(255,255,255,.5)";
      x.fillText("timestamp            serial            mark  label  sha256", 36, 104);
      const rows = [
        ["14:31:22", "SN-260417-0039", "9f3a…c1"],
        ["14:31:31", "SN-260417-0040", "41be…07"],
        ["14:31:40", "SN-260417-0041", "d2c8…9a"],
      ];
      rows.forEach((r, j) => {
        x.fillStyle = "rgba(255,255,255,.72)";
        x.fillText(`2026-11-14 ${r[0]}  ${r[1]}  OK    OK     ${r[2]}`, 36, 150 + j * 48);
      });
      if (lg > 0) {
        const y = 150 + 3 * 48;
        x.fillStyle = `rgba(82,145,255,${0.35 * lg})`;
        x.fillRect(24, y - 32, 976, 44);
        const full = `2026-11-14 14:32:07  ${SERIAL}  OK    OK     7e10…f4`;
        x.fillStyle = "#ffffff";
        x.fillText(full.slice(0, Math.ceil(full.length * lg)), 36, y);
      }
      x.fillStyle = "rgba(61,255,138,.85)";
      x.font = "600 22px Arial";
      x.fillText(lg >= 1 ? "✓ chained hash verified · tamper-evident" : "", 36, 470);
      tex.needsUpdate = true;
    }
  });

  if (!eng || !cv || !M.decal || !M.label || !M.status || !M.log) return null;
  return (
    <group ref={sceneRoot}>
      {/* workbench */}
      <mesh material={M.black} position={[0, -0.12, 0]}><boxGeometry args={[4.2, 0.12, 2]} /></mesh>
      {/* steel nameplate on a fixture under the laser */}
      <mesh material={M.black} position={[0, -0.03, 0.55]}><boxGeometry args={[1.25, 0.06, 0.7]} /></mesh>
      <mesh material={M.steel} position={[0, 0.02, 0.55]}><boxGeometry args={[1.0, 0.04, 0.42]} /></mesh>
      <mesh ref={decalRef} material={M.decal} position={[0, 0.0405, 0.55]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.96, 0.4, 1]}><planeGeometry args={[1, 1]} /></mesh>
      <LaserMachine position={[0, 2.13, 0.55]} reach={1.6} drop={2.6} armAngle={i % 2 ? 0.8 : -0.8} />

      {/* footswitch on the floor + F12 key */}
      <group position={[-1.65, -0.08, 0.9]}>
        <RoundedBox args={[0.4, 0.06, 0.55]} radius={0.02} material={M.black} />
        <mesh ref={pedalTop} material={M.pedal} position={[0, 0.07, 0.02]} rotation={[-0.2, 0, 0]}><boxGeometry args={[0.34, 0.03, 0.46]} /></mesh>
      </group>
      <group ref={keyRef} position={[-1.55, 0.9, 0.4]} rotation={[0.5, 0.35, 0]}>
        <RoundedBox args={[0.3, 0.12, 0.3]} radius={0.04} material={M.key} />
        <Label text="F12" color="#ffffff" width={0.16} position={[0, 0.061, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>

      {/* thermal label printer */}
      <group position={[1.55, 0.18, -0.15]}>
        <RoundedBox args={[0.7, 0.42, 0.62]} radius={0.06} material={M.printer} />
        <mesh material={M.black} position={[0, -0.07, 0.312]}><boxGeometry args={[0.5, 0.025, 0.01]} /></mesh>
        <mesh position={[0.25, 0.14, 0.312]}><circleGeometry args={[0.02, 16]} /><meshBasicMaterial ref={led} color="#2a2c31" toneMapped={false} /></mesh>
        <Label text="Thermal" color="#16171b" width={0.2} position={[-0.18, 0.12, 0.313]} />
      </group>
      <mesh ref={labelRef} material={M.label} rotation={[-Math.PI / 2 + 0.2, 0, 0]} visible={false}>
        <planeGeometry args={[0.48, 0.24]} />
      </mesh>

      {/* status pipeline + CSV log panels */}
      <mesh material={M.status} position={[0, 2.95, -0.4]}><planeGeometry args={[3.2, 0.62]} /></mesh>
      <mesh material={M.log} position={[1.75, 1.45, -0.9]} rotation={[0, -0.35, 0]}><planeGeometry args={[1.9, 0.96]} /></mesh>

      <pointLight position={[1.4, 2.2, 2.4]} intensity={8} color="#ffffff" distance={9} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} count={220} />
    </group>
  );
}

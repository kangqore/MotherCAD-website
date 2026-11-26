"use client";
// Hero hologram: the MotherCAD galvo marker assembles itself, marks a plate on a loop,
// and opens into an exploded view as you scroll ("Watch MotherCAD mark").
import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import Machine, { type MachineState } from "./three/Machine";
import { sound } from "@/lib/sound";

function Rig({ scroll }: { scroll: React.RefObject<number> }) {
  const g = useRef<THREE.Group>(null);
  const st = useRef<MachineState>({ explode: 1, mark: 0, on: 0 });
  const visible = useRef(true);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const sc = scroll.current ?? 0;
    // intro: exploded → assembled over 2.2s
    const intro = Math.max(0, 1 - t / 2.2);
    const introE = intro * intro * (3 - 2 * intro);
    // marking loop: 12 s marking, 1.6 s hold, repeat (starts after assembly)
    const MARK = 12, HOLD = 1.6;
    const cyc = Math.max(0, t - 2.4) % (MARK + HOLD);
    const mark = Math.min(1, cyc / MARK);
    const on = t > 2.4 && cyc < MARK ? 1 : 0;
    st.current = { explode: Math.max(introE, Math.min(1, sc * 1.4)), mark, on: on * (1 - Math.min(1, sc * 2)) };
    // only drive the sound while the hero is on screen; hand off cleanly once when leaving
    const nowVisible = sc < 1.1;
    if (nowVisible) sound?.laser(st.current.on * 0.8);
    else if (visible.current) sound?.laser(0);
    visible.current = nowVisible;
    if (g.current) {
      g.current.rotation.y = -0.55 + Math.sin(t * 0.25) * 0.12 + sc * 1.3;
      g.current.position.y = Math.sin(t * 0.8) * 0.04 - sc * 0.6;
    }
  });

  return (
    <group ref={g} scale={0.64}>
      <Machine get={() => st.current} />
    </group>
  );
}

/**
 * The canvas spans the whole hero; this shifts the picture (without changing the perspective) so the machine
 * sits in the free area between the tagline and the cards, whatever the screen width. From 1208 px up the
 * hero content is a fixed 1208 px column, so that area is always centred 26 px left of the middle, 444 px down.
 */
export const HERO_SPOT = { dx: -26, y: 444 };
function Frame() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const cx = size.width / 2 + HERO_SPOT.dx, cy = HERO_SPOT.y;
    cam.setViewOffset(size.width, size.height, size.width / 2 - cx, size.height / 2 - cy, size.width, size.height);
    return () => cam.clearViewOffset();
  }, [camera, size]);
  return null;
}

export default function HeroMachine() {
  const scroll = useRef(0);
  const [running, setRunning] = useState(true);
  useEffect(() => {
    // pause rendering entirely once the hero has scrolled well out of view
    const check = () => setRunning(window.scrollY < window.innerHeight * 1.6);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  useEffect(() => {
    const on = () => (scroll.current = window.scrollY / Math.max(1, window.innerHeight));
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      sound?.laser(0);
    };
  }, []);

  return (
    <Canvas
      className="!pointer-events-none"
      dpr={[1, 1.5]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      frameloop={running ? "always" : "never"}
      camera={{ position: [5.6, 3.6, 7.6], fov: 30 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.45, 0)}
    >
      <Frame />
      <Rig scroll={scroll} />
    </Canvas>
  );
}

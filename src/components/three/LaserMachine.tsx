"use client";
// Realistic fiber galvo laser marker, built from code: black anodized scan head with
// silver galvo motors, F-theta lens with coated glass, beam expander, armoured fiber,
// cantilever arm on a Z-column with linear rail and handwheel.
// The lens glass sits at local (0, LENS_Y, 0): scenes start their laser shot there (position.y + LENS_Y × scale).
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";

let shared: ReturnType<typeof build> | null = null;
let users = 0;

function labelTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ffffff";
  x.font = "700 64px Arial";
  x.textBaseline = "middle";
  x.fillText("MOTHERCAD", 24, 62);
  x.fillStyle = "#7baaff";
  x.font = "600 30px Arial";
  x.fillText("FIBER · GALVO · 50W", 26, 122);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function build() {
  const label = labelTexture();
  return {
    label,
    mats: {
      anodized: new THREE.MeshPhysicalMaterial({ color: "#16171b", metalness: 0.75, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
      alu: new THREE.MeshStandardMaterial({ color: "#b8bcc3", metalness: 1, roughness: 0.32 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#e4e7eb", metalness: 1, roughness: 0.14 }),
      rubber: new THREE.MeshStandardMaterial({ color: "#0b0b0d", metalness: 0.1, roughness: 0.75 }),
      lensGlass: new THREE.MeshPhysicalMaterial({ color: "#1f3255", metalness: 0.3, roughness: 0.04, iridescence: 0.8, iridescenceIOR: 1.6, clearcoat: 1 }),
      led: new THREE.MeshBasicMaterial({ color: "#5291ff", toneMapped: false }),
      ledGreen: new THREE.MeshBasicMaterial({ color: "#3dff8a", toneMapped: false }),
      label: new THREE.MeshBasicMaterial({ map: label, transparent: true, toneMapped: false }),
    },
    fiber: (() => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.05, -0.62),
        new THREE.Vector3(0, 0.25, -0.95),
        new THREE.Vector3(0.12, 0.55, -1.2),
        new THREE.Vector3(0.18, 0.75, -1.6),
      ]);
      return new THREE.TubeGeometry(curve, 64, 0.03, 12, false);
    })(),
  };
}

/** Height of the F-theta lens glass below the head's origin (model units). The beam leaves from here. */
export const LENS_Y = -0.372;

export default function LaserMachine({
  scale = 1,
  reach = 1.6,
  drop = 3,
  armAngle = 0,
  carriageRef,
  ...props
}: {
  /** the head and its arm slide on the Z column: move this group's y to refocus (model units) */
  carriageRef?: React.Ref<THREE.Group>;
  scale?: number;
  /** arm length from the head back to the column */
  reach?: number;
  /** column length below the arm (down to the machine base) */
  drop?: number;
  /** swing the arm + column around the head (radians) to keep the column out of the way */
  armAngle?: number;
} & React.ComponentProps<"group">) {
  const res = useMemo(() => {
    if (typeof document === "undefined") return null;
    if (!shared) shared = build();
    return shared;
  }, []);
  useEffect(() => {
    users++;
    return () => {
      users--;
      if (users === 0 && shared) {
        Object.values(shared.mats).forEach((m) => m.dispose());
        shared.label.dispose();
        shared.fiber.dispose();
        shared = null;
      }
    };
  }, []);
  if (!res) return null;
  const { mats: M } = res;
  const colTop = 0.45;

  return (
    <group scale={scale} {...props}>
      <group ref={carriageRef}>
      {/* scan head body */}
      <RoundedBox args={[0.5, 0.36, 0.5]} radius={0.04} smoothness={4} material={M.anodized} position={[0, 0.02, 0]} />
      {/* silver side plate with cooling fins */}
      <mesh material={M.alu} position={[0.256, 0.02, 0]}><boxGeometry args={[0.012, 0.3, 0.44]} /></mesh>
      {Array.from({ length: 6 }, (_, k) => (
        <mesh key={k} material={M.alu} position={[0.27, -0.1 + k * 0.048, 0]}><boxGeometry args={[0.03, 0.012, 0.4]} /></mesh>
      ))}
      {/* galvo motors (X behind, Y on the side) */}
      <mesh material={M.chrome} position={[0, 0.08, -0.31]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.065, 0.065, 0.13, 32]} /></mesh>
      <mesh material={M.anodized} position={[0, 0.08, -0.385]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.055, 0.055, 0.03, 32]} /></mesh>
      <mesh material={M.chrome} position={[-0.31, -0.02, 0.05]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.065, 0.065, 0.13, 32]} /></mesh>
      {/* front label + status LEDs */}
      <mesh material={M.label} position={[0, 0.07, 0.252]}><planeGeometry args={[0.34, 0.106]} /></mesh>
      <mesh material={M.ledGreen} position={[-0.17, -0.08, 0.252]}><circleGeometry args={[0.012, 16]} /></mesh>
      <mesh material={M.led} position={[-0.13, -0.08, 0.252]}><circleGeometry args={[0.012, 16]} /></mesh>
      {/* F-theta lens: knurled barrel + coated glass */}
      <mesh material={M.anodized} position={[0, -0.21, 0]}><cylinderGeometry args={[0.13, 0.13, 0.08, 48]} /></mesh>
      {Array.from({ length: 3 }, (_, k) => (
        <mesh key={k} material={M.alu} position={[0, -0.18 - k * 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.132, 0.006, 8, 48]} /></mesh>
      ))}
      <mesh material={M.anodized} position={[0, -0.3, 0]}><cylinderGeometry args={[0.115, 0.125, 0.1, 48]} /></mesh>
      <mesh material={M.chrome} position={[0, -0.355, 0]}><cylinderGeometry args={[0.1, 0.115, 0.03, 48]} /></mesh>
      <mesh material={M.lensGlass} position={[0, -0.372, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.092, 48]} /></mesh>
      {/* beam expander + collimator going back to the fiber */}
      <mesh material={M.alu} position={[0, 0.05, -0.5]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.045, 0.045, 0.24, 32]} /></mesh>
      <mesh material={M.anodized} position={[0, 0.05, -0.64]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.055, 0.05, 0.06, 32]} /></mesh>
      <mesh geometry={res.fiber} material={M.rubber} />
      <group rotation={[0, armAngle, 0]}>
      {/* mounting clamp + cantilever arm back to the column */}
      <mesh material={M.anodized} position={[0, colTop - 0.12, -0.1]}><boxGeometry args={[0.22, 0.2, 0.3]} /></mesh>
      <mesh material={M.anodized} position={[0, colTop, -reach / 2]}><boxGeometry args={[0.2, 0.16, reach]} /></mesh>
      <mesh material={M.alu} position={[0, colTop + 0.081, -reach / 2]}><boxGeometry args={[0.12, 0.004, reach - 0.1]} /></mesh>
      </group>
      </group>
      {/* Z column with linear rail, lift screw, handwheel and base: stays put while the carriage moves */}
      <group rotation={[0, armAngle, 0]}>
      <group position={[0, 0, -reach]}>
        <mesh material={M.anodized} position={[0, colTop + 0.3 - (drop + 0.3) / 2, -0.12]}><boxGeometry args={[0.3, drop + 0.6, 0.24]} /></mesh>
        <mesh material={M.chrome} position={[0, colTop + 0.3 - (drop + 0.3) / 2, 0.005]}><boxGeometry args={[0.08, drop + 0.5, 0.02]} /></mesh>
        <mesh material={M.chrome} position={[0.1, colTop + 0.3 - (drop + 0.3) / 2, 0.01]}><cylinderGeometry args={[0.014, 0.014, drop + 0.5, 12]} /></mesh>
        <mesh material={M.anodized} position={[0, colTop + 0.62, -0.12]}><boxGeometry args={[0.36, 0.06, 0.3]} /></mesh>
        <group position={[0, colTop + 0.7, -0.12]}>
          <mesh material={M.chrome} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.11, 0.012, 10, 40]} /></mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} material={M.chrome} rotation={[0, (k * Math.PI) / 3, 0]}><boxGeometry args={[0.22, 0.012, 0.012]} /></mesh>
          ))}
          <mesh material={M.rubber} position={[0.11, 0.05, 0]}><cylinderGeometry args={[0.012, 0.012, 0.08, 10]} /></mesh>
        </group>
        <mesh material={M.anodized} position={[0, colTop - drop - 0.02, -0.1]}><boxGeometry args={[0.6, 0.06, 0.6]} /></mesh>
      </group>
      </group>
    </group>
  );
}

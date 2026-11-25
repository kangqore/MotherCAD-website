import Image from "next/image";
import { brand } from "@/lib/brand";

// The MotherCAD logo, always shown whole: badge, M and the MotherCAD name (public/brand/mothercad-logo.png)
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return <Image src="/brand/mothercad-logo.png" alt="" width={1024} height={1024} className={`${className} object-contain`} />;
}

// Text wordmark, coloured like the logo: "Mother" white, "CAD" cyan
export default function Logo({ version = true }: { version?: boolean }) {
  return (
    <span className="flex shrink-0 items-center gap-2 text-white">
      <LogoMark className="h-11 w-11" />
      <span className="font-display text-[22px] font-semibold leading-7 tracking-[-0.02em]">
        Mother<span className="text-[#01dcfa]">CAD</span>
      </span>
      {version && <sup className="-mt-3 text-xs text-white/80">{brand.version}</sup>}
    </span>
  );
}

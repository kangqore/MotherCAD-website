import Image from "next/image";
import { brand } from "@/lib/brand";

// MotherCAD "C" mark (public/brand/mothercad-c.png, trimmed from mothercad-favicon.png)
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return <Image src="/brand/mothercad-c.png" alt="" width={256} height={233} className={`${className} object-contain`} />;
}

// Text wordmark (the old image wordmark spelled the previous name)
export default function Logo({ version = true }: { version?: boolean }) {
  return (
    <span className="flex shrink-0 items-start gap-2 text-white">
      <LogoMark className="h-7 w-7" />
      <span className="font-display text-[22px] font-semibold leading-7 tracking-[-0.02em]">{brand.name}</span>
      {version && <sup className="mt-0.5 text-xs text-white/80">{brand.version}</sup>}
    </span>
  );
}

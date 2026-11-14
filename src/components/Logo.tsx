import Image from "next/image";
import { brand } from "@/lib/brand";

// Cadcom "C" mark (public/brand/cadcom-c.png, trimmed from cadcom-favicon.png)
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return <Image src="/brand/cadcom-c.png" alt="" width={256} height={233} className={`${className} object-contain`} />;
}

// Full Cadcom wordmark logo (public/brand/cadcom-wordmark.png, trimmed from cadcom-logo.png)
export default function Logo({ version = true }: { version?: boolean }) {
  return (
    <span className="flex items-start gap-1 text-white">
      <Image src="/brand/cadcom-wordmark.png" alt={brand.name} width={464} height={96} priority className="h-7 w-auto" />
      {version && <sup className="mt-0.5 text-xs text-white/80">{brand.version}</sup>}
    </span>
  );
}

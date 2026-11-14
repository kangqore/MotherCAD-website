import { brand } from "@/lib/brand";

// Placeholder mark: a stylised laser beam "C". Replace with the official logo.
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e44857" />
          <stop offset=".5" stopColor="#c711e1" />
          <stop offset="1" stopColor="#7f52ff" />
        </linearGradient>
      </defs>
      <path d="M28 6H10L4 16l6 10h18l-6-10z" fill="url(#cg)" />
      <circle cx="20" cy="16" r="3" fill="#fff" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="flex items-center gap-2 text-white">
      <LogoMark />
      <span className="text-[1.6rem] font-medium tracking-tight">{brand.name}</span>
      <sup className="-ml-1 text-xs text-white/80">{brand.version}</sup>
    </span>
  );
}

"use client";
import { usePathname } from "@/i18n/navigation";

/** Leaves out its children on pages where floating extras would cover the controls (e.g. /approve on a phone). */
export default function HideOn({ paths, children }: { paths: string[]; children: React.ReactNode }) {
  const path = usePathname();
  return paths.some((p) => path === p || path.startsWith(p + "/")) ? null : <>{children}</>;
}

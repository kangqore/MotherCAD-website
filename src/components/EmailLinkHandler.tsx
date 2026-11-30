"use client";
import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { readEmailLink } from "@/lib/auth";

/** On any page: when the visitor arrives from a reset-password or confirm-email link, take them to the right screen. */
export default function EmailLinkHandler() {
  const router = useRouter();
  useEffect(() => {
    if (!window.location.hash.includes("access_token") && !window.location.hash.includes("error")) return;
    readEmailLink().then((r) => {
      if (!r) return;
      if (r.kind === "recovery") router.push("/account/reset");
      else if (r.kind === "error") router.push(`/account?link=${encodeURIComponent(r.code || "error")}`);
      else router.push("/account?link=confirmed");
    });
  }, [router]);
  return null;
}

"use client";
import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { googleReturn, readEmailLink } from "@/lib/auth";

/** On any page: when the visitor arrives from a reset-password or confirm-email link, or comes back from
 *  "Continue with Google", take them to the right screen. */
export default function EmailLinkHandler() {
  const router = useRouter();
  useEffect(() => {
    // back from Google: the account page shows the result (it asks googleReturn() too and gets the same answer)
    const back = googleReturn();
    if (back) {
      if (window.location.pathname.replace(/\/$/, "") !== "/account") back.then(() => router.push("/account"));
      return;
    }
    if (!window.location.hash.includes("access_token") && !window.location.hash.includes("error")) return;
    readEmailLink().then((r) => {
      if (!r) return;
      if (r.kind === "recovery") router.push("/account/reset");
      else if (r.kind === "profile") router.push("/account");  // an account made with Google: its profile comes first
      else if (r.kind === "error") router.push(`/account?link=${encodeURIComponent(r.code || "error")}`);
      else router.push("/account?link=confirmed");
    });
  }, [router]);
  return null;
}

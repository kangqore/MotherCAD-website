import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "hi"],
  defaultLocale: "en",
  // No language in any address (mothercad.com/pricing in English and Hindi). The language is the visitor's
  // choice from the हिन्दी / English switch (remembered in a cookie), else their browser language.
  // Old /en/... and /hi/... links redirect to the plain address.
  localePrefix: "never",
});
export type Locale = (typeof routing.locales)[number];

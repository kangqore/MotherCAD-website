import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
// devIndicators: false hides the Next.js "N" developer button (dev server only)
const nextConfig: NextConfig = { devIndicators: false };
export default withNextIntl(nextConfig);

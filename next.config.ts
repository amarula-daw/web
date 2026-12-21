import type { NextConfig } from "next"

import { contentSecurityPolicy } from "./lib/csp"

/*
 * Every response: a Content-Security-Policy (lib/csp.ts; it also stops other
 * sites framing pages, while the landing page frames its own /demo), no MIME
 * sniffing, and no full URLs sent to other sites.
 */
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy({
      clerkPublishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
      development: process.env.NODE_ENV === "development",
      vercelPreview: process.env.VERCEL_ENV === "preview",
    }),
  },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
]

const nextConfig: NextConfig = {
  headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
}

export default nextConfig

/*
 * The site's Content-Security-Policy, sent with every response from
 * next.config.ts. Scripts load only from this site and the services it uses:
 * Clerk (its Frontend API serves clerk-js; bot protection and Turnstile),
 * Stripe (Clerk Billing's checkout), and on preview deployments the Vercel
 * Toolbar. Directives follow Clerk's CSP guide:
 * https://clerk.com/docs/guides/secure/best-practices/csp-headers
 *
 * 'unsafe-inline' scripts stay: the App Router's inline scripts need it
 * without per-request nonces, and nonces would make every page render
 * dynamically. Styles need it for Clerk's components. Stripe Checkout (the
 * license and Awma packs) is a form POST to /api/checkout that redirects to
 * checkout.stripe.com, so form-action allows it.
 */

type Directives = Record<string, string[]>

/** Clerk's Frontend API origin, from a publishable key (pk_test_/pk_live_ + base64 of "host$"). */
export function clerkFrontendApi(publishableKey: string | undefined) {
  const encoded = publishableKey?.match(/^pk_(?:test|live)_(.+)$/)?.[1]
  if (!encoded) return null
  try {
    const host = atob(encoded).replace(/\$$/, "")
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null
  } catch {
    return null
  }
}

export function contentSecurityPolicy({
  clerkPublishableKey,
  development = false,
  vercelPreview = false,
}: {
  clerkPublishableKey: string | undefined
  development?: boolean
  vercelPreview?: boolean
}) {
  const clerk = clerkFrontendApi(clerkPublishableKey)
  // Without a key (a build without Clerk configured), any Clerk instance.
  const clerkHosts = clerk ? [clerk] : ["https://*.clerk.accounts.dev"]
  const protect = "https://*.protect.clerk.com"
  const stripe = ["https://js.stripe.com", "https://*.js.stripe.com"]

  const directives: Directives = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      // React's dev build and Next's dev server evaluate code.
      ...(development ? ["'unsafe-eval'"] : []),
      // @vercel/analytics and speed-insights load debug scripts in development.
      ...(development ? ["https://va.vercel-scripts.com"] : []),
      ...clerkHosts,
      "https://challenges.cloudflare.com",
      protect,
      ...stripe,
    ],
    "connect-src": [
      "'self'",
      ...clerkHosts,
      // Bot protection also answers on ports other than 443.
      `${protect}:*`,
      "https://clerk-telemetry.com",
      "https://*.clerk-telemetry.com",
      "https://img.clerk.com",
      "https://api.stripe.com",
    ],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      "https://img.clerk.com",
      // Marketplace images are Convex file URLs.
      "https://*.convex.cloud",
    ],
    "font-src": ["'self'", "data:"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "media-src": ["'self'", "blob:", "data:"],
    "frame-src": [
      "'self'",
      "https://challenges.cloudflare.com",
      protect,
      ...stripe,
      "https://hooks.stripe.com",
    ],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    // Form posts that redirect count too: /api/checkout answers with Stripe Checkout.
    "form-action": ["'self'", "https://checkout.stripe.com"],
    // No framing by other sites; the landing page frames its own /demo.
    "frame-ancestors": ["'self'"],
  }

  if (vercelPreview) {
    // The Vercel Toolbar on preview deployments.
    const live = "https://vercel.live"
    directives["script-src"].push(live)
    directives["connect-src"].push(live, "wss://ws-us3.pusher.com")
    directives["img-src"].push(live, "https://vercel.com")
    directives["frame-src"].push(live)
    directives["style-src"].push(live)
    directives["font-src"].push(live, "https://assets.vercel.com")
  }

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ")
}

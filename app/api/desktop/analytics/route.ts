import { createHmac } from "node:crypto"

import { api } from "@/convex/_generated/api"
import { parseBatch } from "@/lib/desktop/analytics"
import { convexMutation } from "@/lib/desktop/convex"

/** Largest body taken: a full batch with room to spare. */
const MAX_BYTES = 512 * 1024

/**
 * Where a batch came from, for the per-network rate limit: the client's IP
 * (Vercel sets x-forwarded-for), hashed with the server secret so it isn't
 * stored.
 */
function sourceOf(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  return createHmac("sha256", process.env.CONVEX_SERVER_SECRET ?? "")
    .update(ip)
    .digest("hex")
    .slice(0, 32)
}

/**
 * POST /api/desktop/analytics: a batch of the desktop app's anonymous,
 * opt-in usage analytics (docs/analytics.md). No sign-in: batches carry a
 * random install id, never the account.
 */
export async function POST(request: Request) {
  const text = await request.text()
  if (text.length > MAX_BYTES)
    return Response.json({ error: "Too large" }, { status: 413 })

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return Response.json({ error: "Expected JSON" }, { status: 400 })
  }

  const batch = parseBatch(body)
  if ("error" in batch)
    return Response.json({ error: batch.error }, { status: 400 })

  const stored = await convexMutation(api.analytics.record, {
    ...batch,
    source: sourceOf(request),
  })
  if (!stored)
    return Response.json({ error: "Too many batches" }, { status: 429 })
  return new Response(null, { status: 204 })
}

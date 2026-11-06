import { auth } from "@clerk/nextjs/server"
import { ConvexError } from "convex/values"

import { api } from "@/convex/_generated/api"
import { normalizeCode } from "@/convex/liveSessionRules"
import { convexMutation } from "@/lib/desktop/convex"
import { getEntitlement } from "@/lib/desktop/entitlement"

/*
 * Shared by the /api/sessions routes: the desktop app's Clerk OAuth token
 * says who's in the session. Hosting comes with Awma + Cloud; joining needs
 * only an account. The rules about sessions are in convex/liveSessions.ts.
 */

export { displayName, jsonBody } from "@/lib/battles/api"

export const noStore = { "cache-control": "no-store" }

export const error = (status: number, message: string) =>
  Response.json({ error: message }, { status, headers: noStore })

/** Runs a session request for the signed-in user; Convex's rule errors become 400s. */
export async function asMember(
  handler: (userId: string) => Promise<Response>,
  { host = false } = {}
): Promise<Response> {
  const session = await auth({ acceptsToken: "oauth_token" })
  if (!session.isAuthenticated)
    return error(401, "Sign in to Amarula again to use live sessions.")
  if (host && !(await getEntitlement(session.userId)).active)
    return error(
      403,
      "Hosting live sessions comes with Awma + Cloud; subscribe on amarula.app to host one. Anyone with an account can join."
    )
  try {
    return await handler(session.userId)
  } catch (thrown) {
    if (thrown instanceof ConvexError && typeof thrown.data === "string")
      return error(400, thrown.data)
    throw thrown
  }
}

/** The code from a URL, or null when it can't be an invite code. */
export async function codeParam(params: Promise<{ code: string }>) {
  return normalizeCode((await params).code)
}

/** Polls the session for this user: their view of it, with the signals waiting for them. */
export async function sessionResponse(userId: string, code: string) {
  const session = await convexMutation(api.liveSessions.poll, { userId, code })
  if (!session) return error(404, "That session doesn't exist.")
  return Response.json({ session }, { headers: noStore })
}

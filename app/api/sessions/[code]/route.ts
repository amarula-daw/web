import { asMember, codeParam, error, sessionResponse } from "@/lib/sessions/api"

/**
 * POST /api/sessions/:code: the app's poll while in a session (about every
 * second). Marks the caller as here and returns the session as they see it,
 * with the WebRTC signals waiting for them (each handed over once).
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const code = await codeParam(params)
  if (!code) return error(404, "That session doesn't exist.")
  return asMember((userId) => sessionResponse(userId, code))
}

import { api } from "@/convex/_generated/api"
import { normalizeCode, signalKinds } from "@/convex/liveSessionRules"
import { convexMutation } from "@/lib/desktop/convex"
import {
  asMember,
  displayName,
  error,
  jsonBody,
  noStore,
  sessionResponse,
} from "@/lib/sessions/api"

const actions = ["join", "leave", "remove", "signal"] as const

/**
 * POST /api/sessions/:code/:action. join returns the session as the poll
 * does; the others return {}.
 *
 * - join, leave (the owner leaving ends it)
 * - remove { participantId }: the owner removes a guest, who can't rejoin
 * - signal { to, kind, sdp }: a WebRTC offer, answer or bye for another participant
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string; action: string }> }
) {
  const { code: rawCode, action: rawAction } = await params
  const code = normalizeCode(rawCode)
  const action = actions.find((item) => item === rawAction)
  if (!code) return error(404, "That session doesn't exist.")
  if (!action) return error(404, `Unknown session action '${rawAction}'`)
  const body = await jsonBody(request)

  return asMember(async (userId) => {
    switch (action) {
      case "join": {
        const joined = await convexMutation(api.liveSessions.join, {
          userId,
          code,
          name: await displayName(userId),
        })
        if (joined.error) return error(400, joined.error)
        return sessionResponse(userId, code)
      }
      case "leave":
        await convexMutation(api.liveSessions.leaveSession, { userId, code })
        break
      case "remove":
        if (typeof body.participantId !== "string")
          return error(400, "'participantId' must be a string")
        await convexMutation(api.liveSessions.remove, {
          userId,
          code,
          participantId: body.participantId,
        })
        break
      case "signal": {
        const { to, kind, sdp } = body
        const signalKind = signalKinds.find((item) => item === kind)
        if (typeof to !== "string" || typeof sdp !== "string" || !signalKind)
          return error(
            400,
            "'to' and 'sdp' must be strings and 'kind' offer, answer or bye"
          )
        await convexMutation(api.liveSessions.signal, {
          userId,
          code,
          to,
          kind: signalKind,
          sdp,
        })
        break
      }
    }
    return Response.json({}, { headers: noStore })
  })
}

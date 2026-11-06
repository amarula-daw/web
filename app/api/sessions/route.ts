import { api } from "@/convex/_generated/api"
import { convexMutation } from "@/lib/desktop/convex"
import { asMember, displayName, sessionResponse } from "@/lib/sessions/api"

/**
 * POST /api/sessions: opens a live session with the user as its owner
 * (leaving any session they were in) and returns it, invite code included.
 * Needs Awma + Cloud.
 */
export async function POST() {
  return asMember(
    async (userId) => {
      const code = await convexMutation(api.liveSessions.host, {
        userId,
        name: await displayName(userId),
      })
      return sessionResponse(userId, code)
    },
    { host: true }
  )
}

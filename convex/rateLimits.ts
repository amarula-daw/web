import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter"

import { components } from "./_generated/api"
import { MAX_FILES } from "./cloudRules"

/*
 * Per-user limits shared by battles, live sessions and cloud projects.
 * Calls refused by a limit throw; a call that consumes one and then fails
 * must return its error instead of throwing, or the consumption is undone.
 */
export const rateLimiter = new RateLimiter(components.rateLimiter, {
  /** Joining a battle or live session by invite code, so codes can't be found by trying them. */
  inviteJoins: { kind: "token bucket", rate: 10, period: MINUTE },
  /** Upload URLs for battle beats. */
  beatUploads: { kind: "token bucket", rate: 30, period: HOUR },
  /** Upload URLs for cloud files: one per new file in a save. */
  cloudUploads: { kind: "token bucket", rate: 2 * MAX_FILES, period: HOUR },
})

export const TOO_MANY_JOINS =
  "Too many tries at joining; wait a minute and try again"

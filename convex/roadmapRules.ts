import { v, type Infer } from "convex/values"

/*
 * The public roadmap's suggestion and vote rules, shared by the Convex
 * functions (convex/roadmap.ts) and the website's server actions.
 */

export const TITLE_MAX = 80
export const BODY_MAX = 1000
/** Suggestions one user can make a day. */
export const SUGGESTIONS_PER_DAY = 5
/** Votes (and unvotes) one user can cast a minute. */
export const VOTES_PER_MINUTE = 60
/** How many features the page can ask about at once. */
export const MAX_FEATURES = 500
/** How many suggestions the page lists, per sort. */
export const SUGGESTIONS_LISTED = 100

export const suggestionStatus = v.union(
  v.literal("open"),
  v.literal("planned"),
  v.literal("declined"),
  v.literal("shipped")
)
export type SuggestionStatus = Infer<typeof suggestionStatus>

export const suggestionStatuses: SuggestionStatus[] = [
  "open",
  "planned",
  "declined",
  "shipped",
]

/** A roadmap feature's id, as the desktop repo writes it. */
export const featureIdPattern = /^[a-z0-9][a-z0-9-]{0,79}$/

export type VoteTarget =
  { kind: "feature"; id: string } | { kind: "suggestion"; id: string }

/** "feature:<id>" or "suggestion:<docId>", or null when it's neither. */
export function parseTarget(target: string): VoteTarget | null {
  const colon = target.indexOf(":")
  if (colon < 0) return null
  const kind = target.slice(0, colon)
  const id = target.slice(colon + 1)
  if (kind === "feature" && featureIdPattern.test(id))
    return { kind: "feature", id }
  // Convex checks the id itself (normalizeId); this only keeps out junk.
  if (kind === "suggestion" && /^[A-Za-z0-9]{1,64}$/.test(id))
    return { kind: "suggestion", id }
  return null
}

export const featureTarget = (id: string) => `feature:${id}`
export const suggestionTarget = (id: string) => `suggestion:${id}`

/** Collapses whitespace runs inside a title; it's one line. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim()

/**
 * A suggestion's title and details, tidied, or the reason they can't be
 * posted. Lengths count characters as people see them.
 */
export function cleanSuggestion(
  title: string,
  body: string
): { ok: true; title: string; body: string } | { ok: false; error: string } {
  const cleanTitle = oneLine(title)
  const cleanBody = body.replace(/\r\n?/g, "\n").trim()
  if (!cleanTitle) return { ok: false, error: "Give your suggestion a title." }
  if ([...cleanTitle].length > TITLE_MAX)
    return {
      ok: false,
      error: `Keep the title to ${TITLE_MAX} characters or fewer.`,
    }
  if ([...cleanBody].length > BODY_MAX)
    return {
      ok: false,
      error: `Keep the details to ${BODY_MAX} characters or fewer.`,
    }
  return { ok: true, title: cleanTitle, body: cleanBody }
}

import { DAY, MINUTE, RateLimiter } from "@convex-dev/rate-limiter"
import { ConvexError, v } from "convex/values"

import { components } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server"
import {
  cleanSuggestion,
  featureIdPattern,
  featureTarget,
  MAX_FEATURES,
  parseTarget,
  SUGGESTIONS_LISTED,
  SUGGESTIONS_PER_DAY,
  suggestionStatus,
  suggestionTarget,
  VOTES_PER_MINUTE,
} from "./roadmapRules"
import { checkSecret, secretArg } from "./server"

/*
 * The public roadmap's suggestions and votes, called by the website's
 * server actions (app/roadmap/actions.ts) after Clerk says who's signed in
 * (userId). Features themselves come from the site's
 * data/public-roadmap.json; here they're only ids with vote counts.
 */

const rateLimiter = new RateLimiter(components.rateLimiter, {
  roadmapSuggestions: {
    kind: "fixed window",
    rate: SUGGESTIONS_PER_DAY,
    period: DAY,
  },
  roadmapVotes: {
    kind: "token bucket",
    rate: VOTES_PER_MINUTE,
    period: MINUTE,
  },
})

const fail = (message: string) => new ConvexError(message)

/** A suggestion as the page shows it: no user ids. */
function publicSuggestion(
  row: Doc<"roadmapSuggestions">,
  userId: string | null
) {
  return {
    id: row._id,
    title: row.title,
    body: row.body,
    authorName: row.authorName,
    status: row.status,
    featureId: row.featureId ?? null,
    votes: row.votes,
    createdAt: row.createdAt,
    mine: userId !== null && row.userId === userId,
  }
}

/**
 * Everything the roadmap page needs: the votes on its features (featureIds,
 * from the site's roadmap file), the top and newest suggestions (the page
 * sorts them), and which of those the user voted for (none when signed out).
 */
export const overview = query({
  args: {
    ...secretArg,
    userId: v.union(v.string(), v.null()),
    featureIds: v.array(v.string()),
  },
  handler: async (ctx, { secret, userId, featureIds }) => {
    checkSecret(secret)
    if (featureIds.length > MAX_FEATURES)
      throw fail(`The roadmap can show up to ${MAX_FEATURES} features`)
    const featureVotes: Record<string, number> = {}
    for (const featureId of new Set(featureIds)) {
      const row = await ctx.db
        .query("roadmapFeatureVotes")
        .withIndex("by_featureId", (q) => q.eq("featureId", featureId))
        .unique()
      if (row) featureVotes[featureId] = row.votes
    }
    const top = await ctx.db
      .query("roadmapSuggestions")
      .withIndex("by_votes")
      .order("desc")
      .take(SUGGESTIONS_LISTED)
    const newest = await ctx.db
      .query("roadmapSuggestions")
      .withIndex("by_createdAt")
      .order("desc")
      .take(SUGGESTIONS_LISTED)
    const suggestions = new Map<
      Id<"roadmapSuggestions">,
      Doc<"roadmapSuggestions">
    >()
    for (const row of [...top, ...newest]) suggestions.set(row._id, row)
    // Only the targets on the page, so however much someone has voted, what
    // they see matches what voting again would do.
    const voted: string[] = []
    if (userId)
      for (const target of [
        ...[...new Set(featureIds)].map(featureTarget),
        ...[...suggestions.keys()].map(suggestionTarget),
      ]) {
        const vote = await ctx.db
          .query("roadmapVotes")
          .withIndex("by_userId_and_target", (q) =>
            q.eq("userId", userId).eq("target", target)
          )
          .unique()
        if (vote) voted.push(target)
      }
    return {
      featureVotes,
      suggestions: [...suggestions.values()].map((row) =>
        publicSuggestion(row, userId)
      ),
      voted,
    }
  },
})

/** Adds the user's vote to a target, or takes it back if they'd voted. */
export const toggleVote = mutation({
  args: { ...secretArg, userId: v.string(), target: v.string() },
  handler: async (ctx, { secret, userId, target }) => {
    checkSecret(secret)
    const parsed = parseTarget(target)
    if (!parsed) throw fail("That isn't something you can vote for")

    let suggestion: Doc<"roadmapSuggestions"> | null = null
    if (parsed.kind === "suggestion") {
      const id = ctx.db.normalizeId("roadmapSuggestions", parsed.id)
      suggestion = id ? await ctx.db.get("roadmapSuggestions", id) : null
      if (!suggestion) throw fail("That suggestion doesn't exist anymore")
    }

    const { ok } = await rateLimiter.limit(ctx, "roadmapVotes", { key: userId })
    if (!ok) throw fail("That's a lot of votes at once. Try again in a minute.")

    const existing = await ctx.db
      .query("roadmapVotes")
      .withIndex("by_userId_and_target", (q) =>
        q.eq("userId", userId).eq("target", target)
      )
      .unique()
    const delta = existing ? -1 : 1
    if (existing) await ctx.db.delete("roadmapVotes", existing._id)
    else await ctx.db.insert("roadmapVotes", { userId, target })

    const votes = suggestion
      ? await addSuggestionVotes(ctx, suggestion, delta)
      : await addFeatureVotes(ctx, parsed.id, delta)
    return { voted: !existing, votes }
  },
})

async function addSuggestionVotes(
  ctx: MutationCtx,
  suggestion: Doc<"roadmapSuggestions">,
  delta: number
) {
  const votes = Math.max(0, suggestion.votes + delta)
  await ctx.db.patch("roadmapSuggestions", suggestion._id, { votes })
  return votes
}

async function addFeatureVotes(
  ctx: MutationCtx,
  featureId: string,
  delta: number
) {
  const row = await ctx.db
    .query("roadmapFeatureVotes")
    .withIndex("by_featureId", (q) => q.eq("featureId", featureId))
    .unique()
  const votes = Math.max(0, (row?.votes ?? 0) + delta)
  if (row) await ctx.db.patch("roadmapFeatureVotes", row._id, { votes })
  else await ctx.db.insert("roadmapFeatureVotes", { featureId, votes })
  return votes
}

/** Posts a suggestion, with its author's vote already on it. */
export const createSuggestion = mutation({
  args: {
    ...secretArg,
    userId: v.string(),
    authorName: v.string(),
    title: v.string(),
    body: v.string(),
  },
  handler: async (ctx, { secret, userId, authorName, title, body }) => {
    checkSecret(secret)
    const clean = cleanSuggestion(title, body)
    if (!clean.ok) throw fail(clean.error)

    const { ok } = await rateLimiter.limit(ctx, "roadmapSuggestions", {
      key: userId,
    })
    if (!ok)
      throw fail(
        `You can suggest ${SUGGESTIONS_PER_DAY} features a day. Try again tomorrow.`
      )

    const id = await ctx.db.insert("roadmapSuggestions", {
      title: clean.title,
      body: clean.body,
      userId,
      authorName: [...authorName.trim()].slice(0, 40).join("") || "Producer",
      status: "open",
      votes: 1,
      createdAt: Date.now(),
    })
    await ctx.db.insert("roadmapVotes", {
      userId,
      target: suggestionTarget(id),
    })
    return id
  },
})

/**
 * Moderation, from the CLI (README → Roadmap suggestions): sets a
 * suggestion's status and, with featureId, the roadmap feature it became
 * (null unlinks it).
 */
export const setSuggestionStatus = internalMutation({
  args: {
    id: v.id("roadmapSuggestions"),
    status: suggestionStatus,
    featureId: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { id, status, featureId }) => {
    const suggestion = await ctx.db.get("roadmapSuggestions", id)
    if (!suggestion) throw fail("No suggestion has that id")
    if (featureId && !featureIdPattern.test(featureId))
      throw fail("featureId should look like 'capture-midi'")
    await ctx.db.patch("roadmapSuggestions", id, {
      status,
      // null or "" unlinks it.
      ...(featureId === undefined ? {} : { featureId: featureId || undefined }),
    })
    return null
  },
})

/** Moderation, from the CLI: deletes a suggestion (spam, say) and its votes. */
export const removeSuggestion = internalMutation({
  args: { id: v.id("roadmapSuggestions") },
  handler: async (ctx, { id }) => {
    const suggestion = await ctx.db.get("roadmapSuggestions", id)
    if (!suggestion) return null
    const target = suggestionTarget(id)
    for await (const vote of ctx.db
      .query("roadmapVotes")
      .withIndex("by_target", (q) => q.eq("target", target)))
      await ctx.db.delete("roadmapVotes", vote._id)
    await ctx.db.delete("roadmapSuggestions", id)
    return null
  },
})

import { ConvexError, v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import {
  internalMutation,
  mutation,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import {
  isOnline,
  makeCode,
  MAX_GUESTS,
  MAX_PENDING_SIGNALS,
  MAX_SDP_LENGTH,
  maySignal,
  OWNER_TIMEOUT_MS,
  ownerTimedOut,
} from "./liveSessionRules"
import { rateLimiter, TOO_MANY_JOINS } from "./rateLimits"
import { checkSecret, secretArg } from "./server"

/*
 * Live sessions, called by the website's /api/sessions routes for the
 * desktop app. The routes pass the user the Clerk OAuth token belongs to
 * (userId) and check that owners have Awma + Cloud; these functions check
 * everything about the session itself. The apps connect to each other over
 * WebRTC; this only relays their offers and answers.
 */

type Session = Doc<"liveSessions">
type Member = Doc<"liveSessionMembers">

const fail = (message: string) => new ConvexError(message)
const userArgs = { ...secretArg, userId: v.string() }

const isActive = (member: Member) => member.leftAt === null && !member.removed

async function findSession(ctx: QueryCtx, code: string) {
  const sessions = await ctx.db
    .query("liveSessions")
    .withIndex("by_code_and_status", (q) => q.eq("code", code))
    .order("desc")
    .take(20)
  return sessions.find((session) => session.status === "open") ?? sessions[0]
}

async function membersOf(ctx: QueryCtx, sessionId: Id<"liveSessions">) {
  return ctx.db
    .query("liveSessionMembers")
    .withIndex("by_sessionId_and_userId", (q) => q.eq("sessionId", sessionId))
    .take(200)
}

async function findMember(
  ctx: QueryCtx,
  sessionId: Id<"liveSessions">,
  userId: string
) {
  return ctx.db
    .query("liveSessionMembers")
    .withIndex("by_sessionId_and_userId", (q) =>
      q.eq("sessionId", sessionId).eq("userId", userId)
    )
    .unique()
}

/** The open session by code, with the caller in it. */
/**
 * The session and the caller's place in it. Not being in it gets the same
 * error as no such session, so codes can't be found by trying them here
 * (joining is rate limited instead).
 */
async function requireMember(ctx: QueryCtx, code: string, userId: string) {
  const session = await findSession(ctx, code)
  const member =
    session && session.status === "open"
      ? await findMember(ctx, session._id, userId)
      : null
  if (!session || !member || !isActive(member))
    throw fail("You're not in that session, or it has ended")
  return { session, member }
}

async function deleteSignalsTo(
  ctx: MutationCtx,
  sessionId: Id<"liveSessions">,
  to: string
) {
  const signals = await ctx.db
    .query("liveSessionSignals")
    .withIndex("by_sessionId_and_to", (q) =>
      q.eq("sessionId", sessionId).eq("to", to)
    )
    .take(MAX_PENDING_SIGNALS * 2)
  for (const signal of signals)
    await ctx.db.delete("liveSessionSignals", signal._id)
  return signals
}

async function sendBye(
  ctx: MutationCtx,
  sessionId: Id<"liveSessions">,
  from: string,
  to: string
) {
  await ctx.db.insert("liveSessionSignals", {
    sessionId,
    from,
    to,
    kind: "bye",
    sdp: "",
    createdAt: Date.now(),
  })
}

async function end(ctx: MutationCtx, session: Session) {
  if (session.status === "ended") return
  const now = Date.now()
  await ctx.db.patch("liveSessions", session._id, { status: "ended" })
  for (const member of await membersOf(ctx, session._id)) {
    if (member.leftAt === null)
      await ctx.db.patch("liveSessionMembers", member._id, { leftAt: now })
    await deleteSignalsTo(ctx, session._id, member.participantId)
  }
}

async function leave(ctx: MutationCtx, session: Session, member: Member) {
  if (member.isOwner) return end(ctx, session)
  await ctx.db.patch("liveSessionMembers", member._id, { leftAt: Date.now() })
  await deleteSignalsTo(ctx, session._id, member.participantId)
  const owner = (await membersOf(ctx, session._id)).find((m) => m.isOwner)
  if (owner)
    await sendBye(ctx, session._id, member.participantId, owner.participantId)
}

/** Leaves (or ends) every session the user is still in. */
async function leaveCurrent(ctx: MutationCtx, userId: string) {
  const rows = await ctx.db
    .query("liveSessionMembers")
    .withIndex("by_userId_and_leftAt", (q) =>
      q.eq("userId", userId).eq("leftAt", null)
    )
    .take(20)
  for (const row of rows) {
    const session = await ctx.db.get("liveSessions", row.sessionId)
    if (session) await leave(ctx, session, row)
  }
}

/** Opens a session with the user as owner; returns its invite code. */
export const host = mutation({
  args: { ...userArgs, name: v.string() },
  handler: async (ctx, { secret, userId, name }) => {
    checkSecret(secret)
    await leaveCurrent(ctx, userId)

    let code = makeCode()
    for (let tries = 0; tries < 10; tries++) {
      const taken = await findSession(ctx, code)
      if (!taken || taken.status !== "open") break
      code = makeCode()
    }
    const now = Date.now()
    const sessionId = await ctx.db.insert("liveSessions", {
      code,
      ownerId: userId,
      status: "open",
      createdAt: now,
    })
    await ctx.db.insert("liveSessionMembers", {
      sessionId,
      userId,
      name,
      participantId: crypto.randomUUID(),
      isOwner: true,
      joinedAt: now,
      lastSeenAt: now,
      leftAt: null,
      removed: false,
    })
    return code
  },
})

/**
 * Joins a session by its invite code. Each try counts against the user's
 * inviteJoins limit, so refusals are returned (not thrown, which would undo
 * the count).
 */
export const join = mutation({
  args: { ...userArgs, code: v.string(), name: v.string() },
  handler: async (
    ctx,
    { secret, userId, code, name }
  ): Promise<{ error: string | null }> => {
    checkSecret(secret)
    const { ok } = await rateLimiter.limit(ctx, "inviteJoins", { key: userId })
    if (!ok) throw fail(TOO_MANY_JOINS)
    const session = await findSession(ctx, code)
    if (!session || session.status !== "open")
      return { error: "That session has ended or doesn't exist" }
    const existing = await findMember(ctx, session._id, userId)
    if (existing?.removed)
      return { error: "The session's owner removed you from it" }
    if (existing?.isOwner) return { error: "You're hosting this session" }
    if (existing && isActive(existing)) return { error: null }

    const guests = (await membersOf(ctx, session._id)).filter(
      (member) => !member.isOwner && isActive(member)
    )
    if (guests.length >= MAX_GUESTS) return { error: "That session is full" }
    await leaveCurrent(ctx, userId)

    const now = Date.now()
    const fields = {
      name,
      participantId: crypto.randomUUID(),
      joinedAt: now,
      lastSeenAt: now,
      leftAt: null,
    }
    if (existing) await ctx.db.patch("liveSessionMembers", existing._id, fields)
    else
      await ctx.db.insert("liveSessionMembers", {
        ...fields,
        sessionId: session._id,
        userId,
        isOwner: false,
        removed: false,
      })
    return { error: null }
  },
})

export const leaveSession = mutation({
  args: { ...userArgs, code: v.string() },
  handler: async (ctx, { secret, userId, code }) => {
    checkSecret(secret)
    const session = await findSession(ctx, code)
    const member = session && (await findMember(ctx, session._id, userId))
    if (session && member && isActive(member)) await leave(ctx, session, member)
  },
})

/** The owner removes a guest, who can't rejoin this session. */
export const remove = mutation({
  args: { ...userArgs, code: v.string(), participantId: v.string() },
  handler: async (ctx, { secret, userId, code, participantId }) => {
    checkSecret(secret)
    const { session, member } = await requireMember(ctx, code, userId)
    if (!member.isOwner)
      throw fail("Only the session's owner can remove people")
    const guest = (await membersOf(ctx, session._id)).find(
      (m) => m.participantId === participantId
    )
    if (!guest || guest.isOwner) throw fail("They're not in this session")
    await ctx.db.patch("liveSessionMembers", guest._id, {
      removed: true,
      leftAt: guest.leftAt ?? Date.now(),
    })
    await deleteSignalsTo(ctx, session._id, guest.participantId)
    await sendBye(ctx, session._id, member.participantId, guest.participantId)
  },
})

export const signal = mutation({
  args: {
    ...userArgs,
    code: v.string(),
    to: v.string(),
    kind: v.union(v.literal("offer"), v.literal("answer"), v.literal("bye")),
    sdp: v.string(),
  },
  handler: async (ctx, { secret, userId, code, to, kind, sdp }) => {
    checkSecret(secret)
    if (sdp.length > MAX_SDP_LENGTH) throw fail("That signal is too long")
    const { session, member } = await requireMember(ctx, code, userId)
    const target = (await membersOf(ctx, session._id)).find(
      (m) => m.participantId === to && isActive(m)
    )
    if (!target) throw fail("They're not in this session")
    if (!maySignal(member, target))
      throw fail("Guests can only connect to the session's owner")

    const pending = await ctx.db
      .query("liveSessionSignals")
      .withIndex("by_sessionId_and_to", (q) =>
        q.eq("sessionId", session._id).eq("to", to)
      )
      .take(MAX_PENDING_SIGNALS)
    if (pending.length >= MAX_PENDING_SIGNALS)
      throw fail("They aren't picking up; try again in a moment")

    await ctx.db.insert("liveSessionSignals", {
      sessionId: session._id,
      from: member.participantId,
      to,
      kind,
      sdp,
      createdAt: Date.now(),
    })
  },
})

/**
 * The app's poll while in a session: marks the caller as seen, hands over
 * (and deletes) the signals waiting for them, and returns the session as
 * they see it. Ends a session whose owner has stopped polling. Null when
 * they aren't in it (left, removed, or it never existed).
 */
export const poll = mutation({
  args: { ...userArgs, code: v.string() },
  handler: async (ctx, { secret, userId, code }) => {
    checkSecret(secret)
    const session = await findSession(ctx, code)
    if (!session) return null
    const you = await findMember(ctx, session._id, userId)
    if (!you) return null

    const now = Date.now()
    let members = await membersOf(ctx, session._id)
    const owner = members.find((member) => member.isOwner)
    if (
      session.status === "open" &&
      !you.isOwner &&
      owner &&
      ownerTimedOut(owner.lastSeenAt, now)
    ) {
      await end(ctx, session)
      members = await membersOf(ctx, session._id)
    }

    const stillIn = session.status === "open" && isActive(you)
    const signals = stillIn
      ? await deleteSignalsTo(ctx, session._id, you.participantId)
      : []
    if (stillIn)
      await ctx.db.patch("liveSessionMembers", you._id, { lastSeenAt: now })

    const current = await ctx.db.get("liveSessions", session._id)
    const ended = current?.status !== "open"
    return {
      code: session.code,
      status: ended ? ("ended" as const) : ("open" as const),
      role: you.isOwner ? ("owner" as const) : ("guest" as const),
      you: you.participantId,
      left: !isActive(you),
      removed: you.removed,
      // Once they've left or been removed, they only see themselves.
      participants: members
        .filter(
          (member) =>
            member._id === you._id || (isActive(you) && isActive(member))
        )
        .map((member) => ({
          participantId: member.participantId,
          // The owner's host needs guests' accounts to tell them apart.
          userId: you.isOwner ? member.userId : null,
          name: member.name,
          isOwner: member.isOwner,
          isYou: member._id === you._id,
          online: member._id === you._id || isOnline(member.lastSeenAt, now),
        })),
      signals: signals
        .sort((a, b) => a.createdAt - b.createdAt)
        .map(({ from, to, kind, sdp }) => ({ from, to, kind, sdp })),
    }
  },
})

/** Ends sessions whose owners have gone quiet, and clears their leftover signals. */
export const endStale = internalMutation({
  args: {},
  handler: async (ctx) => {
    const open = await ctx.db
      .query("liveSessions")
      .withIndex("by_status_and_createdAt", (q) => q.eq("status", "open"))
      .take(200)
    const now = Date.now()
    for (const session of open) {
      if (now - session.createdAt < OWNER_TIMEOUT_MS) continue
      const owner = (await membersOf(ctx, session._id)).find((m) => m.isOwner)
      if (!owner || ownerTimedOut(owner.lastSeenAt, now))
        await end(ctx, session)
    }
  },
})

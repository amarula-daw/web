/*
 * Rules for live sessions (liveSessions.ts), kept apart so they can be
 * tested without Convex. Invite codes are the same shape as battles'.
 */

export { makeCode, normalizeCode } from "./battleRules"

/** Guests in one session, besides its owner (the desktop app's LIVE_SESSION_MAX_GUESTS). */
export const MAX_GUESTS = 8

/** Someone whose app hasn't polled for this long shows as offline. */
export const ONLINE_MS = 30_000

/** A session whose owner hasn't polled for this long has ended. */
export const OWNER_TIMEOUT_MS = 120_000

/** A session description with its ICE candidates; real ones are a few KB. */
export const MAX_SDP_LENGTH = 65_536

/** Signals waiting for one participant; more means they've stopped picking them up. */
export const MAX_PENDING_SIGNALS = 32

export const signalKinds = ["offer", "answer", "bye"] as const
export type SignalKind = (typeof signalKinds)[number]

export const isOnline = (lastSeenAt: number, now: number) =>
  now - lastSeenAt < ONLINE_MS

export const ownerTimedOut = (ownerLastSeenAt: number, now: number) =>
  now - ownerLastSeenAt >= OWNER_TIMEOUT_MS

/**
 * Whether one participant may signal another: guests only reach the owner
 * (every connection is owner ↔ guest), and nobody signals themselves.
 */
export function maySignal(
  from: { participantId: string; isOwner: boolean },
  to: { participantId: string; isOwner: boolean }
) {
  if (from.participantId === to.participantId) return false
  return from.isOwner || to.isOwner
}

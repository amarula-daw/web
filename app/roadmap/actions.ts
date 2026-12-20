"use server"

import { auth, clerkClient } from "@clerk/nextjs/server"
import { refresh } from "next/cache"
import { ConvexError } from "convex/values"

import { api } from "@/convex/_generated/api"
import { cleanSuggestion, parseTarget } from "@/convex/roadmapRules"
import { convexMutation } from "@/lib/desktop/convex"
import { getRoadmap } from "@/lib/roadmap"

/*
 * The roadmap page's votes and suggestions. Clerk says who's signed in;
 * Convex (convex/roadmap.ts) checks the rest and keeps the counts.
 */

export type VoteResult =
  { ok: true; voted: boolean; votes: number } | { ok: false; error: string }

export type SuggestState = { ok: boolean; error: string | null }

/**
 * The name shown with a suggestion on the public page: the username, else
 * the first name. Never the full name.
 */
async function publicName(userId: string) {
  const user = await (await clerkClient()).users.getUser(userId)
  const name = (user.username ?? user.firstName ?? "").trim()
  return [...name].slice(0, 40).join("") || "Producer"
}

/** The message from a rule Convex enforced, or a generic one. */
function problem(thrown: unknown) {
  if (thrown instanceof ConvexError && typeof thrown.data === "string")
    return thrown.data
  console.error("Roadmap request failed", thrown)
  return "Something went wrong. Try again in a moment."
}

/** Adds the user's vote to a feature or suggestion, or takes it back. */
export async function toggleRoadmapVote(target: unknown): Promise<VoteResult> {
  const { userId } = await auth()
  if (!userId) return { ok: false, error: "Sign in to vote." }
  if (typeof target !== "string") return { ok: false, error: "Can't vote." }
  const parsed = parseTarget(target)
  if (!parsed)
    return { ok: false, error: "That isn't something you can vote for." }
  if (
    parsed.kind === "feature" &&
    !getRoadmap().features.some((feature) => feature.id === parsed.id)
  )
    return { ok: false, error: "That feature isn't on the roadmap." }
  try {
    const result = await convexMutation(api.roadmap.toggleVote, {
      userId,
      target,
    })
    return { ok: true, ...result }
  } catch (thrown) {
    return { ok: false, error: problem(thrown) }
  }
}

/** Posts a suggestion from the "Suggest a feature" form. */
export async function suggestFeature(
  _previous: SuggestState,
  form: FormData
): Promise<SuggestState> {
  const { userId } = await auth()
  if (!userId) return { ok: false, error: "Sign in to suggest a feature." }
  const title = form.get("title")
  const body = form.get("body") ?? ""
  if (typeof title !== "string" || typeof body !== "string")
    return { ok: false, error: "Give your suggestion a title." }
  // Checked here too, so a mistake doesn't wait on Convex or Clerk.
  const clean = cleanSuggestion(title, body)
  if (!clean.ok) return { ok: false, error: clean.error }
  try {
    await convexMutation(api.roadmap.createSuggestion, {
      userId,
      authorName: await publicName(userId),
      title: clean.title,
      body: clean.body,
    })
  } catch (thrown) {
    return { ok: false, error: problem(thrown) }
  }
  refresh()
  return { ok: true, error: null }
}

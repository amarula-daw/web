import "server-only"

import type { FunctionReturnType } from "convex/server"

import { api } from "@/convex/_generated/api"
import { convexQuery } from "@/lib/desktop/convex"
import { getRoadmap } from "@/lib/roadmap"

export type RoadmapOverview = FunctionReturnType<typeof api.roadmap.overview>
export type RoadmapSuggestion = RoadmapOverview["suggestions"][number]

/**
 * Votes and suggestions for the roadmap page, or null when Convex can't be
 * reached (or isn't configured), so the roadmap itself still shows.
 */
export async function getRoadmapOverview(
  userId: string | null
): Promise<RoadmapOverview | null> {
  try {
    return await convexQuery(api.roadmap.overview, {
      userId,
      featureIds: getRoadmap().features.map((feature) => feature.id),
    })
  } catch (error) {
    console.error("Couldn't load roadmap votes", error)
    return null
  }
}

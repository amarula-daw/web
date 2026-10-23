import "server-only"

import { parseReleases, releasesRepository, type Release } from "./releases"

export type ReleaseFeed = { releases: Release[]; unavailable: boolean }

/** Shared five-minute cache across changelog/downloads; no GitHub credentials reach the browser. */
export async function getReleaseFeed(): Promise<ReleaseFeed> {
  try {
    const response = await fetch(
      `https://api.github.com/repos/${releasesRepository}/releases?per_page=100`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2026-03-10",
          "User-Agent": "amarula-website",
        },
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(8000),
      }
    )
    if (!response.ok)
      throw new Error(`GitHub releases: HTTP ${response.status}`)
    return {
      releases: parseReleases(await response.json()),
      unavailable: false,
    }
  } catch (error) {
    console.error(
      "Couldn't load public releases",
      error instanceof Error ? error.message : "Unknown error"
    )
    return { releases: [], unavailable: true }
  }
}

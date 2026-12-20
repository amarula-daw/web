import roadmapJson from "@/data/public-roadmap.json"

/*
 * The public roadmap, from data/public-roadmap.json: the desktop repo
 * generates it from its features/ files and a GitHub Action commits it
 * here. It's checked on load, so a malformed entry is left out rather than
 * breaking the page; features with a status this site doesn't know yet are
 * left out too, until it learns how to label them.
 */

export const featureStatuses = [
  "in-progress",
  "review",
  "planned",
  "idea",
  "done",
] as const
export type FeatureStatus = (typeof featureStatuses)[number]

/** How each status reads on the site, in the order the page groups them. */
export const statusLabels: Record<FeatureStatus, string> = {
  "in-progress": "In progress",
  review: "Testing",
  planned: "Planned",
  idea: "Exploring",
  // Built, but there are no public releases yet: not "Released".
  done: "Built",
}

export type RoadmapPhase = { number: number; name: string }

export type RoadmapFeature = {
  id: string
  title: string
  summary: string
  status: FeatureStatus
  phase: number | null
  /** The phase's name, or "Phase N" when the file doesn't name it. */
  phaseName: string | null
  area: string
  /** Worth trying but may not work as intended: it ships off, for users to opt in to. */
  experimental: boolean
}

export type Roadmap = {
  phases: RoadmapPhase[]
  features: RoadmapFeature[]
  /** Every area that has a feature, sorted. */
  areas: string[]
}

const OTHER_AREA = "Other"
const featureId = /^[a-z0-9][a-z0-9-]{0,79}$/

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

const isStatus = (value: unknown): value is FeatureStatus =>
  featureStatuses.includes(value as FeatureStatus)

/** The roadmap from untrusted JSON; anything malformed is skipped. */
export function parseRoadmap(raw: unknown): Roadmap {
  const data = isRecord(raw) ? raw : {}
  const phases: RoadmapPhase[] = []
  for (const phase of Array.isArray(data.phases) ? data.phases : []) {
    if (!isRecord(phase) || !Number.isInteger(phase.number)) continue
    phases.push({
      number: phase.number as number,
      name: text(phase.name) || `Phase ${phase.number}`,
    })
  }
  const phaseNames = new Map(phases.map((phase) => [phase.number, phase.name]))

  const features: RoadmapFeature[] = []
  const seen = new Set<string>()
  for (const feature of Array.isArray(data.features) ? data.features : []) {
    if (!isRecord(feature)) continue
    const id = text(feature.id)
    const title = text(feature.title)
    if (!featureId.test(id) || !title || seen.has(id)) continue
    if (!isStatus(feature.status)) continue
    seen.add(id)
    const phase = Number.isInteger(feature.phase)
      ? (feature.phase as number)
      : null
    features.push({
      id,
      title,
      summary: text(feature.summary),
      status: feature.status,
      phase,
      phaseName:
        phase === null ? null : (phaseNames.get(phase) ?? `Phase ${phase}`),
      area: text(feature.area) || OTHER_AREA,
      experimental: feature.experimental === true,
    })
  }

  const areas = [...new Set(features.map((feature) => feature.area))].sort(
    (a, b) => a.localeCompare(b)
  )
  return { phases, features, areas }
}

let cached: Roadmap | undefined

export function getRoadmap(): Roadmap {
  return (cached ??= parseRoadmap(roadmapJson))
}

import type { Metadata } from "next"
import { auth } from "@clerk/nextjs/server"

import { StickyFooter } from "@/components/sticky-footer"
import {
  RoadmapBoard,
  type RoadmapView,
} from "@/components/roadmap/roadmap-board"
import { getRoadmap } from "@/lib/roadmap"
import { getRoadmapOverview } from "@/lib/roadmap-votes"
import styles from "@/components/roadmap/roadmap.module.css"

export const metadata: Metadata = {
  title: "Roadmap · Amarula",
  description:
    "What's being built in Amarula, what's next, and what people are asking for. Vote for the features you want.",
  alternates: { canonical: "https://amarula.app/roadmap" },
  openGraph: {
    title: "Roadmap · Amarula",
    description: "What's being built in Amarula, and what's next.",
    type: "website",
    url: "https://amarula.app/roadmap",
  },
}

export default async function RoadmapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ userId }, search] = await Promise.all([auth(), searchParams])
  const value = (key: string) =>
    typeof search[key] === "string" ? search[key] : ""
  const roadmap = getRoadmap()
  const overview = await getRoadmapOverview(userId)
  const initialView: RoadmapView = {
    tab: value("tab") === "suggestions" ? "suggestions" : "features",
    area: roadmap.areas.find((area) => area === value("area")) ?? "",
    query: value("q").slice(0, 120),
    sort: value("sort") === "new" ? "new" : "top",
  }

  return (
    <>
      <main id="main" className={styles.page}>
        <header className={styles.heading}>
          <h1>Roadmap</h1>
          <p>
            What we&apos;re building in Amarula and what&apos;s next. Vote for
            what you want most, or suggest something new.
          </p>
        </header>
        <RoadmapBoard
          features={roadmap.features}
          areas={roadmap.areas}
          overview={overview}
          signedIn={Boolean(userId)}
          initialView={initialView}
        />
      </main>
      <StickyFooter />
    </>
  )
}

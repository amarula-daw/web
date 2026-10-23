import type { Metadata } from "next"
import Link from "next/link"
import { auth } from "@clerk/nextjs/server"
import { StickyFooter } from "@/components/sticky-footer"
import { ReleaseNotes } from "@/components/releases/release-notes"
import { ReleaseStatus } from "@/components/releases/release-status"
import { getReleaseFeed } from "@/lib/github-releases"
import { releaseDate, releasesUrl } from "@/lib/releases"
import styles from "@/components/releases/releases.module.css"

export const metadata: Metadata = {
  title: "Changelog · Amarula",
  description:
    "New features, improvements, and fixes in Amarula, from the official GitHub releases.",
  alternates: { canonical: "https://amarula.app/changelog" },
  openGraph: {
    title: "Changelog · Amarula",
    description: "New features, improvements, and fixes in Amarula.",
    type: "website",
    url: "https://amarula.app/changelog",
  },
}

export default async function ChangelogPage() {
  const { userId } = await auth()
  const { releases, unavailable } = await getReleaseFeed()
  return (
    <>
      <main id="main" className={styles.page}>
        <header className={styles.heading}>
          <h1>Changelog</h1>
          <p>The latest changes in Amarula, straight from the release notes.</p>
          <Link
            href={userId ? "/download" : "/sign-in?redirect_url=%2Fdownload"}
          >
            {userId ? "Download Amarula" : "Sign in to download"}{" "}
            <span aria-hidden="true">↗︎</span>
          </Link>
        </header>
        {releases.length === 0 ? (
          <ReleaseStatus unavailable={unavailable} />
        ) : (
          <div className={styles.journal}>
            {releases.map((release) => (
              <article
                key={release.id}
                id={`release-${release.id}`}
                className={styles.release}
              >
                <div className={styles.releaseMeta}>
                  <time dateTime={release.publishedAt}>
                    {releaseDate(release.publishedAt)}
                  </time>
                  <span className={styles.badge}>
                    {release.nightly
                      ? "Nightly"
                      : release.prerelease
                        ? "Pre-release"
                        : "Release"}
                  </span>
                </div>
                <div className={styles.releaseContent}>
                  <h2>
                    <a href={release.url}>
                      {release.nightly ? "Nightly" : release.name}
                    </a>
                  </h2>
                  <ReleaseNotes body={release.body} />
                  <a className={styles.source} href={release.url}>
                    View on GitHub <span aria-hidden="true">↗︎</span>
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
        <p className={styles.archive}>
          <a href={releasesUrl}>
            Browse all releases on GitHub <span aria-hidden="true">↗︎</span>
          </a>
        </p>
      </main>
      <StickyFooter />
    </>
  )
}

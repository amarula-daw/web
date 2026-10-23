import type { Metadata } from "next"
import Link from "next/link"
import { Download } from "lucide-react"
import { auth } from "@clerk/nextjs/server"
import { StickyFooter } from "@/components/sticky-footer"
import { ReleaseNotes } from "@/components/releases/release-notes"
import { ReleaseStatus } from "@/components/releases/release-status"
import { getReleaseFeed } from "@/lib/github-releases"
import {
  assetPlatform,
  assetSize,
  downloadableAssets,
  latestBuild,
  releaseDate,
  releasesUrl,
  type Release,
} from "@/lib/releases"
import styles from "@/components/releases/releases.module.css"

export const metadata: Metadata = {
  title: "Download · Amarula",
  description:
    "Download the latest Amarula release or nightly build from the official GitHub releases.",
  alternates: { canonical: "https://amarula.app/download" },
  openGraph: {
    title: "Download · Amarula",
    description: "Download the latest Amarula release or nightly build.",
    type: "website",
    url: "https://amarula.app/download",
  },
}

function DownloadRelease({
  release,
  nightly = false,
}: {
  release: Release
  nightly?: boolean
}) {
  return (
    <section
      className={styles.downloadCard}
      aria-labelledby={`download-${release.id}`}
    >
      <div className={styles.cardTop}>
        <span className={styles.badge}>
          {nightly
            ? "Nightly"
            : release.prerelease
              ? "Latest pre-release"
              : "Latest release"}
        </span>
        <time dateTime={release.publishedAt}>
          {releaseDate(release.publishedAt)}
        </time>
      </div>
      <h2 id={`download-${release.id}`}>
        {nightly ? "Nightly" : release.name}
      </h2>
      <p className={styles.muted}>
        {nightly
          ? "The newest work in progress. Less tested than a regular release."
          : "The latest published release of Amarula."}
      </p>
      <div className={styles.assetList}>
        {downloadableAssets(release).map((asset) => {
          const platform = assetPlatform(asset.name)!
          return (
            <div key={asset.id} className={styles.asset}>
              <a href={asset.url} className={styles.downloadButton}>
                <Download size={16} aria-hidden="true" />
                Download for {platform.platform}
              </a>
              <span>
                {[platform.architecture, assetSize(asset.size)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <small>{asset.name}</small>
            </div>
          )
        })}
      </div>
      <details className={styles.installNotes}>
        <summary>Installation and release notes</summary>
        <ReleaseNotes body={release.body} />
      </details>
      <Link className={styles.source} href={`/changelog#release-${release.id}`}>
        Read the changelog <span aria-hidden="true">↗︎</span>
      </Link>
    </section>
  )
}

export default async function DownloadPage() {
  await auth.protect()
  const { releases, unavailable } = await getReleaseFeed()
  const regular = latestBuild(releases, "release")
  const nightly = latestBuild(releases, "nightly")
  return (
    <>
      <main id="main" className={styles.page}>
        <header className={styles.heading}>
          <h1>Make room for your next idea.</h1>
          <p>
            Download Amarula. Choose the latest release, or explore a newer
            nightly build.
          </p>
          <span className={styles.muted}>
            You’re signed in. Use the same account in Amarula.
          </span>
        </header>
        {!regular && !nightly ? (
          <ReleaseStatus unavailable={unavailable} />
        ) : (
          <div className={styles.downloadGrid}>
            {regular ? (
              <DownloadRelease release={regular} />
            ) : (
              <div className={styles.empty}>
                <h2>No regular release is available yet.</h2>
                <p>A nightly build is available to try.</p>
              </div>
            )}
            {nightly && <DownloadRelease release={nightly} nightly />}
          </div>
        )}
        <p className={styles.archive}>
          Only published installers are listed.{" "}
          <a href={releasesUrl}>
            All releases and assets on GitHub <span aria-hidden="true">↗︎</span>
          </a>
        </p>
      </main>
      <StickyFooter />
    </>
  )
}

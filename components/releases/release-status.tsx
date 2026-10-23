import { releasesUrl } from "@/lib/releases"
import styles from "./releases.module.css"

export function ReleaseStatus({ unavailable }: { unavailable: boolean }) {
  return (
    <div className={styles.empty}>
      <h2>
        {unavailable
          ? "Releases are taking a moment to load."
          : "The next release is on its way."}
      </h2>
      <p>
        {unavailable
          ? "You can find the builds and their release notes on GitHub."
          : "Published builds and release notes will appear here automatically."}
      </p>
      <a href={releasesUrl}>View releases on GitHub</a>
    </div>
  )
}

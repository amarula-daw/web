export const releasesRepository = "amarula-daw/releases"
export const releasesUrl = `https://github.com/${releasesRepository}/releases`

export type ReleaseAsset = {
  id: number
  name: string
  url: string
  size: number
  digest: string | null
}

export type Release = {
  id: number
  tag: string
  name: string
  url: string
  publishedAt: string
  prerelease: boolean
  nightly: boolean
  body: string
  assets: ReleaseAsset[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function repositoryUrl(value: unknown, path: "tag" | "download") {
  if (typeof value !== "string") return null
  try {
    const url = new URL(value)
    return url.origin === "https://github.com" &&
      url.pathname.startsWith(`/${releasesRepository}/releases/${path}/`)
      ? url.href
      : null
  } catch {
    return null
  }
}

function parseAsset(value: unknown): ReleaseAsset | null {
  if (!isRecord(value) || value.state !== "uploaded") return null
  const url = repositoryUrl(value.browser_download_url, "download")
  if (
    !url ||
    typeof value.id !== "number" ||
    typeof value.name !== "string" ||
    typeof value.size !== "number" ||
    value.size < 0
  )
    return null
  return {
    id: value.id,
    name: value.name,
    url,
    size: value.size,
    digest: typeof value.digest === "string" ? value.digest : null,
  }
}

/** GitHub's API order is not publication order; nightlies may be newer than its first result. */
export function parseReleases(value: unknown): Release[] {
  if (!Array.isArray(value))
    throw new Error("Unexpected GitHub releases response")
  return value
    .flatMap((item): Release[] => {
      if (!isRecord(item) || item.draft !== false) return []
      const url = repositoryUrl(item.html_url, "tag")
      if (
        !url ||
        typeof item.id !== "number" ||
        typeof item.tag_name !== "string" ||
        typeof item.published_at !== "string" ||
        !Number.isFinite(Date.parse(item.published_at))
      )
        return []
      return [
        {
          id: item.id,
          tag: item.tag_name,
          name:
            typeof item.name === "string" && item.name.trim()
              ? item.name
              : item.tag_name,
          url,
          publishedAt: item.published_at,
          prerelease: item.prerelease === true,
          nightly: /^nightly(?:-|$)/i.test(item.tag_name),
          body: typeof item.body === "string" ? item.body : "",
          assets: Array.isArray(item.assets)
            ? item.assets.flatMap((asset) => {
                const parsed = parseAsset(asset)
                return parsed ? [parsed] : []
              })
            : [],
        },
      ]
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
}

export function assetPlatform(name: string) {
  if (/(?:symbols|debug|dsym)/i.test(name)) return null
  const arm = /(?:arm64|aarch64)/i.test(name)
  if (/\.(?:dmg|pkg)$/i.test(name))
    return {
      platform: "macOS",
      architecture: /universal/i.test(name)
        ? "Universal"
        : arm
          ? "Apple Silicon"
          : /(?:x64|x86_64|intel)/i.test(name)
            ? "Intel"
            : null,
    }
  if (/\.(?:exe|msi)$/i.test(name))
    return {
      platform: "Windows",
      architecture: arm
        ? "ARM64"
        : /(?:x64|x86_64)/i.test(name)
          ? "64-bit"
          : null,
    }
  if (/\.(?:appimage|deb|rpm)$/i.test(name))
    return {
      platform: "Linux",
      architecture: arm
        ? "ARM64"
        : /(?:x64|x86_64|amd64)/i.test(name)
          ? "64-bit"
          : null,
    }
  return null
}

export function downloadableAssets(release: Release) {
  return release.assets.filter((asset) => assetPlatform(asset.name) !== null)
}

export function latestBuild(
  releases: Release[],
  channel: "release" | "nightly"
) {
  return (
    [...releases]
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .find(
        (release) =>
          (channel === "nightly" ? release.nightly : !release.nightly) &&
          downloadableAssets(release).length > 0
      ) ?? null
  )
}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})
const sizeFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
})

export function releaseDate(date: string) {
  return dateFormatter.format(new Date(date))
}

export function assetSize(bytes: number) {
  return `${sizeFormatter.format(bytes / (1024 * 1024))} MB`
}

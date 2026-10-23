import assert from "node:assert/strict"
import { it } from "node:test"
import {
  assetPlatform,
  downloadableAssets,
  latestBuild,
  parseReleases,
} from "./releases"

function release(tag: string, date: string, extra = {}) {
  return {
    id: tag.length,
    tag_name: tag,
    name: tag,
    draft: false,
    prerelease: tag.startsWith("nightly"),
    html_url: `https://github.com/amarula-daw/releases/releases/tag/${tag}`,
    published_at: date,
    body: "## Changes\n\n- A fix",
    assets: [
      {
        id: 1,
        name: `Amarula-${tag}-arm64.dmg`,
        state: "uploaded",
        size: 1000,
        browser_download_url: `https://github.com/amarula-daw/releases/releases/download/${tag}/Amarula.dmg`,
      },
    ],
    ...extra,
  }
}

it("orders published releases by publication time, keeping nightly and regular channels separate", () => {
  const releases = parseReleases([
    release("0.1.0a", "2026-10-15T16:00:00Z"),
    release("nightly-20261022", "2026-10-22T16:00:00Z"),
    release("nightly-20261015", "2026-10-15T20:00:00Z"),
  ])
  assert.equal(releases[0].tag, "nightly-20261022")
  assert.equal(latestBuild(releases, "release")?.tag, "0.1.0a")
  assert.equal(latestBuild(releases, "nightly")?.tag, "nightly-20261022")
})

it("never exposes drafts, malformed releases, or untrusted download destinations", () => {
  const item = release("0.1.0a", "2026-10-15T16:00:00Z")
  const parsed = parseReleases([
    { ...item, draft: true },
    { ...item, published_at: null },
    { ...item, html_url: "https://example.com/release" },
    {
      ...item,
      assets: [
        {
          ...item.assets[0],
          browser_download_url: "https://example.com/app.dmg",
        },
      ],
    },
  ])
  assert.equal(parsed.length, 1)
  assert.deepEqual(parsed[0].assets, [])
  assert.equal(latestBuild(parsed, "release"), null)
  assert.throws(() => parseReleases({ message: "Rate limit exceeded" }))
})

it("offers actual uploaded installers without treating source archives or symbols as app builds", () => {
  const item = release("0.1.0a", "2026-10-15T16:00:00Z")
  const releases = parseReleases([
    {
      ...item,
      assets: [
        ...item.assets,
        { ...item.assets[0], id: 2, name: "source.zip" },
        { ...item.assets[0], id: 3, name: "Amarula-debug-arm64.dmg" },
        { ...item.assets[0], id: 4, state: "open" },
      ],
    },
  ])
  assert.deepEqual(
    downloadableAssets(releases[0]).map((asset) => asset.name),
    ["Amarula-0.1.0a-arm64.dmg"]
  )
  assert.deepEqual(assetPlatform("Amarula-arm64.dmg"), {
    platform: "macOS",
    architecture: "Apple Silicon",
  })
  assert.deepEqual(assetPlatform("Amarula-x64-setup.exe"), {
    platform: "Windows",
    architecture: "64-bit",
  })
  assert.deepEqual(assetPlatform("Amarula-aarch64.AppImage"), {
    platform: "Linux",
    architecture: "ARM64",
  })
})

it("skips newer releases without installers and preserves pre-release labels", () => {
  const releases = parseReleases([
    release("0.3.0-beta", "2026-10-23T16:00:00Z", { assets: [] }),
    release("0.2.0-beta", "2026-10-22T16:00:00Z", { prerelease: true }),
  ])
  assert.equal(latestBuild(releases, "release")?.tag, "0.2.0-beta")
  assert.equal(latestBuild(releases, "release")?.prerelease, true)
  assert.equal(latestBuild(releases, "nightly"), null)
})

/*
 * Limits on cloud projects (convex/cloud.ts), shared with the /api/cloud
 * routes. Keep CLOUD_LIMIT_BYTES in step with the pricing page.
 */

/** What each user's files may take up in all, every version counted once per file. */
export const CLOUD_LIMIT_BYTES = 20 * 1024 ** 3
/** How many projects a user can keep in the cloud. */
export const MAX_PROJECTS = 200
/** Versions kept per project; older ones are deleted as new ones are saved. */
export const MAX_VERSIONS = 30
/** Files in one version (the project file, its audio, frozen tracks' renders). */
export const MAX_FILES = 2000
/** The largest single file. */
export const MAX_FILE_BYTES = 1024 ** 3
export const MAX_PATH_LENGTH = 400
export const MAX_NAME_LENGTH = 120

/** A path within a project's folder: relative, forward slashes, no "." or ".." parts. */
export function isProjectPath(path: string) {
  if (!path || path.length > MAX_PATH_LENGTH || path.includes("\\"))
    return false
  const parts = path.split("/")
  return parts.every(
    (part) =>
      part !== "" && part !== "." && part !== ".." && !part.includes(":")
  )
}

export const isSha256 = (text: string) => /^[0-9a-f]{64}$/.test(text)

/** The project file a version opens with: a .amarula at the top of its folder. */
export const projectFileOf = (files: { path: string }[]) =>
  files.find(
    (file) => !file.path.includes("/") && file.path.endsWith(".amarula")
  )

/** Hex from the base64 SHA-256 Convex keeps for stored files. */
export const hexOf = (base64: string) =>
  Array.from(atob(base64), (char) =>
    char.charCodeAt(0).toString(16).padStart(2, "0")
  ).join("")

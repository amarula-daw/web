import { auth } from "@clerk/nextjs/server"
import { ConvexError } from "convex/values"

import { getEntitlement } from "@/lib/desktop/entitlement"

/*
 * Shared by the /api/cloud routes: the desktop app's Clerk OAuth token says
 * whose projects they are, and cloud storage comes with Awma + Cloud. The
 * rules about the projects themselves are in convex/cloud.ts.
 */

export const noStore = { "cache-control": "no-store" }

export const error = (status: number, message: string) =>
  Response.json({ error: message }, { status, headers: noStore })

/** Runs a cloud request for the signed-in subscriber; Convex's rule errors become 400s. */
export async function asCloudUser(
  handler: (userId: string) => Promise<Response>
): Promise<Response> {
  const session = await auth({ acceptsToken: "oauth_token" })
  if (!session.isAuthenticated)
    return error(401, "Sign in to Amarula again to use the cloud.")
  const entitlement = await getEntitlement(session.userId)
  if (!entitlement.active)
    return error(
      403,
      "Cloud projects come with Awma + Cloud; subscribe on amarula.app to keep projects in the cloud."
    )
  try {
    return await handler(session.userId)
  } catch (thrown) {
    if (thrown instanceof ConvexError && typeof thrown.data === "string")
      return error(400, thrown.data)
    throw thrown
  }
}

/** A request's JSON body as an object; empty when there's none or it isn't JSON. */
export async function jsonBody(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  return body && typeof body === "object" && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {}
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value)

/** { sha256, byteLength } entries, or null when they aren't. */
export function fileSizes(value: unknown) {
  if (!Array.isArray(value)) return null
  const files: { sha256: string; byteLength: number }[] = []
  for (const file of value) {
    if (
      !isRecord(file) ||
      typeof file.sha256 !== "string" ||
      typeof file.byteLength !== "number" ||
      !Number.isSafeInteger(file.byteLength)
    )
      return null
    files.push({
      sha256: file.sha256.toLowerCase(),
      byteLength: file.byteLength,
    })
  }
  return files
}

/** A version's { path, sha256, byteLength, storageId } entries, or null when they aren't. */
export function versionFiles(value: unknown) {
  const sizes = fileSizes(value)
  if (!sizes || !Array.isArray(value)) return null
  const files: {
    path: string
    sha256: string
    byteLength: number
    storageId: string | null
  }[] = []
  for (const [index, file] of (value as Record<string, unknown>[]).entries()) {
    if (typeof file.path !== "string") return null
    if (
      file.storageId !== undefined &&
      file.storageId !== null &&
      typeof file.storageId !== "string"
    )
      return null
    files.push({
      ...sizes[index],
      path: file.path,
      storageId: (file.storageId as string | null | undefined) ?? null,
    })
  }
  return files
}

import { api } from "@/convex/_generated/api"
import {
  asCloudUser,
  error,
  jsonBody,
  noStore,
  versionFiles,
} from "@/lib/cloud/api"
import { convexMutation } from "@/lib/desktop/convex"

/**
 * POST /api/cloud/projects/:id/versions { deviceName, baseVersion, files:
 * [{ path, sha256, byteLength, storageId? }] }: saves a new version, from
 * files already in the cloud or just uploaded (storageId). Answers with the
 * project, the version's number, and the version it followed if another
 * computer saved after baseVersion (replaced).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await jsonBody(request)
  const files = versionFiles(body.files)
  if (!files)
    return error(
      400,
      "'files' must be a list of { path, sha256, byteLength, storageId? }"
    )
  if (typeof body.deviceName !== "string")
    return error(400, "'deviceName' must be a string")
  const baseVersion = body.baseVersion ?? null
  if (baseVersion !== null && !Number.isSafeInteger(baseVersion))
    return error(400, "'baseVersion' must be a version number or null")
  const deviceName = body.deviceName

  return asCloudUser(async (userId) => {
    const result = await convexMutation(api.cloud.commit, {
      userId,
      projectId: id,
      deviceName,
      baseVersion: baseVersion as number | null,
      files,
    })
    if (result.error !== null) return error(400, result.error)
    const { project, version, replaced } = result
    return Response.json({ project, version, replaced }, { headers: noStore })
  })
}

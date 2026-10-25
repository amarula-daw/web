import { api } from "@/convex/_generated/api"
import {
  asCloudUser,
  error,
  fileSizes,
  jsonBody,
  noStore,
} from "@/lib/cloud/api"
import { convexMutation } from "@/lib/desktop/convex"

/**
 * POST /api/cloud/projects/:id/prepare { files: [{ sha256, byteLength }] }:
 * the files a new version needs uploaded, each with where to POST its bytes
 * ({ missing: [{ sha256, uploadUrl }] }; the upload answers with a storageId).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const files = fileSizes((await jsonBody(request)).files)
  if (!files)
    return error(400, "'files' must be a list of { sha256, byteLength }")
  return asCloudUser(async (userId) =>
    Response.json(
      {
        missing: await convexMutation(api.cloud.prepare, {
          userId,
          projectId: id,
          files,
        }),
      },
      { headers: noStore }
    )
  )
}

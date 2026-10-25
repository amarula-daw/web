import { api } from "@/convex/_generated/api"
import { asCloudUser, error, noStore } from "@/lib/cloud/api"
import { convexQuery } from "@/lib/desktop/convex"

/** GET /api/cloud/projects/:id/versions/:version: a version's files, each with a URL to download it from. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; version: string }> }
) {
  const { id, version } = await params
  const number = Number(version)
  if (!Number.isSafeInteger(number) || number < 1)
    return error(404, "There's no such version")
  return asCloudUser(async (userId) =>
    Response.json(
      await convexQuery(api.cloud.getVersion, {
        userId,
        projectId: id,
        version: number,
      }),
      { headers: noStore }
    )
  )
}

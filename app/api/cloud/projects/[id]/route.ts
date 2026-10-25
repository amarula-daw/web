import { api } from "@/convex/_generated/api"
import { asCloudUser, noStore } from "@/lib/cloud/api"
import { convexMutation, convexQuery } from "@/lib/desktop/convex"

type Params = { params: Promise<{ id: string }> }

/** GET /api/cloud/projects/:id: the project and its versions, newest first. */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params
  return asCloudUser(async (userId) =>
    Response.json(await convexQuery(api.cloud.get, { userId, projectId: id }), {
      headers: noStore,
    })
  )
}

/** DELETE /api/cloud/projects/:id: deletes the project and every version of it. */
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params
  return asCloudUser(async (userId) => {
    await convexMutation(api.cloud.remove, { userId, projectId: id })
    return Response.json({}, { headers: noStore })
  })
}

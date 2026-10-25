import { api } from "@/convex/_generated/api"
import { asCloudUser, error, jsonBody, noStore } from "@/lib/cloud/api"
import { convexMutation } from "@/lib/desktop/convex"

/** POST /api/cloud/projects { name }: a new, empty project to save versions to. */
export async function POST(request: Request) {
  const { name } = await jsonBody(request)
  if (typeof name !== "string") return error(400, "'name' must be a string")
  return asCloudUser(async (userId) =>
    Response.json(
      { project: await convexMutation(api.cloud.create, { userId, name }) },
      { headers: noStore }
    )
  )
}

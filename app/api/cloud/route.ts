import { api } from "@/convex/_generated/api"
import { asCloudUser, noStore } from "@/lib/cloud/api"
import { convexQuery } from "@/lib/desktop/convex"

/** GET /api/cloud: the user's cloud projects, latest first, and the space they take up. */
export async function GET() {
  return asCloudUser(async (userId) =>
    Response.json(await convexQuery(api.cloud.list, { userId }), {
      headers: noStore,
    })
  )
}

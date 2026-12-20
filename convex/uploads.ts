import type { Id } from "./_generated/dataModel"
import type { QueryCtx } from "./_generated/server"

/*
 * Files the desktop app uploads (cloud saves, battle beats) arrive by a
 * storage id the app sends back. Only a fresh upload nothing uses yet can
 * be taken (or thrown away) that way, so a storage id that isn't the
 * caller's, such as someone else's cloud file or beat or a marketplace
 * download, can't be.
 */

/** How long after uploading a file can be taken: upload URLs last an hour. */
export const UPLOAD_CLAIM_MS = 2 * 60 * 60 * 1000
/** More listings than the marketplace has (it shows up to 200). */
const MAX_PRODUCTS = 1000

/**
 * Finds whether stored files are recent uploads that no cloud file, beat or
 * marketplace listing uses yet: the stored file if so, else null. Reads the
 * listings once per call of the function it returns, and only if needed.
 */
export function uploadClaims(ctx: QueryCtx) {
  let productFiles: Promise<Set<string>> | null = null
  const listed = async () => {
    const files = new Set<string>()
    for (const product of await ctx.db.query("products").take(MAX_PRODUCTS)) {
      if (product.image) files.add(product.image)
      for (const artifact of product.artifacts) files.add(artifact.storageId)
    }
    return files
  }

  return async (id: Id<"_storage">) => {
    const stored = await ctx.db.system.get("_storage", id)
    if (!stored || Date.now() - stored._creationTime > UPLOAD_CLAIM_MS)
      return null
    const blob = await ctx.db
      .query("cloudBlobs")
      .withIndex("by_storageId", (q) => q.eq("storageId", id))
      .first()
    if (blob) return null
    const beat = await ctx.db
      .query("battleSubmissions")
      .withIndex("by_storageId", (q) => q.eq("storageId", id))
      .first()
    if (beat) return null
    productFiles ??= listed()
    return (await productFiles).has(id) ? null : stored
  }
}

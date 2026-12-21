import { internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { internalMutation, type QueryCtx } from "./_generated/server"

/*
 * Files the desktop app uploads (cloud saves, battle beats) arrive by a
 * storage id the app sends back. Only a fresh upload nothing uses yet can
 * be taken (or thrown away) that way, so a storage id that isn't the
 * caller's, such as someone else's cloud file or beat or a marketplace
 * download, can't be.
 *
 * Uploads nothing ever takes (a save or beat that was never committed)
 * would stay in storage for good, so sweep deletes them once they're too
 * old to be taken.
 */

/** How long after uploading a file can be taken: upload URLs last an hour. */
export const UPLOAD_CLAIM_MS = 2 * 60 * 60 * 1000
/** Uploads nothing has taken this long after uploading are deleted: well past UPLOAD_CLAIM_MS. */
export const ORPHAN_AFTER_MS = 6 * 60 * 60 * 1000
/** More listings than the marketplace has (it shows up to 200). */
const MAX_PRODUCTS = 1000
/** Stored files sweep checks per run; it carries on in another run when there are more. */
const SWEEP_BATCH = 100

/**
 * Finds whether a stored file is used by a cloud file, beat or marketplace
 * listing (the first MAX_PRODUCTS of them). Reads the listings once per call
 * of the function it returns, and only if needed.
 */
function storageUses(ctx: QueryCtx) {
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
    const blob = await ctx.db
      .query("cloudBlobs")
      .withIndex("by_storageId", (q) => q.eq("storageId", id))
      .first()
    if (blob) return true
    const beat = await ctx.db
      .query("battleSubmissions")
      .withIndex("by_storageId", (q) => q.eq("storageId", id))
      .first()
    if (beat) return true
    productFiles ??= listed()
    return (await productFiles).has(id)
  }
}

/**
 * Finds whether stored files are recent uploads that no cloud file, beat or
 * marketplace listing uses yet: the stored file if so, else null.
 */
export function uploadClaims(ctx: QueryCtx) {
  const inUse = storageUses(ctx)
  return async (id: Id<"_storage">) => {
    const stored = await ctx.db.system.get("_storage", id)
    if (!stored || Date.now() - stored._creationTime > UPLOAD_CLAIM_MS)
      return null
    return (await inUse(id)) ? null : stored
  }
}

/**
 * Deletes stored files older than ORPHAN_AFTER_MS that nothing uses: uploads
 * that were never committed. Goes through storage in upload order, each file
 * once, remembering where it got to.
 */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    // It can only tell a listing's files when it sees every listing.
    const products = await ctx.db.query("products").take(MAX_PRODUCTS + 1)
    if (products.length > MAX_PRODUCTS) {
      console.error(
        `uploads.sweep is paused: more than ${MAX_PRODUCTS} marketplace listings`
      )
      return
    }
    const state = await ctx.db.query("storageSweep").first()
    const from = state?.checkedThrough ?? 0
    const before = Date.now() - ORPHAN_AFTER_MS
    const files = await ctx.db.system
      .query("_storage")
      .withIndex("by_creation_time", (q) =>
        q.gt("_creationTime", from).lt("_creationTime", before)
      )
      .take(SWEEP_BATCH)
    if (files.length === 0) return

    const inUse = storageUses(ctx)
    for (const file of files)
      if (!(await inUse(file._id))) await ctx.storage.delete(file._id)

    const checkedThrough = files[files.length - 1]._creationTime
    if (state) await ctx.db.patch("storageSweep", state._id, { checkedThrough })
    else await ctx.db.insert("storageSweep", { checkedThrough })
    if (files.length === SWEEP_BATCH)
      await ctx.scheduler.runAfter(0, internal.uploads.sweep, {})
  },
})

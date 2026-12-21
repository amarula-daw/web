import { ConvexError, v } from "convex/values"

import { internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import {
  CLOUD_LIMIT_BYTES,
  hexOf,
  isProjectPath,
  isSha256,
  MAX_FILE_BYTES,
  MAX_FILES,
  MAX_NAME_LENGTH,
  MAX_PROJECTS,
  MAX_VERSIONS,
  projectFileOf,
} from "./cloudRules"
import { rateLimiter } from "./rateLimits"
import { checkSecret, secretArg } from "./server"
import { UPLOAD_CLAIM_MS, uploadClaims } from "./uploads"

/*
 * Cloud projects, called by the website's /api/cloud routes for the desktop
 * app, which check the Awma + Cloud subscription and pass the user the Clerk
 * OAuth token belongs to (userId). A version lists its files by content
 * (SHA-256); each distinct file is stored once per user (cloudBlobs), so a
 * new version only uploads what changed. Saving a version:
 *
 * 1. prepare: which of its files aren't stored yet, each with an upload URL
 *    (reserved in cloudPendingUploads, so they count against the user's
 *    space while they upload)
 * 2. the app uploads those
 * 3. commit: the version, with the uploads' storage ids
 */

/** Uploads waiting to be committed per user, at most: two saves' worth. */
const MAX_PENDING = 2 * MAX_FILES

const fail = (message: string) => new ConvexError(message)

const userArgs = { ...secretArg, userId: v.string() }

const fileArg = v.object({ sha256: v.string(), byteLength: v.number() })

type Project = Doc<"cloudProjects">

async function requireProject(
  ctx: QueryCtx,
  userId: string,
  projectId: string
): Promise<Project> {
  const id = ctx.db.normalizeId("cloudProjects", projectId)
  const project = id && (await ctx.db.get("cloudProjects", id))
  if (!project || project.userId !== userId)
    throw fail("That project isn't in your cloud")
  return project
}

async function usageOf(ctx: QueryCtx, userId: string) {
  return ctx.db
    .query("cloudUsage")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique()
}

async function addUsage(ctx: MutationCtx, userId: string, bytes: number) {
  const usage = await usageOf(ctx, userId)
  if (usage)
    await ctx.db.patch("cloudUsage", usage._id, {
      bytes: Math.max(0, usage.bytes + bytes),
    })
  else if (bytes > 0) await ctx.db.insert("cloudUsage", { userId, bytes })
}

async function findBlob(ctx: QueryCtx, userId: string, sha256: string) {
  return ctx.db
    .query("cloudBlobs")
    .withIndex("by_userId_and_sha256", (q) =>
      q.eq("userId", userId).eq("sha256", sha256)
    )
    .unique()
}

/** The user's upload reservations, deleting expired ones on the way. */
async function pendingOf(ctx: MutationCtx, userId: string) {
  const now = Date.now()
  const rows = await ctx.db
    .query("cloudPendingUploads")
    .withIndex("by_userId_and_sha256", (q) => q.eq("userId", userId))
    .take(MAX_PENDING * 2)
  const live = []
  for (const row of rows)
    if (row.expiresAt > now) live.push(row)
    else await ctx.db.delete("cloudPendingUploads", row._id)
  return live
}

/**
 * Ends the reservations for these contents: committed, or their uploads
 * deleted. One read of the user's reservations, not one per file.
 */
async function releasePending(
  ctx: MutationCtx,
  userId: string,
  sha256s: Iterable<string>
) {
  const ending = new Set(sha256s)
  const rows = await ctx.db
    .query("cloudPendingUploads")
    .withIndex("by_userId_and_sha256", (q) => q.eq("userId", userId))
    .take(MAX_PENDING * 2)
  for (const row of rows)
    if (ending.has(row.sha256))
      await ctx.db.delete("cloudPendingUploads", row._id)
}

const projectView = (project: Project) => ({
  id: project._id as string,
  name: project.name,
  createdAt: project.createdAt,
  updatedAt: project.updatedAt,
  version: project.latestVersion,
  bytes: project.bytes,
  deviceName: project.deviceName,
})

function checkName(name: string) {
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > MAX_NAME_LENGTH)
    throw fail(`A project's name is 1 to ${MAX_NAME_LENGTH} characters`)
  return trimmed
}

/** The user's cloud projects, latest first, and what their files take up. */
export const list = query({
  args: userArgs,
  handler: async (ctx, { secret, userId }) => {
    checkSecret(secret)
    const projects = await ctx.db
      .query("cloudProjects")
      .withIndex("by_userId_and_updatedAt", (q) => q.eq("userId", userId))
      .order("desc")
      .take(MAX_PROJECTS)
    const usage = await usageOf(ctx, userId)
    return {
      projects: projects
        .filter((project) => project.latestVersion > 0)
        .map(projectView),
      usage: { bytes: usage?.bytes ?? 0, limitBytes: CLOUD_LIMIT_BYTES },
    }
  },
})

/** A new project, empty until its first version is committed. */
export const create = mutation({
  args: { ...userArgs, name: v.string() },
  handler: async (ctx, { secret, userId, name }) => {
    checkSecret(secret)
    const existing = await ctx.db
      .query("cloudProjects")
      .withIndex("by_userId_and_updatedAt", (q) => q.eq("userId", userId))
      .take(MAX_PROJECTS)
    if (existing.length >= MAX_PROJECTS)
      throw fail(
        `You can keep up to ${MAX_PROJECTS} projects in the cloud; delete one to add another`
      )
    const now = Date.now()
    const id = await ctx.db.insert("cloudProjects", {
      userId,
      name: checkName(name),
      createdAt: now,
      updatedAt: now,
      latestVersion: 0,
      bytes: 0,
      deviceName: null,
    })
    return projectView((await ctx.db.get("cloudProjects", id))!)
  },
})

/** A project and its versions, newest first (without their files). */
export const get = query({
  args: { ...userArgs, projectId: v.string() },
  handler: async (ctx, { secret, userId, projectId }) => {
    checkSecret(secret)
    const project = await requireProject(ctx, userId, projectId)
    const versions = await ctx.db
      .query("cloudVersions")
      .withIndex("by_projectId_and_number", (q) =>
        q.eq("projectId", project._id)
      )
      .order("desc")
      .take(MAX_VERSIONS)
    return {
      project: projectView(project),
      versions: versions.map((version) => ({
        version: version.number,
        createdAt: version.createdAt,
        deviceName: version.deviceName,
        bytes: version.bytes,
        files: version.files.length,
      })),
    }
  },
})

/** A version's files, each with a URL to download it from. */
export const getVersion = query({
  args: { ...userArgs, projectId: v.string(), version: v.number() },
  handler: async (ctx, { secret, userId, projectId, version: number }) => {
    checkSecret(secret)
    const project = await requireProject(ctx, userId, projectId)
    const version = await ctx.db
      .query("cloudVersions")
      .withIndex("by_projectId_and_number", (q) =>
        q.eq("projectId", project._id).eq("number", number)
      )
      .unique()
    if (!version) throw fail(`Version ${number} isn't kept any more`)

    const urls = new Map<string, string | null>()
    for (const file of version.files) {
      if (urls.has(file.sha256)) continue
      const blob = await findBlob(ctx, userId, file.sha256)
      urls.set(
        file.sha256,
        blob ? await ctx.storage.getUrl(blob.storageId) : null
      )
    }
    return {
      project: projectView(project),
      version: number,
      createdAt: version.createdAt,
      deviceName: version.deviceName,
      files: version.files.map((file) => ({
        ...file,
        url: urls.get(file.sha256) ?? null,
      })),
    }
  },
})

/**
 * Which of a version's files aren't stored yet, each with an upload URL
 * (POST the file's bytes; it answers with its storageId). Refuses when they
 * wouldn't fit in what's left of the user's space, counting other uploads
 * still waiting to be committed. Preparing the same contents again (a
 * retried save) replaces their reservation rather than adding to it.
 */
export const prepare = mutation({
  args: { ...userArgs, projectId: v.string(), files: v.array(fileArg) },
  handler: async (ctx, { secret, userId, projectId, files }) => {
    checkSecret(secret)
    await requireProject(ctx, userId, projectId)
    if (files.length > MAX_FILES)
      throw fail(`A project can have up to ${MAX_FILES} files in the cloud`)

    const missing = new Map<string, number>()
    for (const file of files) {
      if (!isSha256(file.sha256)) throw fail("A file's SHA-256 is malformed")
      if (file.byteLength < 0 || file.byteLength > MAX_FILE_BYTES)
        throw fail(
          `Files in the cloud can be up to ${MAX_FILE_BYTES / 1024 ** 3} GB`
        )
      if (missing.has(file.sha256)) continue
      if (!(await findBlob(ctx, userId, file.sha256)))
        missing.set(file.sha256, file.byteLength)
    }

    const pending = await pendingOf(ctx, userId)
    const others = pending.filter((row) => !missing.has(row.sha256))
    if (others.length + missing.size > MAX_PENDING)
      throw fail(
        "Too many uploads are still waiting to be saved; try again in a couple of hours"
      )
    const adding = [...missing.values()].reduce((sum, bytes) => sum + bytes, 0)
    const used =
      ((await usageOf(ctx, userId))?.bytes ?? 0) +
      others.reduce((sum, row) => sum + row.byteLength, 0)
    if (used + adding > CLOUD_LIMIT_BYTES)
      throw fail(
        `There isn't room in your cloud for this project (it needs ${gigabytes(adding)} more; ${gigabytes(CLOUD_LIMIT_BYTES - used)} is free). Delete projects you don't need to make room`
      )
    if (missing.size > 0) {
      const { ok } = await rateLimiter.limit(ctx, "cloudUploads", {
        key: userId,
        count: missing.size,
      })
      if (!ok)
        throw fail(
          "You've uploaded a lot to the cloud in the last hour; try again later"
        )
    }

    const expiresAt = Date.now() + UPLOAD_CLAIM_MS
    for (const row of pending)
      if (missing.has(row.sha256))
        await ctx.db.delete("cloudPendingUploads", row._id)
    for (const [sha256, byteLength] of missing)
      await ctx.db.insert("cloudPendingUploads", {
        userId,
        sha256,
        byteLength,
        expiresAt,
      })

    return Promise.all(
      [...missing.keys()].map(async (sha256) => ({
        sha256,
        uploadUrl: await ctx.storage.generateUploadUrl(),
      }))
    )
  },
})

const gigabytes = (bytes: number) =>
  `${(Math.max(0, bytes) / 1024 ** 3).toFixed(bytes < 1024 ** 3 ? 2 : 1)} GB`

/**
 * Saves a new version from files already stored or just uploaded
 * (storageId). baseVersion is the version the app's copy came from: if
 * another computer saved since, both are kept and the result says which it
 * followed (replaced). Uploads that don't match what was said of them are
 * deleted and the reason returned (not thrown, so the deletes stick).
 */
export const commit = mutation({
  args: {
    ...userArgs,
    projectId: v.string(),
    deviceName: v.string(),
    baseVersion: v.union(v.number(), v.null()),
    files: v.array(
      v.object({
        path: v.string(),
        sha256: v.string(),
        byteLength: v.number(),
        storageId: v.union(v.string(), v.null()),
      })
    ),
  },
  handler: async (
    ctx,
    { secret, userId, projectId, deviceName, baseVersion, files }
  ) => {
    checkSecret(secret)

    // Uploads are checked first, so a rejected version leaves nothing stored.
    const uploads = new Map<string, Id<"_storage">>()
    for (const file of files) {
      if (!file.storageId) continue
      const id = ctx.db.system.normalizeId("_storage", file.storageId)
      if (id) uploads.set(file.storageId, id)
    }
    // Only the app's own fresh uploads are thrown away, never stored files.
    const unclaimedUpload = uploadClaims(ctx)
    const reject = async (error: string) => {
      for (const id of uploads.values())
        if (await unclaimedUpload(id)) await ctx.storage.delete(id)
      await releasePending(
        ctx,
        userId,
        files.filter((file) => file.storageId).map((file) => file.sha256)
      )
      return { error }
    }

    let project: Project
    try {
      project = await requireProject(ctx, userId, projectId)
    } catch (error) {
      if (error instanceof ConvexError) return reject(error.data as string)
      throw error
    }
    if (files.length === 0 || files.length > MAX_FILES)
      return reject(`A version has 1 to ${MAX_FILES} files`)
    const paths = new Set<string>()
    for (const file of files) {
      if (!isProjectPath(file.path))
        return reject(`'${file.path}' isn't a path inside the project's folder`)
      if (paths.has(file.path.toLowerCase()))
        return reject(`'${file.path}' is listed twice`)
      paths.add(file.path.toLowerCase())
      if (!isSha256(file.sha256)) return reject("A file's SHA-256 is malformed")
    }
    const projectFile = projectFileOf(files)
    if (!projectFile) return reject("A version needs its .amarula project file")

    // New contents: each upload must be what the app said it was.
    const added: {
      sha256: string
      storageId: Id<"_storage">
      byteLength: number
    }[] = []
    for (const file of files) {
      if (!file.storageId) continue
      const id = uploads.get(file.storageId)
      // Sent again after a save that went through: it's already theirs.
      if (id && (await findBlob(ctx, userId, file.sha256))?.storageId === id)
        continue
      const stored = id && (await unclaimedUpload(id))
      if (!id || !stored)
        return reject(`The upload of '${file.path}' is missing`)
      if (
        hexOf(stored.sha256) !== file.sha256 ||
        stored.size !== file.byteLength
      )
        return reject(
          `'${file.path}' changed while it was uploading; try again`
        )
      added.push({
        sha256: file.sha256,
        storageId: id,
        byteLength: stored.size,
      })
    }

    // Every distinct file must be stored already or uploaded now, and the
    // new ones must fit: prepare's sizes were only the app's word.
    let adding = 0
    for (const sha256 of new Set(files.map((file) => file.sha256))) {
      if (await findBlob(ctx, userId, sha256)) continue
      const blob = added.find((item) => item.sha256 === sha256)
      if (!blob) return reject("A file wasn't uploaded; try again")
      if (blob.byteLength > MAX_FILE_BYTES)
        return reject(
          `Files in the cloud can be up to ${MAX_FILE_BYTES / 1024 ** 3} GB`
        )
      adding += blob.byteLength
    }
    const used = (await usageOf(ctx, userId))?.bytes ?? 0
    if (used + adding > CLOUD_LIMIT_BYTES)
      return reject(
        `There isn't room in your cloud for this version (it needs ${gigabytes(adding)} more; ${gigabytes(CLOUD_LIMIT_BYTES - used)} is free). Delete projects you don't need to make room`
      )

    for (const blob of added) {
      if (await findBlob(ctx, userId, blob.sha256)) {
        // Uploaded twice (two saves at once, or the same file at two paths).
        if (!(await isStoredBlob(ctx, userId, blob.storageId)))
          await ctx.storage.delete(blob.storageId)
        continue
      }
      await ctx.db.insert("cloudBlobs", { userId, refs: 0, ...blob })
      await addUsage(ctx, userId, blob.byteLength)
    }
    await releasePending(
      ctx,
      userId,
      files.map((file) => file.sha256)
    )

    let bytes = 0
    for (const sha256 of new Set(files.map((file) => file.sha256))) {
      const blob = (await findBlob(ctx, userId, sha256))!
      await ctx.db.patch("cloudBlobs", blob._id, { refs: blob.refs + 1 })
      bytes += blob.byteLength
    }

    const previous = project.latestVersion
    const number = previous + 1
    const now = Date.now()
    const device = deviceName.trim().slice(0, 100) || "Unknown computer"
    await ctx.db.insert("cloudVersions", {
      projectId: project._id,
      userId,
      number,
      createdAt: now,
      deviceName: device,
      bytes,
      files: files.map(({ path, sha256, byteLength }) => ({
        path,
        sha256,
        byteLength,
      })),
    })
    await ctx.db.patch("cloudProjects", project._id, {
      name: projectFile.path
        .slice(0, -".amarula".length)
        .slice(0, MAX_NAME_LENGTH),
      updatedAt: now,
      latestVersion: number,
      bytes,
      deviceName: device,
    })
    if (number > MAX_VERSIONS)
      await ctx.scheduler.runAfter(0, internal.cloud.pruneVersions, {
        projectId: project._id,
        below: number - MAX_VERSIONS + 1,
      })

    const replaced =
      baseVersion !== null && previous > 0 && baseVersion !== previous
        ? { version: previous, deviceName: project.deviceName }
        : null
    return {
      error: null,
      project: projectView((await ctx.db.get("cloudProjects", project._id))!),
      version: number,
      replaced,
    }
  },
})

/** Whether a stored file is one of the user's blobs (then it's kept). */
async function isStoredBlob(
  ctx: QueryCtx,
  userId: string,
  storageId: Id<"_storage">
) {
  const stored = await ctx.db.system.get("_storage", storageId)
  if (!stored) return true // nothing to delete
  const blob = await findBlob(ctx, userId, hexOf(stored.sha256))
  return blob?.storageId === storageId
}

/** Drops a version's hold on its files, deleting those nothing else uses. */
async function releaseVersion(ctx: MutationCtx, version: Doc<"cloudVersions">) {
  for (const sha256 of new Set(version.files.map((file) => file.sha256))) {
    const blob = await findBlob(ctx, version.userId, sha256)
    if (!blob) continue
    if (blob.refs > 1) {
      await ctx.db.patch("cloudBlobs", blob._id, { refs: blob.refs - 1 })
      continue
    }
    await ctx.db.delete("cloudBlobs", blob._id)
    await ctx.storage.delete(blob.storageId)
    await addUsage(ctx, version.userId, -blob.byteLength)
  }
  await ctx.db.delete("cloudVersions", version._id)
}

/** Deletes a project's versions numbered below `below`, a few at a time. */
export const pruneVersions = internalMutation({
  args: { projectId: v.id("cloudProjects"), below: v.number() },
  handler: async (ctx, { projectId, below }) => {
    const old = await ctx.db
      .query("cloudVersions")
      .withIndex("by_projectId_and_number", (q) =>
        q.eq("projectId", projectId).lt("number", below)
      )
      .take(2)
    for (const version of old) await releaseVersion(ctx, version)
    if (old.length === 2)
      await ctx.scheduler.runAfter(0, internal.cloud.pruneVersions, {
        projectId,
        below,
      })
  },
})

/** Deletes a project at once; its versions and files go in the background. */
export const remove = mutation({
  args: { ...userArgs, projectId: v.string() },
  handler: async (ctx, { secret, userId, projectId }) => {
    checkSecret(secret)
    const project = await requireProject(ctx, userId, projectId)
    await ctx.db.delete("cloudProjects", project._id)
    await ctx.scheduler.runAfter(0, internal.cloud.pruneVersions, {
      projectId: project._id,
      below: Number.MAX_SAFE_INTEGER,
    })
    return null
  },
})

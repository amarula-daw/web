import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { afterEach, beforeEach, describe, it as test } from "node:test"

import { setSystemTime } from "bun:test"

import { convexTest } from "convex-test"

import { withRateLimiter } from "../lib/testing/convex-components"

import { api, internal } from "./_generated/api"
import { CLOUD_LIMIT_BYTES, MAX_FILE_BYTES, MAX_VERSIONS } from "./cloudRules"
import schema from "./schema"
import { ORPHAN_AFTER_MS } from "./uploads"

const secret = "test-secret"
process.env.CONVEX_SERVER_SECRET = secret

// Bun has no import.meta.glob; these are the modules cloud projects use.
const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./_generated/server.js": () => import("./_generated/server.js"),
  "./cloud.ts": () => import("./cloud"),
  "./schema.ts": () => import("./schema"),
  "./uploads.ts": () => import("./uploads"),
}

const newTest = () => withRateLimiter(convexTest(schema, modules))
let t: ReturnType<typeof newTest>
const userId = "user_1"
const as = { secret, userId }

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex")

/** Stores contents as an upload would, returning its storage id. */
const upload = (text: string) =>
  t.run((ctx) => ctx.storage.store(new Blob([text])))

/** Saves a version of a project's files, uploading what prepare asks for. */
async function save(
  projectId: string,
  files: Record<string, string>,
  baseVersion: number | null = null
) {
  const entries = Object.entries(files).map(([path, text]) => ({
    path,
    text,
    sha256: sha256(text),
    byteLength: text.length,
  }))
  const missing = await t.mutation(api.cloud.prepare, {
    ...as,
    projectId,
    files: entries.map(({ sha256, byteLength }) => ({ sha256, byteLength })),
  })
  const uploaded = new Map<string, string>()
  for (const { sha256: hash } of missing) {
    const entry = entries.find((file) => file.sha256 === hash)!
    uploaded.set(hash, await upload(entry.text))
  }
  return t.mutation(api.cloud.commit, {
    ...as,
    projectId,
    deviceName: "Ada's Mac",
    baseVersion,
    files: entries.map(({ path, sha256: hash, byteLength }) => {
      const storageId = uploaded.get(hash) ?? null
      uploaded.delete(hash) // a second path with the same contents doesn't upload again
      return { path, sha256: hash, byteLength, storageId }
    }),
  })
}

const blobCount = () =>
  t.run(async (ctx) => (await ctx.db.query("cloudBlobs").collect()).length)
const storedCount = () =>
  t.run(async (ctx) => (await ctx.db.system.query("_storage").collect()).length)

const pendingCount = () =>
  t.run(
    async (ctx) => (await ctx.db.query("cloudPendingUploads").collect()).length
  )

describe("cloud projects", () => {
  beforeEach(() => {
    t = newTest()
  })
  afterEach(() => {
    setSystemTime()
  })

  test("only the website's server can call them", async () => {
    await assert.rejects(
      t.query(api.cloud.list, { secret: "nope", userId }),
      /Unauthorized/
    )
  })

  test("a new project shows once its first version is saved", async () => {
    const project = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    assert.deepEqual((await t.query(api.cloud.list, as)).projects, [])

    const saved = await save(project.id, {
      "Song.amarula": "<EDIT/>",
      "Samples/kick.wav": "kick",
    })
    assert.equal(saved.error, null)
    assert.equal(saved.version, 1)

    const { projects, usage } = await t.query(api.cloud.list, as)
    assert.equal(projects.length, 1)
    assert.equal(projects[0].name, "Song")
    assert.equal(projects[0].deviceName, "Ada's Mac")
    assert.deepEqual(usage, { bytes: 11, limitBytes: CLOUD_LIMIT_BYTES })
  })

  test("a new version only uploads what changed, and files are stored once", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    await save(id, { "Song.amarula": "v1", "kick.wav": "kick" })

    const missing = await t.mutation(api.cloud.prepare, {
      ...as,
      projectId: id,
      files: [
        { sha256: sha256("v2"), byteLength: 2 },
        { sha256: sha256("kick"), byteLength: 4 },
      ],
    })
    assert.deepEqual(
      missing.map((file) => file.sha256),
      [sha256("v2")]
    )

    await save(
      id,
      { "Song.amarula": "v2", "kick.wav": "kick", "Copy of kick.wav": "kick" },
      1
    )
    assert.equal(await blobCount(), 3) // v1, v2, kick

    const version = await t.query(api.cloud.getVersion, {
      ...as,
      projectId: id,
      version: 2,
    })
    assert.equal(version.files.length, 3)
    assert.ok(version.files.every((file) => file.url))
  })

  test("saving over another computer's version keeps both and says so", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    await save(id, { "Song.amarula": "v1" })
    await save(id, { "Song.amarula": "v2" }, 1)
    const stale = await save(id, { "Song.amarula": "mine" }, 1)
    assert.ok(stale.error === null)
    assert.equal(stale.version, 3)
    assert.deepEqual(stale.replaced, { version: 2, deviceName: "Ada's Mac" })
    const history = await t.query(api.cloud.get, { ...as, projectId: id })
    assert.deepEqual(
      history.versions.map((version) => version.version),
      [3, 2, 1]
    )
  })

  test("uploads that don't match are deleted and the version refused", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    const storageId = await upload("something else")
    const result = await t.mutation(api.cloud.commit, {
      ...as,
      projectId: id,
      deviceName: "Ada's Mac",
      baseVersion: null,
      files: [
        {
          path: "Song.amarula",
          sha256: sha256("v1"),
          byteLength: 2,
          storageId,
        },
      ],
    })
    assert.match(result.error!, /changed while it was uploading/)
    assert.equal(await storedCount(), 0)
  })

  test("versions need a project file and paths inside the project", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    assert.match((await save(id, { "kick.wav": "kick" })).error!, /\.amarula/)
    assert.match(
      (await save(id, { "Song.amarula": "v1", "../secret.txt": "x" })).error!,
      /isn't a path inside/
    )
  })

  test("other people's projects aren't reachable", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    await assert.rejects(
      t.query(api.cloud.get, { secret, userId: "user_2", projectId: id }),
      /isn't in your cloud/
    )
  })

  test("another user's stored files can't be taken or deleted", async () => {
    const other = { secret, userId: "user_2" }
    const theirs = await t.mutation(api.cloud.create, { ...other, name: "Hit" })
    await t.mutation(api.cloud.prepare, {
      ...other,
      projectId: theirs.id,
      files: [{ sha256: sha256("theirs"), byteLength: 6 }],
    })
    const storageId = await upload("theirs")
    await t.mutation(api.cloud.commit, {
      ...other,
      projectId: theirs.id,
      deviceName: "Their Mac",
      baseVersion: null,
      files: [
        {
          path: "Hit.amarula",
          sha256: sha256("theirs"),
          byteLength: 6,
          storageId,
        },
      ],
    })

    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    const commit = (path: string) =>
      t.mutation(api.cloud.commit, {
        ...as,
        projectId: id,
        deviceName: "Ada's Mac",
        baseVersion: null,
        files: [{ path, sha256: sha256("theirs"), byteLength: 6, storageId }],
      })
    assert.match((await commit("Song.amarula")).error!, /is missing/)
    assert.match((await commit("../Song.amarula")).error!, /isn't a path/)
    assert.ok(await t.run((ctx) => ctx.db.system.get("_storage", storageId)))
    assert.equal(await blobCount(), 1)
  })

  test("a save sent again after it went through still works", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    const storageId = await upload("v1")
    const commit = (baseVersion: number | null) =>
      t.mutation(api.cloud.commit, {
        ...as,
        projectId: id,
        deviceName: "Ada's Mac",
        baseVersion,
        files: [
          {
            path: "Song.amarula",
            sha256: sha256("v1"),
            byteLength: 2,
            storageId,
          },
        ],
      })
    assert.equal((await commit(null)).error, null)
    const again = await commit(1)
    assert.equal(again.error, null)
    assert.equal(again.version, 2)
    assert.equal(await storedCount(), 1)
  })

  test("there has to be room for what's committed, whatever prepare was told", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    await t.run((ctx) =>
      ctx.db.insert("cloudUsage", { userId, bytes: CLOUD_LIMIT_BYTES - 1 })
    )
    const storageId = await upload("v1")
    const result = await t.mutation(api.cloud.commit, {
      ...as,
      projectId: id,
      deviceName: "Ada's Mac",
      baseVersion: null,
      files: [
        {
          path: "Song.amarula",
          sha256: sha256("v1"),
          byteLength: 2,
          storageId,
        },
      ],
    })
    assert.match(result.error!, /There isn't room/)
    assert.equal(await storedCount(), 0)
    assert.equal(await blobCount(), 0)
  })

  test("there has to be room", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    await assert.rejects(
      t.mutation(api.cloud.prepare, {
        ...as,
        projectId: id,
        files: [{ sha256: sha256("huge"), byteLength: CLOUD_LIMIT_BYTES + 1 }],
      }),
      /Files in the cloud can be up to|There isn't room/
    )
  })

  test("old versions are dropped, and their files once nothing uses them", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    for (let i = 1; i <= MAX_VERSIONS + 2; i++)
      await save(
        id,
        { "Song.amarula": `v${i}`, "kick.wav": "kick" },
        i - 1 || null
      )
    await t.finishAllScheduledFunctions(() => {})
    const history = await t.query(api.cloud.get, { ...as, projectId: id })
    assert.equal(history.versions.length, MAX_VERSIONS)
    assert.equal(history.versions.at(-1)!.version, 3)
    assert.equal(await blobCount(), MAX_VERSIONS + 1) // each version's file, and the kick
  })

  test("deleting a project deletes its files", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    await save(id, { "Song.amarula": "v1", "kick.wav": "kick" })
    await t.mutation(api.cloud.remove, { ...as, projectId: id })
    await t.finishAllScheduledFunctions(() => {})
    assert.equal(await blobCount(), 0)
    assert.equal(await storedCount(), 0)
    assert.equal((await t.query(api.cloud.list, as)).usage.bytes, 0)
  })

  test("uploads waiting to be committed count against the space", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    const huge = Array.from(
      { length: CLOUD_LIMIT_BYTES / MAX_FILE_BYTES },
      (_, i) => ({ sha256: sha256(`take ${i}`), byteLength: MAX_FILE_BYTES })
    )
    await t.mutation(api.cloud.prepare, { ...as, projectId: id, files: huge })
    await assert.rejects(
      t.mutation(api.cloud.prepare, {
        ...as,
        projectId: id,
        files: [{ sha256: sha256("v1"), byteLength: 2 }],
      }),
      /There isn't room/
    )
    // A retried save replaces its own reservations rather than adding to them.
    await t.mutation(api.cloud.prepare, { ...as, projectId: id, files: huge })
    assert.equal(await pendingCount(), huge.length)

    // Once they can't be committed any more, they stop counting.
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query("cloudPendingUploads").collect())
        await ctx.db.patch(row._id, { expiresAt: Date.now() - 1 })
    })
    const saved = await save(id, { "Song.amarula": "v1" })
    assert.equal(saved.error, null)
    assert.equal(await pendingCount(), 0) // expired ones cleared, the saved one released
  })

  test("a refused version releases its reservations", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    await t.mutation(api.cloud.prepare, {
      ...as,
      projectId: id,
      files: [{ sha256: sha256("v1"), byteLength: 2 }],
    })
    const storageId = await upload("not v1")
    const result = await t.mutation(api.cloud.commit, {
      ...as,
      projectId: id,
      deviceName: "Ada's Mac",
      baseVersion: null,
      files: [
        {
          path: "Song.amarula",
          sha256: sha256("v1"),
          byteLength: 6,
          storageId,
        },
      ],
    })
    assert.match(result.error ?? "", /changed while it was uploading/)
    assert.equal(await pendingCount(), 0)
  })

  test("uploads never committed are deleted; stored files are kept", async () => {
    const { id } = await t.mutation(api.cloud.create, { ...as, name: "Song" })
    await save(id, { "Song.amarula": "v1" })
    await upload("abandoned")
    assert.equal(await storedCount(), 2)

    // Too recent: it could still be committed.
    await t.mutation(internal.uploads.sweep, {})
    assert.equal(await storedCount(), 2)

    setSystemTime(new Date(Date.now() + ORPHAN_AFTER_MS + 60_000))
    await t.mutation(internal.uploads.sweep, {})
    assert.equal(await storedCount(), 1)
    assert.equal(await blobCount(), 1)
    const version = await t.query(api.cloud.getVersion, {
      ...as,
      projectId: id,
      version: 1,
    })
    assert.ok(version.files[0].url)
  })
})

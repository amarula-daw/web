import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { beforeEach, describe, it as test } from "node:test"

import { convexTest } from "convex-test"

import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import {
  BODY_MAX,
  cleanSuggestion,
  parseTarget,
  SUGGESTIONS_PER_DAY,
  TITLE_MAX,
} from "./roadmapRules"
import schema from "./schema"

const secret = "test-secret"
process.env.CONVEX_SERVER_SECRET = secret

// Bun has no import.meta.glob; these are the modules the roadmap uses.
const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./_generated/server.js": () => import("./_generated/server.js"),
  "./roadmap.ts": () => import("./roadmap"),
  "./schema.ts": () => import("./schema"),
}

/** A component's schema and module map, from its package's source. */
async function component(packageDir: string) {
  const dir = join(packageDir, "src")
  const files = readdirSync(join(dir, "component"), { recursive: true })
    .map((file) => `component/${file}`)
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  const { default: schema } = await import(join(dir, "component/schema.ts"))
  const modules = Object.fromEntries(
    files.map((file) => [`./${file}`, () => import(join(dir, file))])
  )
  return [schema, modules] as const
}

// The rate limiter (and the batch worker it uses), as convex.config.ts mounts it.
const limiterDir = dirname(
  require.resolve("@convex-dev/rate-limiter/package.json")
)
const workerDir = dirname(
  require.resolve("@convex-dev/batch-worker/package.json", {
    paths: [limiterDir],
  })
)
const limiter = await component(limiterDir)
const worker = await component(workerDir)

function newTest() {
  const t = convexTest(schema, modules)
  t.registerComponent("rateLimiter", ...limiter)
  t.registerComponent("rateLimiter/batchWorker", ...worker)
  return t
}

let t: ReturnType<typeof newTest>

const suggest = (userId: string, title = "MIDI learn", body = "") =>
  t.mutation(api.roadmap.createSuggestion, {
    secret,
    userId,
    authorName: userId,
    title,
    body,
  })
const vote = (userId: string, target: string) =>
  t.mutation(api.roadmap.toggleVote, { secret, userId, target })
const featureIds = ["capture-midi", "clip-launcher"]
const overview = (userId: string | null) =>
  t.query(api.roadmap.overview, { secret, userId, featureIds })

beforeEach(() => {
  t = newTest()
})

describe("roadmap rules", () => {
  test("parses vote targets", () => {
    assert.deepEqual(parseTarget("feature:capture-midi"), {
      kind: "feature",
      id: "capture-midi",
    })
    assert.equal(parseTarget("feature:Capture MIDI"), null)
    assert.equal(parseTarget("suggestion:"), null)
    assert.equal(parseTarget("battle:abc"), null)
    assert.equal(parseTarget("capture-midi"), null)
  })

  test("tidies and checks suggestions", () => {
    assert.deepEqual(cleanSuggestion("  MIDI \n learn ", " Map knobs.\r\n"), {
      ok: true,
      title: "MIDI learn",
      body: "Map knobs.",
    })
    assert.equal(cleanSuggestion("   ", "details").ok, false)
    assert.equal(cleanSuggestion("x".repeat(TITLE_MAX), "").ok, true)
    assert.equal(cleanSuggestion("x".repeat(TITLE_MAX + 1), "").ok, false)
    assert.equal(cleanSuggestion("ok", "x".repeat(BODY_MAX + 1)).ok, false)
    // Emoji count as one character each.
    assert.equal(cleanSuggestion("🎹".repeat(TITLE_MAX), "").ok, true)
  })
})

describe("roadmap votes", () => {
  test("voting again takes the vote back", async () => {
    assert.deepEqual(await vote("ada", "feature:capture-midi"), {
      voted: true,
      votes: 1,
    })
    assert.deepEqual(await vote("bob", "feature:capture-midi"), {
      voted: true,
      votes: 2,
    })
    assert.deepEqual(await vote("ada", "feature:capture-midi"), {
      voted: false,
      votes: 1,
    })
    const view = await overview("bob")
    assert.equal(view.featureVotes["capture-midi"], 1)
    assert.deepEqual(view.voted, ["feature:capture-midi"])
    assert.deepEqual((await overview("ada")).voted, [])
  })

  test("keeps one vote per user and target", async () => {
    for (let i = 0; i < 5; i++) await vote("ada", "feature:clip-launcher")
    const votes = await t.run((ctx) =>
      ctx.db
        .query("roadmapVotes")
        .withIndex("by_userId_and_target", (q) =>
          q.eq("userId", "ada").eq("target", "feature:clip-launcher")
        )
        .collect()
    )
    assert.equal(votes.length, 1)
    assert.equal(
      (await overview(null)).featureVotes["clip-launcher"],
      1,
      "an odd number of toggles leaves one vote"
    )
  })

  test("counts suggestion votes on the suggestion", async () => {
    const id = await suggest("ada")
    // The author's vote is already on it.
    assert.deepEqual(await vote("ada", `suggestion:${id}`), {
      voted: false,
      votes: 0,
    })
    await vote("bob", `suggestion:${id}`)
    await vote("cy", `suggestion:${id}`)
    const [listed] = (await overview("bob")).suggestions
    assert.equal(listed.votes, 2)
    assert.equal(listed.mine, false)
  })

  test("shows votes only for the features on the page", async () => {
    await vote("ada", "feature:capture-midi")
    await vote("ada", "feature:not-on-the-page")
    const view = await overview("ada")
    assert.deepEqual(view.featureVotes, { "capture-midi": 1 })
    assert.deepEqual(view.voted, ["feature:capture-midi"])
  })

  test("refuses targets that don't exist", async () => {
    await assert.rejects(vote("ada", "suggestion:nope"), /doesn't exist/)
    await assert.rejects(vote("ada", "feature:Bad Id"), /can vote for/)
    await assert.rejects(vote("ada", "nothing"), /can vote for/)
  })

  test("needs the server secret", async () => {
    await assert.rejects(
      t.mutation(api.roadmap.toggleVote, {
        secret: "wrong",
        userId: "ada",
        target: "feature:capture-midi",
      }),
      /Unauthorized/
    )
    await assert.rejects(
      t.query(api.roadmap.overview, {
        secret: "wrong",
        userId: null,
        featureIds,
      }),
      /Unauthorized/
    )
  })
})

describe("roadmap suggestions", () => {
  test("posts a tidied suggestion with the author's vote", async () => {
    const id = await suggest("ada", "  Sidechain   from any track ", " Please ")
    const view = await overview("ada")
    assert.deepEqual(view.suggestions, [
      {
        id,
        title: "Sidechain from any track",
        body: "Please",
        authorName: "ada",
        status: "open",
        featureId: null,
        votes: 1,
        createdAt: view.suggestions[0].createdAt,
        mine: true,
      },
    ])
    assert.deepEqual(view.voted, [`suggestion:${id}`])
    // Signed out sees it without ownership.
    assert.equal((await overview(null)).suggestions[0].mine, false)
  })

  test("rejects empty and too-long suggestions", async () => {
    await assert.rejects(suggest("ada", "  "), /title/)
    await assert.rejects(suggest("ada", "x".repeat(TITLE_MAX + 1)), /title/)
    await assert.rejects(
      suggest("ada", "ok", "x".repeat(BODY_MAX + 1)),
      /details/
    )
    assert.equal((await overview(null)).suggestions.length, 0)
  })

  test(`limits each user to ${SUGGESTIONS_PER_DAY} a day`, async () => {
    for (let i = 0; i < SUGGESTIONS_PER_DAY; i++)
      await suggest("ada", `Idea ${i}`)
    await assert.rejects(suggest("ada", "One more"), /a day/)
    // Rejected ones don't count against anyone else.
    await suggest("bob", "Bob's idea")
    assert.equal(
      (await overview(null)).suggestions.length,
      SUGGESTIONS_PER_DAY + 1
    )
  })

  test("invalid suggestions don't use up the daily limit", async () => {
    for (let i = 0; i < SUGGESTIONS_PER_DAY; i++)
      await assert.rejects(suggest("ada", ""), /title/)
    await suggest("ada", "Still allowed")
  })

  test("moderation sets status and the feature it became", async () => {
    const id = await suggest("ada")
    await t.mutation(internal.roadmap.setSuggestionStatus, {
      id,
      status: "planned",
      featureId: "midi-learn",
    })
    let [listed] = (await overview(null)).suggestions
    assert.equal(listed.status, "planned")
    assert.equal(listed.featureId, "midi-learn")

    // Leaving featureId out keeps it; null clears it.
    await t.mutation(internal.roadmap.setSuggestionStatus, {
      id,
      status: "shipped",
    })
    ;[listed] = (await overview(null)).suggestions
    assert.equal(listed.featureId, "midi-learn")
    await t.mutation(internal.roadmap.setSuggestionStatus, {
      id,
      status: "declined",
      featureId: null,
    })
    ;[listed] = (await overview(null)).suggestions
    assert.equal(listed.status, "declined")
    assert.equal(listed.featureId, null)

    // An empty featureId unlinks too, rather than storing "".
    await t.mutation(internal.roadmap.setSuggestionStatus, {
      id,
      status: "planned",
      featureId: "midi-learn",
    })
    await t.mutation(internal.roadmap.setSuggestionStatus, {
      id,
      status: "open",
      featureId: "",
    })
    const row = await t.run((ctx) => ctx.db.get("roadmapSuggestions", id))
    assert.equal(row?.featureId, undefined)

    await assert.rejects(
      t.mutation(internal.roadmap.setSuggestionStatus, {
        id,
        status: "open",
        featureId: "Not An Id",
      }),
      /featureId/
    )
  })

  test("moderation removes a suggestion and its votes", async () => {
    const id = await suggest("ada")
    await vote("bob", `suggestion:${id}`)
    await t.mutation(internal.roadmap.removeSuggestion, { id })
    const view = await overview("bob")
    assert.equal(view.suggestions.length, 0)
    assert.deepEqual(view.voted, [])
  })

  test("sorts by votes and by date", async () => {
    const quiet = await suggest("ada", "Quiet")
    const loud = await suggest("bob", "Loud")
    await vote("cy", `suggestion:${loud}`)
    const rows = await t.run((ctx) =>
      ctx.db
        .query("roadmapSuggestions")
        .withIndex("by_votes")
        .order("desc")
        .collect()
    )
    assert.deepEqual(
      rows.map((row) => row._id),
      [loud, quiet] satisfies Id<"roadmapSuggestions">[]
    )
  })
})

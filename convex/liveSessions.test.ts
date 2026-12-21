import assert from "node:assert/strict"
import { beforeEach, describe, it as test } from "node:test"

import { convexTest } from "convex-test"

import { withRateLimiter } from "../lib/testing/convex-components"

import { api, internal } from "./_generated/api"
import { MAX_GUESTS, OWNER_TIMEOUT_MS } from "./liveSessionRules"
import schema from "./schema"

const secret = "test-secret"
process.env.CONVEX_SERVER_SECRET = secret

// Bun has no import.meta.glob; these are the modules live sessions use.
const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./_generated/server.js": () => import("./_generated/server.js"),
  "./liveSessions.ts": () => import("./liveSessions"),
  "./schema.ts": () => import("./schema"),
}

const newTest = () => withRateLimiter(convexTest(schema, modules))
let t: ReturnType<typeof newTest>

const host = (userId: string) =>
  t.mutation(api.liveSessions.host, { secret, userId, name: userId })
/** Joins, throwing the refusal like the route turns it into an error. */
const join = async (userId: string, code: string) => {
  const { error } = await t.mutation(api.liveSessions.join, {
    secret,
    userId,
    code,
    name: userId,
  })
  if (error) throw new Error(error)
}
const poll = async (userId: string, code: string) => {
  const view = await t.mutation(api.liveSessions.poll, {
    secret,
    userId,
    code,
  })
  assert.ok(view)
  return view
}

describe("live sessions", () => {
  beforeEach(() => {
    t = newTest()
  })

  test("guests join by code and see each other, without account ids", async () => {
    const code = await host("owner")
    await join("ana", code)
    await join("ben", code)

    const owner = await poll("owner", code)
    assert.equal(owner.role, "owner")
    assert.equal(owner.participants.length, 3)
    assert.ok(owner.participants.every((p) => p.userId !== null))

    const ana = await poll("ana", code)
    assert.equal(ana.role, "guest")
    assert.ok(ana.participants.every((p) => p.userId === null))
    assert.equal(ana.participants.filter((p) => p.isYou).length, 1)
  })

  test("signals go between a guest and the owner, once", async () => {
    const code = await host("owner")
    await join("ana", code)
    await join("ben", code)
    const owner = (await poll("owner", code)).you
    const ana = (await poll("ana", code)).you
    const ben = (await poll("ben", code)).you

    await t.mutation(api.liveSessions.signal, {
      secret,
      userId: "ana",
      code,
      to: owner,
      kind: "offer",
      sdp: "v=0",
    })
    const first = await poll("owner", code)
    assert.deepEqual(first.signals, [
      { from: ana, to: owner, kind: "offer", sdp: "v=0" },
    ])
    assert.equal((await poll("owner", code)).signals.length, 0)

    await assert.rejects(
      t.mutation(api.liveSessions.signal, {
        secret,
        userId: "ana",
        code,
        to: ben,
        kind: "offer",
        sdp: "v=0",
      }),
      /only connect to the session's owner/
    )
  })

  test("a removed guest is told and can't rejoin", async () => {
    const code = await host("owner")
    await join("ana", code)
    const ana = (await poll("ana", code)).you
    await t.mutation(api.liveSessions.remove, {
      secret,
      userId: "owner",
      code,
      participantId: ana,
    })
    const view = await poll("ana", code)
    assert.equal(view.removed, true)
    // They no longer see who's in it.
    assert.deepEqual(
      view.participants.map((p) => p.isYou),
      [true]
    )
    assert.equal(view.left, true)
    await assert.rejects(join("ana", code), /removed you/)
  })

  test("joining is rate limited, so codes can't be found by trying them", async () => {
    const code = await host("owner")
    for (let i = 0; i < 10; i++)
      await assert.rejects(
        join("guesser", `ZZZZZZZ${"ABCDEFGHJK"[i]}`),
        /doesn't exist/
      )
    await assert.rejects(join("guesser", code), /Too many tries/)
    await join("ana", code) // others aren't held up
  })

  test("sessions are full at the guest limit", async () => {
    const code = await host("owner")
    for (let i = 0; i < MAX_GUESTS; i++) await join(`guest${i}`, code)
    await assert.rejects(join("late", code), /full/)
  })

  test("the owner leaving ends it for everyone", async () => {
    const code = await host("owner")
    await join("ana", code)
    await t.mutation(api.liveSessions.leaveSession, {
      secret,
      userId: "owner",
      code,
    })
    assert.equal((await poll("ana", code)).status, "ended")
    await assert.rejects(join("ben", code), /ended/)
  })

  test("hosting again ends the previous session", async () => {
    const first = await host("owner")
    await host("owner")
    assert.equal((await poll("owner", first)).status, "ended")
  })

  test("sessions whose owner stops polling end", async () => {
    const code = await host("owner")
    await join("ana", code)
    await t.run(async (ctx) => {
      for (const member of await ctx.db.query("liveSessionMembers").collect())
        if (member.isOwner)
          await ctx.db.patch(member._id, {
            lastSeenAt: Date.now() - OWNER_TIMEOUT_MS - 1,
          })
      for (const session of await ctx.db.query("liveSessions").collect())
        await ctx.db.patch(session._id, {
          createdAt: Date.now() - OWNER_TIMEOUT_MS - 1,
        })
    })
    await t.mutation(internal.liveSessions.endStale, {})
    assert.equal((await poll("ana", code)).status, "ended")
  })
})

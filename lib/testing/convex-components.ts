import { readdirSync } from "node:fs"
import { dirname, join } from "node:path"

import type { convexTest } from "convex-test"

/*
 * Components convex.config.ts mounts, for convex-test (Bun has no
 * import.meta.glob, so their modules are listed from their packages'
 * source).
 */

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

// The rate limiter, and the batch worker it uses.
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

/** Registers the rate limiter component on a convex-test instance. */
export function withRateLimiter<T extends ReturnType<typeof convexTest>>(
  t: T
): T {
  t.registerComponent("rateLimiter", ...limiter)
  t.registerComponent("rateLimiter/batchWorker", ...worker)
  return t
}

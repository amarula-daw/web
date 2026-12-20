import { ConvexError, v } from "convex/values"

/**
 * These functions are public so the website's server can call them, but
 * only it knows CONVEX_SERVER_SECRET (set in both the Convex deployment and
 * the website's environment).
 */
export const secretArg = { secret: v.string() }

export function checkSecret(secret: string) {
  const expected = process.env.CONVEX_SERVER_SECRET
  if (!expected || !sameText(secret, expected))
    throw new ConvexError("Unauthorized")
}

/** Compares all of both, so how long it takes doesn't give the secret away. */
function sameText(given: string, expected: string) {
  let difference = given.length ^ expected.length
  for (let i = 0; i < expected.length; i++)
    difference |= (given.charCodeAt(i) || 0) ^ expected.charCodeAt(i)
  return difference === 0
}

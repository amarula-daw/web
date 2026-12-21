import assert from "node:assert/strict"
import { describe, it as test } from "node:test"

import { clerkFrontendApi, contentSecurityPolicy } from "@/lib/csp"

const key = (host: string) => `pk_live_${btoa(`${host}$`)}`

const directive = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((item) => item.startsWith(`${name} `))
    ?.split(" ")
    .slice(1) ?? []

describe("content security policy", () => {
  test("allows the Clerk instance the publishable key names", () => {
    assert.equal(
      clerkFrontendApi(key("clerk.amarula.app")),
      "https://clerk.amarula.app"
    )
    assert.equal(
      clerkFrontendApi(`pk_test_${btoa("fine-owl-1.clerk.accounts.dev$")}`),
      "https://fine-owl-1.clerk.accounts.dev"
    )
    const policy = contentSecurityPolicy({
      clerkPublishableKey: key("clerk.amarula.app"),
    })
    assert.ok(
      directive(policy, "script-src").includes("https://clerk.amarula.app")
    )
    assert.ok(
      directive(policy, "connect-src").includes("https://clerk.amarula.app")
    )
  })

  test("refuses keys that aren't one", () => {
    assert.equal(clerkFrontendApi(undefined), null)
    assert.equal(clerkFrontendApi("sk_live_abc"), null)
    assert.equal(
      clerkFrontendApi(`pk_live_${btoa("evil.com; script-src *$")}`),
      null
    )
  })

  test("evaluating code is allowed only in development", () => {
    const production = contentSecurityPolicy({ clerkPublishableKey: undefined })
    assert.ok(!directive(production, "script-src").includes("'unsafe-eval'"))
    const development = contentSecurityPolicy({
      clerkPublishableKey: undefined,
      development: true,
    })
    assert.ok(directive(development, "script-src").includes("'unsafe-eval'"))
  })

  test("the checkout form can redirect to Stripe Checkout", () => {
    const policy = contentSecurityPolicy({ clerkPublishableKey: undefined })
    assert.deepEqual(directive(policy, "form-action"), [
      "'self'",
      "https://checkout.stripe.com",
    ])
  })

  test("no plugins, other sites framing it, or other base URLs", () => {
    const policy = contentSecurityPolicy({ clerkPublishableKey: undefined })
    assert.deepEqual(directive(policy, "object-src"), ["'none'"])
    assert.deepEqual(directive(policy, "frame-ancestors"), ["'self'"])
    assert.deepEqual(directive(policy, "base-uri"), ["'self'"])
  })
})

import assert from "node:assert/strict"
import { describe, it as test } from "node:test"

import { refusedFeature } from "./proxy"

describe("what Awma's requests may ask for", () => {
  test("custom tools and tool search pass", () => {
    assert.equal(refusedFeature({ model: "claude-sonnet-5-5" }), null)
    assert.equal(
      refusedFeature({
        tools: [
          { name: "add_track", input_schema: { type: "object" } },
          { type: "custom", name: "skills", input_schema: {} },
          {
            type: "tool_search_tool_regex_20251119",
            name: "tool_search_tool_regex",
          },
        ],
      }),
      null
    )
  })

  test("server tools billed per use are refused", () => {
    assert.equal(
      refusedFeature({
        tools: [{ type: "web_search_20250305", name: "web_search" }],
      }),
      "web_search_20250305"
    )
    assert.equal(
      refusedFeature({
        tools: [{ type: "code_execution_20250825", name: "code_execution" }],
      }),
      "code_execution_20250825"
    )
  })

  test("MCP connectors, containers, price changes and malformed tools are refused", () => {
    assert.equal(
      refusedFeature({ mcp_servers: [{ url: "https://example.com" }] }),
      "mcp_servers"
    )
    assert.equal(refusedFeature({ container: "container_1" }), "container")
    assert.equal(refusedFeature({ speed: "fast" }), "speed")
    assert.equal(refusedFeature({ inference_geo: "us" }), "inference_geo")
    assert.equal(refusedFeature({ tools: "web_search" }), "tools")
    assert.equal(refusedFeature({ tools: [null] }), "tools")
  })
})

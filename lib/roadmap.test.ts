import assert from "node:assert/strict"
import { describe, it as test } from "node:test"

import { getRoadmap, parseRoadmap, statusLabels } from "./roadmap"

describe("parseRoadmap", () => {
  test("reads features and names their phases", () => {
    const roadmap = parseRoadmap({
      phases: [{ number: 1, name: "Private alpha" }],
      features: [
        {
          id: "capture-midi",
          title: "Keep the idea you just played",
          summary: "Turn the last notes you played into a clip.",
          status: "done",
          phase: 1,
          area: "Recording",
        },
        {
          id: "ableton-link",
          title: "Ableton Link",
          summary: "",
          status: "planned",
          phase: 3,
          area: "MIDI",
          experimental: true,
        },
      ],
    })
    assert.deepEqual(
      roadmap.features.map((f) => [f.id, f.phaseName]),
      [
        ["capture-midi", "Private alpha"],
        ["ableton-link", "Phase 3"],
      ]
    )
    assert.deepEqual(roadmap.areas, ["MIDI", "Recording"])
    assert.deepEqual(
      roadmap.features.map((f) => f.experimental),
      [false, true]
    )
  })

  test("tolerates unknown statuses, missing areas and junk", () => {
    const roadmap = parseRoadmap({
      phases: "nope",
      features: [
        { id: "future", title: "Future", status: "shipped-to-mars" },
        { id: "no-area", title: "No area", status: "idea" },
        { id: "Bad Id", title: "Bad", status: "idea" },
        { id: "untitled", status: "idea" },
        { id: "no-area", title: "Duplicate", status: "idea" },
        null,
        "feature",
      ],
    })
    assert.deepEqual(roadmap.features, [
      {
        id: "no-area",
        title: "No area",
        summary: "",
        status: "idea",
        phase: null,
        phaseName: null,
        area: "Other",
        experimental: false,
      },
    ])
    assert.deepEqual(parseRoadmap(null).features, [])
  })

  test("labels statuses without claiming a release", () => {
    assert.equal(statusLabels.done, "Built")
    assert.equal(statusLabels.review, "Testing")
    assert.equal(statusLabels.idea, "Exploring")
  })

  test("the committed roadmap file parses", () => {
    assert.ok(getRoadmap().features.length > 0)
  })
})

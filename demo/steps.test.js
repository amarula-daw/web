import { expect, test } from "bun:test"
import { editSteps } from "./steps"

const note = (pitch, startBeats, lengthBeats = 0.5) => ({
  pitch,
  velocity: 80,
  startBeats,
  lengthBeats,
  startSeconds: startBeats / 2,
  lengthSeconds: lengthBeats / 2,
})

test("step painting adds and clears hits without touching other rows or null steps", () => {
  const notes = [note(36, 0), note(36, 0.25), note(38, 0)]
  const result = editSteps(
    notes,
    {
      rows: [{ pitch: 36, steps: [0, null, 110] }],
      stepBeats: 0.25,
    },
    120
  )
  expect(result).toEqual([
    notes[2],
    notes[1],
    { ...note(36, 0.5, 0.25), velocity: 110 },
  ])
  expect(notes).toHaveLength(3)
})

test("velocity edits preserve duration, respect the page offset, and use the current tempo", () => {
  const result = editSteps(
    [note(36, 4, 0.75), note(36, 0)],
    {
      rows: [{ pitch: 36, steps: [60] }],
      stepBeats: 0.25,
      startStep: 16,
    },
    60
  )
  expect(result[0]).toEqual(note(36, 0))
  expect(result[1]).toEqual({
    pitch: 36,
    velocity: 60,
    startBeats: 4,
    lengthBeats: 0.75,
    startSeconds: 4,
    lengthSeconds: 0.75,
  })
})

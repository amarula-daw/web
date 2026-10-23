import { describe, expect, test } from "bun:test"
import { loopWindows, notesInWindow } from "./playback"

const track = {
  id: "track-0",
  enabled: true,
  solo: false,
  clips: [
    {
      kind: "midi",
      muted: false,
      startBeat: 0,
      lengthBeats: 4,
      notes: [0, 1, 2, 4].map((beat) => ({
        pitch: 60,
        velocity: 100,
        startBeats: beat,
        lengthBeats: 0.5,
      })),
    },
  ],
}
const mixer = {
  master: { volumeDb: -2, pan: 0.2 },
  tracks: [{ trackId: "track-0", volumeDb: -4, pan: -0.3 }],
}

describe("preview sample scheduling", () => {
  test("schedules each boundary once and excludes notes beyond the clip", () => {
    const first = notesInWindow([track], mixer, 120, 0, 0.5)
    const second = notesInWindow([track], mixer, 120, 0.5, 2.1)
    expect(first).toHaveLength(1)
    expect(second).toHaveLength(2)
    expect(first[0]).toMatchObject({ volume: -6, duration: 0.25, delay: 0 })
    expect(first[0].pan).toBeCloseTo(-0.1)
  })
  test("uses edited notes, tempo, mute, and solo state", () => {
    expect(notesInWindow([track], mixer, 60, 0.5, 1.1)[0].delay).toBe(0.5)
    expect(
      notesInWindow([{ ...track, enabled: false }], mixer, 120, 0, 2)
    ).toEqual([])
    expect(
      notesInWindow(
        [track, { ...track, id: "solo", solo: true }],
        mixer,
        120,
        0,
        0.5
      )
    ).toHaveLength(1)
    expect(
      notesInWindow(
        [{ ...track, clips: [{ ...track.clips[0], muted: true }] }],
        mixer,
        120,
        0,
        2
      )
    ).toEqual([])
  })
  test("splits the scheduling window at loop boundaries with correct delays", () => {
    const windows = loopWindows(15.95, 16.1, 0, 16)
    expect(windows).toHaveLength(2)
    expect(windows[0].to).toBe(16)
    expect(windows[1].from).toBe(0)
    expect(windows[1].delay).toBeCloseTo(0.05)
    expect(windows[1].to).toBeCloseTo(0.1)
    expect(loopWindows(0, 0.12, 0, 0)).toEqual([
      { from: 0, to: 0.12, delay: 0 },
    ])
  })
})

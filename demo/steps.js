// Website-only edits for the real step sequencer. No native/audio bridge.
export function editSteps(notes, { rows, stepBeats, startStep = 0 }, bpm) {
  let result = [...notes]
  for (const row of rows) {
    row.steps.forEach((velocity, index) => {
      if (velocity == null) return
      const startBeats = (startStep + index) * stepBeats
      const inStep = (note) =>
        note.pitch === row.pitch &&
        note.startBeats >= startBeats - 1e-8 &&
        note.startBeats < startBeats + stepBeats - 1e-8
      const previous = result.find(inStep)
      result = result.filter((note) => !inStep(note))
      if (velocity === 0) return
      const lengthBeats = previous?.lengthBeats ?? stepBeats
      result.push({
        pitch: row.pitch,
        velocity,
        startBeats,
        lengthBeats,
        startSeconds: (startBeats * 60) / bpm,
        lengthSeconds: (lengthBeats * 60) / bpm,
      })
    })
  }
  return result.sort((a, b) => a.startBeats - b.startBeats || a.pitch - b.pitch)
}

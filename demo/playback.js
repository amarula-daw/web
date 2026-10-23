// Half-open scheduling windows prevent duplicate hits at tick/loop boundaries.
export function notesInWindow(tracks, mixer, bpm, from, to) {
  const secondsPerBeat = 60 / bpm
  const solo = tracks.some((track) => track.solo)
  return tracks.flatMap((track, index) => {
    if (!track.enabled || (solo && !track.solo)) return []
    const channel = mixer.tracks.find((item) => item.trackId === track.id)
    return track.clips.flatMap((clip) => {
      if (clip.muted || clip.kind !== "midi") return []
      const clipStart = clip.startBeat * secondsPerBeat
      const clipEnd = clipStart + clip.lengthBeats * secondsPerBeat
      return clip.notes.flatMap((note) => {
        const at = clipStart + note.startBeats * secondsPerBeat
        if (at < from || at >= to || at >= clipEnd) return []
        return [
          {
            track: index,
            pitch: note.pitch,
            velocity: note.velocity,
            duration: note.lengthBeats * secondsPerBeat,
            delay: at - from,
            volume: (channel?.volumeDb ?? -6) + mixer.master.volumeDb,
            pan: (channel?.pan ?? 0) + mixer.master.pan,
          },
        ]
      })
    })
  })
}

export function loopWindows(from, to, start, end) {
  const length = end - start
  if (!(length > 0)) return [{ from, to, delay: 0 }]
  const windows = []
  let cursor = from
  while (cursor < to) {
    const position = start + ((((cursor - start) % length) + length) % length)
    const span = Math.min(to - cursor, end - position)
    windows.push({ from: position, to: position + span, delay: cursor - from })
    cursor += span
  }
  return windows
}

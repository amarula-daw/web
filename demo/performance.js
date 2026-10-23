import { applyTransportState, useTransportStore } from "@/stores/transport"
import { applyPlaylistState, usePlaylistStore } from "@/stores/playlist"
import { applyMixerState, useMixerStore } from "@/stores/mixer"
import { applyMeterLevels } from "@/lib/meters"
import { loopWindows, notesInWindow } from "./playback"

const send = (message) => parent.postMessage(message, location.origin)
export const stopSound = () => send({ type: "amarula-preview-stop" })
export const playSound = (notes) =>
  send({ type: "amarula-preview-notes", notes })

export function mountPerformance() {
  let mode = "paused"
  let visible = false
  let timer
  let anchor = 0
  let position = 0
  let scheduled = 0
  let phase = -1
  let elapsed = 0
  let lastTick = performance.now()
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const transport = (playing) =>
    applyTransportState({
      ...useTransportStore.getState().state,
      playing,
      positionSeconds: useTransportStore.getState().positionSeconds,
    })
  const stop = () => {
    clearInterval(timer)
    timer = undefined
    stopSound()
  }
  const unsubscribe = useTransportStore.subscribe((next, previous) => {
    if (next.state === previous.state) return
    stopSound()
    anchor = performance.now()
    position = next.state.positionSeconds
    scheduled = position
    if (!next.state.playing) {
      clearInterval(timer)
      timer = undefined
    } else if (!timer && visible && !document.hidden && mode !== "paused") {
      timer = setInterval(tick, 25)
    }
  })

  const tick = () => {
    const now = performance.now()
    const state = useTransportStore.getState().state
    if (!visible || document.hidden || !state.playing) {
      lastTick = now
      return
    }
    const current = position + (now - anchor) / 1000
    const length = state.loopEndSeconds - state.loopStartSeconds
    const looped = state.looping && length > 0
    const display = looped
      ? state.loopStartSeconds +
        ((((current - state.loopStartSeconds) % length) + length) % length)
      : current
    useTransportStore.setState({ positionSeconds: display })
    // Drop elapsed windows after a stalled/hidden frame rather than bursting notes.
    scheduled = Math.max(scheduled, current)
    const until = current + 0.12
    const windows = loopWindows(
      scheduled,
      until,
      looped ? state.loopStartSeconds : 0,
      looped ? state.loopEndSeconds : 0
    )
    const notes = windows.flatMap((window) =>
      notesInWindow(
        usePlaylistStore.getState().state.tracks,
        useMixerStore.getState().state,
        state.bpm,
        window.from,
        window.to
      ).map((note) => ({
        ...note,
        delay: note.delay + window.delay + scheduled - current,
      }))
    )
    if (notes.length) {
      playSound(notes)
      const levels = Object.fromEntries(
        notes.map((note) => [
          `track-${note.track}`,
          [note.volume - 10, note.volume - 11],
        ])
      )
      applyMeterLevels({
        master: [-12, -13],
        tracks: levels,
        loudness: { shortTerm: null, integrated: null },
      })
    }
    scheduled = until
    if (mode === "performance" && !reduced.matches) {
      elapsed += Math.min(0.1, (now - lastTick) / 1000)
      const nextPhase = Math.floor(elapsed / 4) % 4
      if (nextPhase !== phase) {
        phase = nextPhase
        document.documentElement.dataset.performanceStep = String(phase)
        // The two scripted collaborators select clips and balance the real stores.
        const track = phase % 2 ? 3 : 2
        usePlaylistStore.setState({
          selectedTrackId: `track-${track}`,
          selectedTrackIds: [`track-${track}`],
          selectedClipId: `clip-${track}-0`,
          selectedClipIds: [`clip-${track}-0`],
        })
        const playlist = usePlaylistStore.getState().state
        applyPlaylistState({
          ...playlist,
          tracks: playlist.tracks.map((item) =>
            item.id !== "track-2"
              ? item
              : {
                  ...item,
                  revision: item.revision + 1,
                  clips: item.clips.map((clip) => ({
                    ...clip,
                    notes: clip.notes.map((note, index) =>
                      index === 7
                        ? { ...note, pitch: phase % 2 ? 41 : 38 }
                        : note
                    ),
                  })),
                }
          ),
        })
        const mix = useMixerStore.getState().state
        applyMixerState({
          ...mix,
          tracks: mix.tracks.map((item) =>
            item.trackId === "track-3"
              ? { ...item, volumeDb: phase % 2 ? -7.5 : -9.4 }
              : item
          ),
        })
      }
    }
    lastTick = now
  }

  function update() {
    stop()
    document.documentElement.dataset.performance = String(
      mode === "performance" && visible && !document.hidden && !reduced.matches
    )
    if (!visible || document.hidden || mode === "paused") {
      transport(false)
      return
    }
    if (mode === "performance") transport(!reduced.matches)
    anchor = performance.now()
    position = useTransportStore.getState().positionSeconds
    scheduled = position
    lastTick = anchor
    if (!timer && useTransportStore.getState().state.playing)
      timer = setInterval(tick, 25)
    tick()
  }
  const receive = (event) => {
    if (
      event.origin !== location.origin ||
      event.source !== parent ||
      event.data?.type !== "amarula-preview-mode"
    )
      return
    if (!["performance", "interactive", "paused"].includes(event.data.mode))
      return
    const changed = mode !== event.data.mode
    if (changed && mode === "performance") transport(false)
    mode = event.data.mode
    visible = event.data.visible === true
    update()
  }
  const visibility = () => update()
  window.addEventListener("message", receive)
  document.addEventListener("visibilitychange", visibility)
  reduced.addEventListener("change", update)
  return () => {
    stop()
    unsubscribe()
    window.removeEventListener("message", receive)
    document.removeEventListener("visibilitychange", visibility)
    reduced.removeEventListener("change", update)
  }
}

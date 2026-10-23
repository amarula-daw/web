import {
  PlaylistState,
  MixerState,
  TransportState,
  ProjectState,
} from "@workspace/protocol"
import { configureDemo } from "./bridge"
import { editSteps } from "./steps"
import { applyTransportState, useTransportStore } from "@/stores/transport"
import { applyPlaylistState, usePlaylistStore } from "@/stores/playlist"
import { applyMixerState, useMixerStore } from "@/stores/mixer"
import { applyProjectState } from "@/stores/project"
import { usePianoRollStore } from "@/stores/piano-roll"
import { useBrowserStore } from "@/stores/browser"
import { useAgentStore } from "@/stores/agent"
import { useLayoutStore } from "@/stores/layout"
import { usePreferencesStore } from "@/stores/preferences"
import { playSound, stopSound } from "./performance"

usePreferencesStore.setState({
  state: {
    ...usePreferencesStore.getState().state,
    theme: document.documentElement.classList.contains("light")
      ? "light"
      : "dark",
  },
})
let previewMounted = false
function announceReady() {
  document.fonts.ready.then(() => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!previewMounted) return
        parent.postMessage(
          {
            type: "amarula-preview-ready",
            theme: document.documentElement.classList.contains("light")
              ? "light"
              : "dark",
          },
          location.origin
        )
      })
    )
  })
}
export function mountPreview() {
  previewMounted = true
  announceReady()
  return () => {
    previewMounted = false
  }
}
window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== parent) return
  if (
    event.data?.type !== "amarula-preview-theme" ||
    !["light", "dark"].includes(event.data.theme)
  )
    return
  document.documentElement.classList.toggle(
    "light",
    event.data.theme === "light"
  )
  document.documentElement.classList.toggle("dark", event.data.theme === "dark")
  document.documentElement.style.colorScheme = event.data.theme
  usePreferencesStore.setState({
    state: { ...usePreferencesStore.getState().state, theme: event.data.theme },
  })
  if (previewMounted) announceReady()
})
document.addEventListener("visibilitychange", () => {
  if (document.hidden)
    applyTransportState({
      ...useTransportStore.getState().state,
      playing: false,
    })
})

const names = ["Drums", "Percussion", "Bass", "Soft keys", "Texture"]
const colors = ["#8faaa0", "#b4a58a", "#889cac", "#a194ac", "#b4a58a"]
const notes = [60, 63, 67, 70, 67, 63, 58, 62].map((pitch, index) => ({
  pitch,
  velocity: 75 + ((index * 11) % 40),
  startSeconds: index * 0.5,
  lengthSeconds: 0.42,
  startBeats: index,
  lengthBeats: 0.84,
}))
const drumNotes = [
  [36, [0, 6, 8, 16, 22, 24]],
  [38, [4, 12, 20, 28]],
  [39, [12, 28]],
  [42, Array.from({ length: 16 }, (_, index) => index * 2)],
  [46, [7, 15, 23, 31]],
  [49, [0, 16]],
].flatMap(([pitch, steps]) =>
  steps.map((step) => ({
    pitch,
    velocity: pitch === 42 ? 72 + (step % 4) * 8 : 100,
    startBeats: step / 4,
    lengthBeats: 0.2,
    startSeconds: step / 8,
    lengthSeconds: 0.1,
  }))
)
const tracks = names.map((name, index) => ({
  id: `track-${index}`,
  name,
  kind: "instrument",
  color: colors[index],
  enabled: true,
  frozen: false,
  solo: false,
  inputId: null,
  armed: false,
  automation: [],
  groupId: null,
  mpe: { enabled: false, pitchBendRange: 48 },
  revision: 1,
  clips: Array.from({ length: index === 2 ? 2 : 4 }, (_, clipIndex) => ({
    id: `clip-${index}-${clipIndex}`,
    name,
    kind: "midi",
    color: null,
    muted: false,
    startSeconds: clipIndex * (index === 2 ? 8 : 4),
    lengthSeconds: index === 2 ? 8 : 4,
    offsetSeconds: 0,
    startBeat: clipIndex * (index === 2 ? 16 : 8),
    lengthBeats: index === 2 ? 16 : 8,
    sourcePath: null,
    sourceSeconds: null,
    audioSettings: null,
    warp: null,
    notes:
      index === 0
        ? drumNotes
        : notes.map((note) => ({
            ...note,
            pitch:
              index === 2
                ? note.pitch - 24
                : index < 2
                  ? 36 + (note.pitch % 5)
                  : note.pitch,
          })),
    controllers: [],
    linkGroupId: null,
  })),
}))
applyPlaylistState(PlaylistState.parse({ tracks, groups: [] }))
applyTransportState(
  TransportState.parse({
    playing: false,
    positionSeconds: 4,
    bpm: 120,
    timeSigNumerator: 4,
    timeSigDenominator: 4,
    tempoChanges: [{ beat: 0, timeSeconds: 0, bpm: 120, curve: 0 }],
    timeSignatureChanges: [
      { bar: 1, beat: 0, timeSeconds: 0, numerator: 4, denominator: 4 },
    ],
    markers: [],
    key: null,
    metronome: false,
    countInBars: 0,
    automationWrite: false,
    recording: false,
    looping: true,
    loopStartSeconds: 0,
    loopEndSeconds: 16,
  })
)
applyProjectState(
  ProjectState.parse({
    name: "Sunday session",
    path: null,
    dirty: false,
    canUndo: false,
    canRedo: false,
    undoLabel: null,
    redoLabel: null,
  })
)
applyMixerState(
  MixerState.parse({
    master: { volumeDb: 0, pan: 0, effects: [] },
    groups: [],
    tracks: tracks.map((track, index) => ({
      trackId: track.id,
      name: track.name,
      volumeDb: [-4.2, -8, -6, -9.4, -12][index],
      pan: 0,
      instrument: null,
      effects: [],
      sends: [],
    })),
  })
)
usePlaylistStore.setState({
  pixelsPerSecond: 48,
  selectedTrackId: "track-3",
  selectedTrackIds: ["track-3"],
  selectedClipId: "clip-3-0",
  selectedClipIds: ["clip-3-0"],
})
const stepsView = new URLSearchParams(location.search).get("view") === "steps"
usePianoRollStore.setState({
  clipId: stepsView ? "clip-0-0" : "clip-3-0",
  view: stepsView ? "steps" : "notes",
  stepDivision: 16,
  pixelsPerSecond: 140,
  ghostNotes: "none",
})
useLayoutStore.setState({
  view: "daw",
  viewTarget: "daw",
  browserTab: "files",
  dock: ["midi", "steps"].includes(
    new URLSearchParams(location.search).get("view")
  )
    ? "pianoRoll"
    : "mixer",
})
const entries = [
  "Late kick.wav",
  "Tape hats.wav",
  "Soft keys.wav",
  "Warm bass.wav",
  "Room tone.wav",
].map((name) => ({ name, path: `/demo/${name}`, kind: "audio" }))
useBrowserStore.setState({
  state: {
    roots: [{ name: "Sunday sounds", path: "/demo" }],
    favorites: [],
    previewPath: null,
  },
  expanded: ["/demo"],
  folders: { "/demo": { entries } },
  favoritesOnly: false,
  favoritePluginsOnly: false,
  query: "",
  results: null,
  selected: null,
  error: null,
})
useAgentStore.setState({
  state: { status: "ready", hasAccount: true },
  messages: [
    {
      id: "demo-user",
      role: "user",
      text: "Build a warm bass line that follows the keys. Leave some space for the drums.",
    },
    {
      id: "demo-reply",
      role: "assistant",
      text: "I’ll follow the chords and keep it simple, with a little movement at the end of each phrase.",
    },
    {
      id: "demo-result",
      role: "assistant",
      text: "The bass pattern is in your session, balanced at −6 dB. You can adjust the notes in the piano roll.",
    },
  ],
})

configureDemo((name, params) => {
  if (name === "symbols.render")
    return { symbols: Object.fromEntries(params.names.map((n) => [n, null])) }
  if (name === "browser.list") return { entries }
  if (name === "browser.search") {
    const words = params.query.toLowerCase().split(/\s+/).filter(Boolean)
    return {
      entries: entries.filter((entry) =>
        words.every((word) => entry.name.toLowerCase().includes(word))
      ),
      truncated: false,
    }
  }
  if (name === "browser.getState") return useBrowserStore.getState().state
  if (name === "browser.preparePreview") return { ready: true }
  if (name === "browser.getWaveform") {
    // A local example waveform, with no host filesystem access.
    return {
      durationSeconds: 2,
      peaks: Array.from(
        { length: params.points },
        (_, index) =>
          Math.abs(Math.sin(index * 0.47) * Math.cos(index * 0.13)) *
          Math.exp((-index / params.points) * 2)
      ),
    }
  }
  if (
    ["browser.setFavorite", "browser.preview", "browser.stopPreview"].includes(
      name
    )
  ) {
    const previous = useBrowserStore.getState().state
    const entry = entries.find((item) => item.path === params.path) ?? {
      name: "Sunday sounds",
      path: "/demo",
      kind: "folder",
    }
    const state =
      name === "browser.setFavorite"
        ? {
            ...previous,
            favorites: params.favorite
              ? [
                  ...previous.favorites.filter(
                    (item) => item.path !== params.path
                  ),
                  entry,
                ]
              : previous.favorites.filter((item) => item.path !== params.path),
          }
        : {
            ...previous,
            previewPath: name === "browser.preview" ? params.path : null,
          }
    useBrowserStore.setState({ state })
    if (name === "browser.stopPreview") stopSound()
    if (name === "browser.preview") {
      const index = entries.findIndex((item) => item.path === params.path)
      playSound([
        {
          track: index === 0 ? 0 : index === 1 ? 1 : index === 3 ? 2 : 3,
          pitch: index === 0 ? 36 : index === 1 ? 42 : index === 3 ? 36 : 60,
          velocity: 90,
          duration: 0.6,
          delay: 0,
          volume: -6,
          pan: 0,
        },
      ])
    }
    return state
  }

  if (name === "preferences.set") {
    const state = { ...usePreferencesStore.getState().state, ...params }
    usePreferencesStore.setState({ state })
    return state
  }
  if (
    name === "window.setTitle" ||
    name === "window.setVibrancy" ||
    name === "track.noteOff"
  )
    return {}
  if (name === "midi.stopAll") {
    stopSound()
    return {}
  }
  if (name === "track.noteOn") {
    const index = usePlaylistStore
      .getState()
      .state.tracks.findIndex((track) => track.id === params.trackId)
    playSound([
      {
        track: Math.max(0, index),
        pitch: params.pitch,
        velocity: params.velocity ?? 100,
        duration: 0.35,
        delay: 0,
        volume: -6,
        pan: 0,
      },
    ])
    return {}
  }
  if (name === "clip.setSteps") {
    const state = usePlaylistStore.getState().state
    const bpm = useTransportStore.getState().state.bpm
    const next = {
      ...state,
      tracks: state.tracks.map((track) => ({
        ...track,
        revision: track.revision + 1,
        clips: track.clips.map((clip) =>
          clip.id === params.clipId
            ? { ...clip, notes: editSteps(clip.notes, params, bpm) }
            : clip
        ),
      })),
    }
    applyPlaylistState(next)
    return next
  }
  if (name === "clip.setNotes") {
    const state = usePlaylistStore.getState().state
    const bpm = useTransportStore.getState().state.bpm
    const next = {
      ...state,
      tracks: state.tracks.map((track) => ({
        ...track,
        revision: track.revision + 1,
        clips: track.clips.map((clip) =>
          clip.id === params.clipId
            ? {
                ...clip,
                notes: params.notes.map((note) => ({
                  ...note,
                  startBeats: (note.startSeconds * bpm) / 60,
                  lengthBeats: (note.lengthSeconds * bpm) / 60,
                })),
              }
            : clip
        ),
      })),
    }
    applyPlaylistState(next)
    return next
  }
  if (name.startsWith("transport.")) {
    const state = {
      ...useTransportStore.getState().state,
      positionSeconds: useTransportStore.getState().positionSeconds,
    }
    if (name === "transport.play") state.playing = true
    else if (name === "transport.stop" || name === "transport.silence")
      state.playing = false
    else if (name === "transport.setTempo") {
      state.bpm = params.bpm
      state.tempoChanges = [
        { beat: 0, timeSeconds: 0, bpm: params.bpm, curve: 0 },
      ]
    } else if (name === "transport.setPosition")
      state.positionSeconds = params.seconds
    else if (name === "transport.setMetronome") state.metronome = params.enabled
    else if (name === "transport.setLooping") state.looping = params.enabled
    else if (name === "transport.getState") return state
    else throw new Error("Recording is available in the desktop app.")
    applyTransportState(state)
    return state
  }
  if (name === "mixer.setVolume" || name === "mixer.setPan") {
    const previous = useMixerStore.getState().state
    const key = name === "mixer.setVolume" ? "volumeDb" : "pan"
    const value = params[key]
    const state = {
      ...previous,
      master: !params.trackId
        ? { ...previous.master, [key]: value }
        : previous.master,
      tracks: previous.tracks.map((track) =>
        track.trackId === params.trackId ? { ...track, [key]: value } : track
      ),
    }
    applyMixerState(state)
    return state
  }
  if (["track.setEnabled", "track.setSolo", "track.setArmed"].includes(name)) {
    const key = {
      "track.setEnabled": "enabled",
      "track.setSolo": "solo",
      "track.setArmed": "armed",
    }[name]
    const state = usePlaylistStore.getState().state
    const next = {
      ...state,
      tracks: state.tracks.map((track) =>
        track.id === params.trackId
          ? { ...track, [key]: params[key], revision: track.revision + 1 }
          : track
      ),
    }
    applyPlaylistState(next)
    return next
  }
  throw new Error(
    "Available in the desktop app. This preview uses a local example session."
  )
})

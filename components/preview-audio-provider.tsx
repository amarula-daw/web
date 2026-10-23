"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { Volume2, VolumeX } from "lucide-react"
import { PreviewAudio, type PreviewNote } from "@/lib/preview-audio"

const AudioPreviewContext = createContext<{
  muted: boolean
  loading: boolean
  error: string | null
  toggle: () => void
  play: (notes: PreviewNote[], owner: object) => void
  stop: (owner: object) => void
} | null>(null)

export function PreviewAudioProvider({ children }: { children: ReactNode }) {
  const engine = useRef<PreviewAudio | null>(null)
  const pending = useRef(false)
  const [muted, setMuted] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const play = useCallback(
    (notes: PreviewNote[], owner: object) => engine.current?.play(notes, owner),
    []
  )
  const stop = useCallback((owner: object) => engine.current?.stop(owner), [])
  useEffect(() => {
    const hide = () => {
      if (document.hidden) engine.current?.stop()
    }
    document.addEventListener("visibilitychange", hide)
    return () => {
      document.removeEventListener("visibilitychange", hide)
      engine.current?.dispose()
      engine.current = null
    }
  }, [])

  const toggle = useCallback(async () => {
    if (pending.current) return
    if (!muted) {
      engine.current?.mute()
      setMuted(true)
      return
    }
    pending.current = true
    setLoading(true)
    setError(null)
    try {
      engine.current ??= new PreviewAudio()
      await engine.current.enable()
      setMuted(false)
    } catch {
      setError("Preview audio could not load. Try unmuting again.")
    } finally {
      pending.current = false
      setLoading(false)
    }
  }, [muted])
  const value = useMemo(
    () => ({ muted, loading, error, toggle, play, stop }),
    [muted, loading, error, toggle, play, stop]
  )
  return <AudioPreviewContext value={value}>{children}</AudioPreviewContext>
}

export function usePreviewAudio() {
  const value = useContext(AudioPreviewContext)
  if (!value) throw new Error("Preview audio requires PreviewAudioProvider")
  return value
}

export function PreviewMuteButton() {
  const { muted, loading, error, toggle } = usePreviewAudio()
  const label = muted ? "Unmute demo audio" : "Mute demo audio"
  const Icon = muted ? VolumeX : Volume2
  return (
    <>
      <button
        type="button"
        className="preview-mute theme-toggle"
        onClick={toggle}
        aria-label={label}
        aria-pressed={!muted}
        aria-busy={loading}
        disabled={loading}
        title={loading ? "Loading demo audio…" : label}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
      <span className="sr-only" role="status">
        {loading ? "Loading demo audio" : error}
      </span>
    </>
  )
}

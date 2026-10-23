"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useTheme } from "next-themes"
import { LoaderCircle } from "lucide-react"
import { usePreviewAudio } from "@/components/preview-audio-provider"
import styles from "./marketing.module.css"

type DemoView = "arrange" | "awma" | "mix" | "midi" | "steps"
type Theme = "light" | "dark"

const subscribeHydration = () => () => {}
const clientHydrationSnapshot = () => true
const serverHydrationSnapshot = () => false

const titles = {
  arrange: "Arrangement",
  awma: "Awma",
  mix: "Mixer",
  midi: "Piano roll",
  steps: "Step sequencer",
}

export function ProductDemo({
  view = "arrange",
  detail = false,
  interactive = true,
  fixed = false,
  performing = false,
}: {
  view?: DemoView
  detail?: boolean
  interactive?: boolean
  fixed?: boolean
  performing?: boolean
}) {
  const { resolvedTheme } = useTheme()
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    clientHydrationSnapshot,
    serverHydrationSnapshot
  )
  if (!hydrated || (resolvedTheme !== "light" && resolvedTheme !== "dark")) {
    return (
      <div className={styles.productDemo} data-detail={detail} aria-busy="true">
        <DemoLoading title={titles[view]} />
      </div>
    )
  }
  return (
    <DemoFrame
      key={`${view}-${detail}-${fixed}`}
      theme={resolvedTheme}
      view={view}
      detail={detail}
      interactive={interactive}
      fixed={fixed}
      performing={performing}
    />
  )
}

function DemoLoading({
  title,
  failed = false,
  retry,
}: {
  title: string
  failed?: boolean
  retry?: () => void
}) {
  return (
    <div className={styles.demoLoading} role="status">
      <div className={styles.demoSkeleton} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p>
        {!failed && (
          <LoaderCircle
            className={styles.demoSpinner}
            size={14}
            aria-hidden="true"
          />
        )}
        {failed
          ? `${title} preview couldn’t load.`
          : `Loading ${title.toLowerCase()} preview…`}
      </p>
      {failed && (
        <button type="button" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  )
}

function DemoFrame({
  theme,
  view,
  detail,
  interactive,
  fixed,
  performing,
}: {
  theme: Theme
  view: DemoView
  detail: boolean
  interactive: boolean
  fixed: boolean
  performing: boolean
}) {
  // Freeze the boot URL across theme changes so editing a preview keeps its state.
  const [boot, setBoot] = useState({ theme, attempt: 0 })
  const [readyTheme, setReadyTheme] = useState<Theme | null>(null)
  const [failed, setFailed] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const { play, stop } = usePreviewAudio()
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const ready = readyTheme === theme && !failed
  const enabled = ready && interactive

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting)
    )
    if (container.current) observer.observe(container.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const target = frame.current?.contentWindow
    const owner = frame.current
    if (!target || !owner) return
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== target) return
      if (event.data?.type === "amarula-preview-stop") stop(owner)
      if (
        ready &&
        visible &&
        !document.hidden &&
        event.data?.type === "amarula-preview-notes" &&
        Array.isArray(event.data.notes)
      )
        play(event.data.notes, owner)
    }
    window.addEventListener("message", receive)
    target.postMessage(
      {
        type: "amarula-preview-mode",
        mode: performing
          ? "performance"
          : interactive
            ? "interactive"
            : "paused",
        visible: ready && visible,
      },
      location.origin
    )
    return () => {
      window.removeEventListener("message", receive)
      stop(owner)
    }
  }, [ready, visible, performing, interactive, play, stop])

  function syncTheme() {
    frame.current?.contentWindow?.postMessage(
      { type: "amarula-preview-theme", theme },
      window.location.origin
    )
  }

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== frame.current?.contentWindow ||
        event.data?.type !== "amarula-preview-ready" ||
        event.data.theme !== theme
      )
        return
      clearTimeout(timeout.current)
      setReadyTheme(theme)
      setFailed(false)
    }
    window.addEventListener("message", receive)
    frame.current?.contentWindow?.postMessage(
      { type: "amarula-preview-theme", theme },
      window.location.origin
    )
    return () => {
      clearTimeout(timeout.current)
      window.removeEventListener("message", receive)
    }
  }, [theme])

  return (
    <div
      ref={container}
      className={styles.productDemo}
      data-detail={detail}
      data-ready={ready}
      data-interactive={enabled}
      aria-busy={!ready && !failed}
    >
      <iframe
        key={boot.attempt}
        ref={frame}
        src={`/demo/index.html?view=${view}&theme=${boot.theme}${detail ? "&detail=1" : ""}${fixed ? "&fixed=1" : ""}`}
        title={`${titles[view]} — Amarula interface preview`}
        loading={fixed ? "eager" : "lazy"}
        inert={!enabled}
        tabIndex={enabled ? 0 : -1}
        aria-hidden={!ready}
        onLoad={() => {
          clearTimeout(timeout.current)
          timeout.current = setTimeout(() => setFailed(true), 10_000)
          syncTheme()
        }}
        onError={() => setFailed(true)}
        sandbox="allow-scripts allow-same-origin"
        allow="camera 'none'; microphone 'none'; geolocation 'none'"
      />
      {!ready && (
        <DemoLoading
          title={titles[view]}
          failed={failed}
          retry={() => {
            setFailed(false)
            setReadyTheme(null)
            setBoot({ theme, attempt: boot.attempt + 1 })
          }}
        />
      )}
    </div>
  )
}

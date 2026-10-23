import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { MotionConfig } from "motion/react"
import { ThemeProvider } from "@/components/theme-provider"
import { DawToolbar } from "@/components/toolbar"
import { PlaylistPanel } from "@/components/playlist-panel"
import { MixerPanel } from "@/components/mixer-panel"
import { PianoRollPanel } from "@/components/piano-roll-panel"
import { AwmaPanel } from "@/components/awma-panel"
import { BrowserPanel } from "@/components/browser-panel"
import { usePianoRollStore } from "@/stores/piano-roll"
import { useLayoutStore } from "@/stores/layout"
import { trackHints, useHintStore } from "@/lib/hints"
import { mountPreview } from "./session"
import { mountPerformance } from "./performance"
import "./styles.css"
import "./preview.css"

// The app starts its toolbar hint tracking in main.tsx; this preview has its
// own entry point, so initialize the same behavior here.
trackHints()
document.addEventListener("focusin", (event) => {
  const target = event.target instanceof Element ? event.target : null
  const control = target?.closest("[data-hint], [aria-label]")
  const text =
    control?.getAttribute("data-hint") ?? control?.getAttribute("aria-label")
  useHintStore.setState({
    hint: text
      ? { text, action: control.getAttribute("data-hint-action") }
      : null,
  })
})

function Demo() {
  useEffect(mountPreview, [])
  useEffect(mountPerformance, [])
  const fixed = new URLSearchParams(location.search).has("fixed")
  const mode = new URLSearchParams(location.search).get("view") || "arrange"
  const [view, setView] = useState(mode)
  const dock = useLayoutStore((state) => state.dock)
  const editorView =
    view === "mix" || view === "midi" || view === "steps"
      ? dock === "pianoRoll"
        ? view === "steps"
          ? "steps"
          : "midi"
        : "mix"
      : view
  function selectView(next) {
    if (["mix", "midi", "steps"].includes(next))
      useLayoutStore.setState({ dock: next === "mix" ? "mixer" : "pianoRoll" })
    if (next === "midi" || next === "steps")
      usePianoRollStore.setState({
        view: next === "steps" ? "steps" : "notes",
        clipId: next === "steps" ? "clip-0-0" : "clip-3-0",
      })
    setView(next)
  }
  const detail = new URLSearchParams(location.search).has("detail")
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <div
          className={`demo-window demo-${view}${detail ? " demo-detail" : ""}`}
        >
          <div className="demo-toolbar">
            <DawToolbar />
          </div>
          <div className="demo-workspace">
            <div className="demo-collaborators" aria-hidden="true">
              {["Mika", "Jules"].map((name, index) => (
                <div key={name} className={`demo-cursor demo-cursor-${index}`}>
                  <svg
                    width="18"
                    height="22"
                    viewBox="0 0 18 22"
                    fill="currentColor"
                  >
                    <path
                      d="M1 1v17l4.8-4.3 3.1 6.6 3-1.5-3.2-6.4H15Z"
                      stroke="var(--background)"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span>{name}</span>
                </div>
              ))}
            </div>
            <aside className="demo-browser">
              <BrowserPanel />
            </aside>
            <div className="demo-editor">
              {editorView === "mix" ? (
                <MixerPanel className="recessed bg-background" />
              ) : editorView === "midi" || editorView === "steps" ? (
                <PianoRollPanel className="recessed bg-background" />
              ) : (
                <>
                  <PlaylistPanel className="recessed bg-background" />
                  <div className="demo-dock">
                    {dock === "pianoRoll" ? (
                      <PianoRollPanel className="recessed bg-background" />
                    ) : (
                      <MixerPanel className="recessed bg-background" />
                    )}
                  </div>
                </>
              )}
            </div>
            <aside className="demo-awma">
              <AwmaPanel />
            </aside>
          </div>
          <footer className="demo-status">
            <span>
              Local demo · Sample playback · No live AI or network collaborators
            </span>
            {!fixed && (
              <nav aria-label="Preview views">
                {["arrange", "mix", "midi", "steps", "awma"].map((item) => (
                  <button
                    key={item}
                    aria-pressed={editorView === item}
                    onClick={() => selectView(item)}
                  >
                    {item === "midi"
                      ? "MIDI"
                      : item.charAt(0).toUpperCase() + item.slice(1)}
                  </button>
                ))}
              </nav>
            )}
          </footer>
        </div>
      </MotionConfig>
    </ThemeProvider>
  )
}

createRoot(document.getElementById("root")).render(<Demo />)

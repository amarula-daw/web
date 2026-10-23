"use client"

import { useEffect, useRef, useState } from "react"
import { ProductDemo } from "./product-demo"
import styles from "./marketing.module.css"
import { Pause, Play } from "lucide-react"

export function HeroDemo() {
  const surface = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")
    let frame = 0
    const update = () => {
      const animated =
        CSS.supports("animation-timeline", "view()") && !reducedMotion.matches
      if (!animated) {
        // Static fallbacks already use the maximum inset size.
        setExpanded(true)
        return
      }
      const animation = surface.current
        ?.getAnimations()
        .find((item) => "animationName" in item)
      setExpanded(animation?.effect?.getComputedTiming().progress === 1)
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    schedule()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    reducedMotion.addEventListener("change", schedule)
    const observer = new ResizeObserver(schedule)
    if (surface.current) observer.observe(surface.current)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      reducedMotion.removeEventListener("change", schedule)
      observer.disconnect()
    }
  }, [])

  return (
    <div id="product-demo" className={styles.heroDemoScene}>
      <div className={styles.heroDemoSticky}>
        <div
          ref={surface}
          className={styles.heroDemoSurface}
          data-expanded={expanded}
        >
          <figure className={styles.heroPreview}>
            <div className={styles.heroPanel}>
              <ProductDemo
                view="arrange"
                interactive={expanded}
                performing={!expanded && !paused}
                fixed
              />
            </div>
            <figcaption className={styles.heroCaption}>
              <span>
                {expanded
                  ? "Your turn. Try the controls. Unmute to hear the session."
                  : "Demo session · Two simulated collaborators. Scroll to take over."}
              </span>
              {!expanded && (
                <button
                  type="button"
                  onClick={() => setPaused(!paused)}
                  aria-label={paused ? "Play demo" : "Pause demo"}
                  aria-pressed={paused}
                >
                  {paused ? (
                    <Play size={12} aria-hidden="true" />
                  ) : (
                    <Pause size={12} aria-hidden="true" />
                  )}
                  {paused ? "Play" : "Pause"}
                </button>
              )}
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  )
}

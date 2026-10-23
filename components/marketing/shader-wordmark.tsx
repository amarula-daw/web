"use client"

import { useEffect, useId, useState } from "react"
import dynamic from "next/dynamic"
import { useTheme } from "next-themes"
import styles from "./shell.module.css"

const LiquidChrome = dynamic(
  () => import("@/components/backgrounds/liquid-chrome"),
  { ssr: false }
)

export function ShaderWordmark() {
  const mask = useId()
  const [visible, setVisible] = useState(false)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    // Observe the main content's final section, not the sticky footer hidden
    // beneath it, so the shader doesn't run behind the whole page.
    const target = document.querySelector("main > :last-child")
    if (!target) return
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "200px" }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [])

  return (
    <span className={styles.shaderWordmark} aria-hidden="true">
      <svg viewBox="0 0 1000 230" role="presentation">
        <defs>
          <mask
            id={mask}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="1000"
            height="230"
          >
            <text
              x="0"
              y="192"
              textLength="990"
              lengthAdjust="spacingAndGlyphs"
              fill="white"
            >
              Amarula
            </text>
          </mask>
        </defs>
        <text
          className={styles.wordmarkFallback}
          x="0"
          y="192"
          textLength="990"
          lengthAdjust="spacingAndGlyphs"
        >
          Amarula
        </text>
        {visible && (
          <g mask={`url(#${mask})`}>
            <foreignObject x="0" y="0" width="1000" height="230">
              <LiquidChrome
                lightMode={resolvedTheme === "dark"}
                interactive={false}
                speed={0.12}
                amplitude={0.3}
                color="#ffffff"
                intro={false}
                maxDevicePixelRatio={1.5}
                style={{ width: "100%", height: "100%" }}
              />
            </foreignObject>
          </g>
        )}
      </svg>
    </span>
  )
}

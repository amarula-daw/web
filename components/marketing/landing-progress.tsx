"use client"

import { useEffect, useState } from "react"
import ScrollProgress from "@/components/ui/scroll-progress"

const sections = [
  { id: "intro", label: "Overview" },
  { id: "product-demo", label: "Arrangement" },
  { id: "awma", label: "Awma" },
  { id: "workflow", label: "Mixer" },
  { id: "midi", label: "Piano roll" },
  { id: "rhythm", label: "Step sequencer" },
]

export function LandingProgress() {
  const [offset, setOffset] = useState(100)
  const [atFooter, setAtFooter] = useState(false)

  useEffect(() => {
    const header = document.querySelector("[data-marketing-header]")
    if (!header) return
    const measure = () => setOffset(header.getBoundingClientRect().height + 44)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const main = document.querySelector("main")
    if (!main) return
    const update = () =>
      setAtFooter(
        main.getBoundingClientRect().bottom <= window.innerHeight - 48
      )
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    const observer = new ResizeObserver(update)
    observer.observe(main)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      observer.disconnect()
    }
  }, [])

  return (
    <ScrollProgress
      sections={sections}
      offset={offset}
      style={{ visibility: atFooter ? "hidden" : "visible" }}
      inert={atFooter}
      aria-hidden={atFooter}
    />
  )
}

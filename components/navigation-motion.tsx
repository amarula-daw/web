"use client"

import type { ReactNode } from "react"
import { LayoutGroup } from "motion/react"
import { PreviewAudioProvider } from "./preview-audio-provider"

export function NavigationMotion({ children }: { children: ReactNode }) {
  return (
    <PreviewAudioProvider>
      <LayoutGroup id="site-navigation">{children}</LayoutGroup>
    </PreviewAudioProvider>
  )
}

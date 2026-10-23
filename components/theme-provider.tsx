"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"

function BrowserThemeSync() {
  const { setTheme } = useTheme()

  React.useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)")
    // A browser theme change takes precedence over an earlier manual choice.
    const followBrowser = () => setTheme("system")
    preference.addEventListener("change", followBrowser)
    return () => preference.removeEventListener("change", followBrowser)
  }, [setTheme])

  return null
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="data-theme"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <BrowserThemeSync />
      {children}
    </NextThemesProvider>
  )
}

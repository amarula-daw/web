"use client"

import { usePathname } from "next/navigation"
import { useUser } from "@clerk/nextjs"
import { MarketingNavbar } from "@/components/marketing/marketing-navbar"
import styles from "@/components/marketing/shell.module.css"

export function FloatingNavbar({
  initiallySignedIn,
}: {
  initiallySignedIn: boolean
}) {
  const pathname = usePathname()
  const { isLoaded, isSignedIn } = useUser()
  const signedIn = isLoaded ? Boolean(isSignedIn) : initiallySignedIn
  // The same header continues inside DashboardChrome's main pane, where it
  // shares its layout identity with this site header and the sidebar brand.
  if (pathname === "/dashboard")
    return (
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
    )
  return <MarketingNavbar signedIn={signedIn} pathname={pathname} />
}

"use client"

import Link from "next/link"
import { BookOpen, Download, House, PanelLeft, UserRound } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { AppBrand } from "@/components/app-brand"
import { ThemeToggleButton } from "@/components/theme-toggle-button"
import { PreviewMuteButton } from "@/components/preview-audio-provider"
import { returnToLandingTop } from "@/lib/landing-navigation"
import styles from "./shell.module.css"

type DashboardHeader = {
  title: string
  expanded: boolean
  onToggle: () => void
}

export function MarketingNavbar({
  signedIn,
  pathname,
  dashboard,
}: {
  signedIn: boolean
  pathname: string
  dashboard?: DashboardHeader
}) {
  const reducedMotion = useReducedMotion()
  return (
    <>
      {!dashboard && (
        <a className={styles.skipLink} href="#main">
          Skip to content
        </a>
      )}
      <motion.header
        layoutId="site-header"
        layout
        transition={{
          duration: reducedMotion ? 0 : 0.24,
          ease: [0.22, 1, 0.36, 1],
        }}
        className={`${styles.navbar}${dashboard ? ` ${styles.dashboardNavbar}` : ""}`}
        data-marketing-header
        data-signed-in={signedIn}
        data-dashboard-header={dashboard ? true : undefined}
        style={{ borderRadius: dashboard ? "16px 16px 0 0" : "0 0 18px 18px" }}
      >
        {dashboard ? (
          <motion.div layout="position" className={styles.dashboardLocation}>
            <button
              type="button"
              onClick={dashboard.onToggle}
              aria-label={
                dashboard.expanded ? "Collapse sidebar" : "Expand sidebar"
              }
              aria-expanded={dashboard.expanded}
              aria-controls="workspace-sidebar"
            >
              <PanelLeft size={16} aria-hidden="true" />
            </button>
            <span>{dashboard.title}</span>
          </motion.div>
        ) : (
          <AppBrand className={styles.brand} />
        )}
        {!dashboard && (
          <motion.nav
            layout="position"
            className={styles.navLinks}
            aria-label="Main navigation"
          >
            <Link
              href="/landing"
              onClick={(event) => returnToLandingTop(event, pathname)}
            >
              Product
            </Link>
            <Link
              href="/pricing"
              aria-current={pathname === "/pricing" ? "page" : undefined}
            >
              Pricing
            </Link>
            <Link
              href="/docs"
              aria-current={pathname.startsWith("/docs") ? "page" : undefined}
            >
              Docs
            </Link>
            <Link
              className={styles.navOptional}
              href="/roadmap"
              aria-current={pathname === "/roadmap" ? "page" : undefined}
            >
              Roadmap
            </Link>
            <Link
              href="/changelog"
              aria-current={pathname === "/changelog" ? "page" : undefined}
            >
              Changelog
            </Link>
            {signedIn && (
              <Link
                href="/marketplace"
                aria-current={
                  pathname.startsWith("/marketplace") ? "page" : undefined
                }
              >
                Marketplace
              </Link>
            )}
          </motion.nav>
        )}
        <motion.div layout="position" className={styles.navActions}>
          {dashboard ? (
            <nav
              className={styles.dashboardActions}
              aria-label="Main navigation"
            >
              <Link
                href="/landing"
                onClick={(event) => returnToLandingTop(event, pathname)}
                aria-label="Product"
                title="Product"
              >
                <House size={16} aria-hidden="true" />
                <span>Product</span>
              </Link>
              <Link href="/docs" aria-label="Docs" title="Docs">
                <BookOpen size={16} aria-hidden="true" />
                <span>Docs</span>
              </Link>
              <Link href="/download" aria-label="Download" title="Download">
                <Download size={16} aria-hidden="true" />
                <span>Download</span>
              </Link>
            </nav>
          ) : (
            signedIn && (
              <Link
                className={styles.accountLink}
                href="/dashboard"
                aria-label="Dashboard"
                title="Dashboard"
              >
                <UserRound size={16} aria-hidden="true" />
              </Link>
            )
          )}
          <PreviewMuteButton />
          <ThemeToggleButton subtle />
          {!dashboard && (
            <Link
              className={styles.primaryLink}
              href={signedIn ? "/download" : "/sign-in"}
              aria-current={
                signedIn && pathname === "/download" ? "page" : undefined
              }
            >
              {signedIn ? "Download" : "Sign in"}
            </Link>
          )}
        </motion.div>
      </motion.header>
    </>
  )
}

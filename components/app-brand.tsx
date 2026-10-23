"use client"

import Link from "next/link"
import { motion, useReducedMotion } from "motion/react"
import { AppIcon } from "./app-icon"
import { returnToLandingTop } from "@/lib/landing-navigation"

const MotionLink = motion.create(Link)

export function AppBrand({
  dashboard = false,
  className,
}: {
  dashboard?: boolean
  className?: string
}) {
  const reducedMotion = useReducedMotion()
  return (
    <MotionLink
      layoutId="site-brand"
      layout="position"
      transition={{
        duration: reducedMotion ? 0 : 0.24,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
      href={dashboard ? "/dashboard" : "/landing"}
      onClick={
        dashboard
          ? undefined
          : (event) => returnToLandingTop(event, window.location.pathname)
      }
      aria-label={dashboard ? "Amarula overview" : "Amarula home"}
      title={dashboard ? "Amarula overview" : undefined}
    >
      <AppIcon />
      <span>Amarula</span>
    </MotionLink>
  )
}

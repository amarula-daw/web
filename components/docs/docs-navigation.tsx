"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { documents } from "./documents"
import styles from "@/components/marketing/information.module.css"

export function DocsNavigation() {
  const pathname = usePathname()
  return (
    <nav className={styles.docsNav} aria-label="Documentation">
      {documents.map(({ slug, title }) => (
        <Link
          key={slug}
          href={`/docs/${slug}`}
          aria-current={pathname === `/docs/${slug}` ? "page" : undefined}
        >
          {title}
        </Link>
      ))}
    </nav>
  )
}

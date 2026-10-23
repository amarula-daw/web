import type { ReactNode } from "react"
import { StickyFooter } from "@/components/sticky-footer"
import { DocsNavigation } from "@/components/docs/docs-navigation"
import page from "@/components/releases/releases.module.css"
import styles from "@/components/marketing/information.module.css"

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <main id="main" className={page.page}>
        <div className={styles.docsLayout}>
          <DocsNavigation />
          <article className={styles.docsArticle}>{children}</article>
        </div>
      </main>
      <StickyFooter />
    </>
  )
}

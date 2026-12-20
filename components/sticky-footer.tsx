import Link from "next/link"
import { auth } from "@clerk/nextjs/server"

import { PoweredByTracktion } from "@/components/legal-page"
import { ShaderWordmark } from "@/components/marketing/shader-wordmark"
import styles from "@/components/marketing/shell.module.css"

export async function StickyFooter() {
  const { userId } = await auth()
  return (
    <footer id="footer" className={styles.footer} data-site-footer>
      <div className={styles.footerTop}>
        <div className={styles.footerLinks}>
          <nav aria-label="Product links">
            <span>Product</span>
            <Link href="/landing#product-demo">Explore Amarula</Link>
            <Link href="/landing#awma">Meet Awma</Link>
            <Link href="/pricing">Pricing</Link>
            {userId && <Link href="/download">Download</Link>}
            <Link href={userId ? "/dashboard" : "/waitlist"}>
              {userId ? "Your dashboard" : "Early access"}
            </Link>
          </nav>
          <nav aria-label="Resources">
            <span>Resources</span>
            <Link href="/docs">Docs</Link>
            <Link href="/roadmap">Roadmap</Link>
            <Link href="/changelog">Changelog</Link>
            <a
              href="https://github.com/amarula-daw/releases"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub releases
            </a>
            {userId ? (
              <Link href="/marketplace">Marketplace</Link>
            ) : (
              <Link href="/sign-in">Sign in</Link>
            )}
            <a
              href="https://skiper-ui.com/v1/skiper4"
              target="_blank"
              rel="noopener noreferrer"
            >
              Theme toggle by Skiper UI
            </a>
          </nav>
        </div>
      </div>
      <Link
        className={styles.footerWordmark}
        href="/landing"
        aria-label="Amarula home"
      >
        <ShaderWordmark />
      </Link>
      <div className={styles.footerBottom}>
        <span>© {new Date().getFullYear()} Amarula</span>
        <div>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <a href="#main">Back to top ↑</a>
        </div>
        <PoweredByTracktion />
      </div>
    </footer>
  )
}

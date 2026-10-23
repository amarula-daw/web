import Markdown from "react-markdown"
import styles from "./releases.module.css"

/** GitHub Markdown is rendered as React elements; raw HTML is never executed. */
export function ReleaseNotes({ body }: { body: string }) {
  if (!body.trim())
    return (
      <p className={styles.muted}>
        No release notes were published for this build.
      </p>
    )
  return (
    <div className={styles.notes}>
      <Markdown
        skipHtml
        components={{
          h1: ({ children }) => <h3>{children}</h3>,
          h2: ({ children }) => <h3>{children}</h3>,
          h3: ({ children }) => <h4>{children}</h4>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {body}
      </Markdown>
    </div>
  )
}

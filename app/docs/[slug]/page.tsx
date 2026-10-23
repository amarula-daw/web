import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { documents } from "@/components/docs/documents"
import { DocContent } from "@/components/docs/doc-content"
import page from "@/components/releases/releases.module.css"
import styles from "@/components/marketing/information.module.css"

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return documents.map(({ slug }) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const document = documents.find((item) => item.slug === slug)
  if (!document) notFound()
  const title = `${document.title} · Amarula Docs`
  const url = `https://amarula.app/docs/${document.slug}`
  return {
    title,
    description: document.description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description: document.description,
      url,
      type: "article",
    },
  }
}

export default async function DocPage({ params }: Props) {
  const { slug } = await params
  const index = documents.findIndex((item) => item.slug === slug)
  if (index < 0) notFound()
  const document = documents[index]
  const previous = documents[index - 1]
  const next = documents[index + 1]
  const { userId } = await auth()
  return (
    <>
      <header className={`${page.heading} ${styles.docHeading}`}>
        <p className={styles.docEyebrow}>Amarula docs</p>
        <h1>{document.title}</h1>
        <p>{document.description}</p>
      </header>
      <div className={styles.docsContent}>
        <DocContent slug={document.slug} signedIn={Boolean(userId)} />
      </div>
      <nav className={styles.docPagination} aria-label="Documentation pages">
        {previous ? (
          <Link href={`/docs/${previous.slug}`}>
            <span>Previous</span>
            {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/docs/${next.slug}`}>
            <span>Next</span>
            {next.title}
          </Link>
        )}
      </nav>
    </>
  )
}

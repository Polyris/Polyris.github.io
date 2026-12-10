import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  EditOnGitHub,
} from "fumadocs-ui/layouts/notebook/page"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { DocsHome } from "@/components/docs/docs-home"
import { DOCS_PROSE, docsMdxComponents } from "@/components/docs/mdx"
import { DOCS_TAG, docsEditUrl } from "@/lib/docs/config"
import { source } from "@/lib/docs/source"

const HOME_TITLE = "Documentation"

interface PageProps {
  params: Promise<{ slug?: string[] }>
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params
  const page = source.getPage(slug)
  if (!page) notFound()

  const { body: Body, toc } = await page.data.load()
  const body = <Body components={docsMdxComponents} />

  if (!slug) {
    return (
      <DocsPage full tableOfContent={{ enabled: false }} footer={{ enabled: false }}>
        <DocsHome intro={body} />
      </DocsPage>
    )
  }

  return (
    <DocsPage toc={toc}>
      <div>
        {page.data.section ? (
          <p className="text-brand mb-3 text-xs font-semibold tracking-widest uppercase">
            {page.data.section}
          </p>
        ) : null}
        <DocsTitle className="text-3xl font-bold tracking-tight sm:text-4xl">
          {page.data.title}
        </DocsTitle>
      </div>
      {page.data.description ? (
        <DocsDescription className="text-base sm:text-lg">{page.data.description}</DocsDescription>
      ) : null}
      <DocsBody className={DOCS_PROSE}>{body}</DocsBody>
      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-sm">
        <EditOnGitHub href={docsEditUrl(page.data.source)} />
        <span>
          From <code>{page.data.source}</code> at <code>{DOCS_TAG}</code>
        </span>
      </div>
    </DocsPage>
  )
}

export function generateStaticParams() {
  return source.generateParams()
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const page = source.getPage(slug)
  if (!page) notFound()

  return {
    title: slug ? page.data.title : HOME_TITLE,
    description: page.data.description,
    alternates: { canonical: page.url },
  }
}

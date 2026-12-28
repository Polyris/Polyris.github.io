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
import { OlderVersionNotice } from "@/components/docs/older-version-notice"
import { siteConfig } from "@/config/site"
import { docsEditUrl, docsPageUrl, docsReleaseUrl, LATEST_DOCS } from "@/lib/docs/config"
import { pageInVersion, source, versionOfPage } from "@/lib/docs/source"

const HOME_TITLE = "Documentation"
const HOME_DESCRIPTION =
  "The Polyris documentation: install the platform in your AWS account, write pipelines in Python, and run them."

interface PageProps {
  params: Promise<{ slug?: string[] }>
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params
  const page = source.getPage(slug)
  if (!page) notFound()

  const version = versionOfPage(page)
  const { body: Body, toc } = await page.data.load()
  const body = <Body components={docsMdxComponents} />
  const notice = version.latest ? null : (
    <OlderVersionNotice version={version} latestPage={pageInVersion(page, LATEST_DOCS)} />
  )

  if (page.url === version.route) {
    return (
      <DocsPage full tableOfContent={{ enabled: false }} footer={{ enabled: false }}>
        {notice}
        <DocsHome intro={body} version={version} />
      </DocsPage>
    )
  }

  return (
    <DocsPage toc={toc}>
      {notice}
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
        {version.latest ? <EditOnGitHub href={docsEditUrl(page.data.source)} /> : null}
        <span>
          Docs for{" "}
          <a
            href={docsReleaseUrl(version)}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            polyris {version.tag}
          </a>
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

  const version = versionOfPage(page)
  const name = page.url === version.route ? HOME_TITLE : page.data.title
  const title = version.latest ? name : `${name} (${version.name})`
  const description = page.data.description ?? HOME_DESCRIPTION
  const url = docsPageUrl(page.url)
  // Its own card: without openGraph and twitter, a page inherits the home page's.
  return {
    title,
    description,
    alternates: { canonical: url },
    // Search engines lead to the latest docs only.
    ...(version.latest ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      type: "article",
      url,
      title: `${title} | ${siteConfig.name}`,
      description,
      siteName: siteConfig.name,
      images: siteConfig.ogImage,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${siteConfig.name}`,
      description,
      images: siteConfig.ogImage,
    },
  }
}

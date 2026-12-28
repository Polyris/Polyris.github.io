import { loader } from "fumadocs-core/source"
import { metaSchema, pageSchema } from "fumadocs-core/source/schema"
import { defineDocs } from "fumadocs-mdx/macro"
import { z } from "zod"
import {
  DOCS_ROUTE,
  DOCS_VERSIONS,
  docsPageUrl,
  docsSectionId,
  type DocsVersion,
} from "@/lib/docs/config"

// content/docs is generated from the polyris docs by scripts/docs/prepare.ts: a
// folder per version.
const docs = defineDocs({
  dir: "content/docs",
  docs: {
    schema: pageSchema.extend({
      // The page's file in the polyris repo, e.g. docs/features/DSL.md
      source: z.string(),
      // Its section in polyris' docs/README.md, e.g. Features; none for the index
      section: z.string().optional(),
    }),
  },
  meta: {
    schema: metaSchema,
  },
})

export const source = loader({
  baseUrl: DOCS_ROUTE,
  source: docs.toFumadocsSource(),
})

type SourcePage = (typeof source)["$inferPage"]

/** The version a page belongs to: its first folder in content/docs. */
export function versionOfPage(page: SourcePage): DocsVersion {
  const [folder] = page.path.split("/")
  const version = DOCS_VERSIONS.find((v) => v.folder === folder)
  if (!version) throw new Error(`content/docs/${page.path} belongs to no version`)
  return version
}

/** The pages of one version. */
export function pagesOf(version: DocsVersion): SourcePage[] {
  return source.getPages().filter((page) => versionOfPage(page) === version)
}

/** The sidebar of one version, without the folder that holds the version. */
function pageTreeOf(version: DocsVersion) {
  const root = source.getPageTree()
  const folder = root.children.find(
    (node) => node.type === "folder" && node.$ref?.folder === version.folder,
  )
  if (folder?.type !== "folder") throw new Error(`no sidebar for the docs of ${version.name}`)
  return { ...root, children: folder.children }
}

/** One version's docs as a source of their own: what its search index is made from. */
export function sourceOf(version: DocsVersion): typeof source {
  const pages = pagesOf(version)
  const tree = pageTreeOf(version)
  return { ...source, getPages: () => pages, getPageTree: () => tree }
}

/**
 * The page's counterpart in `version`, if it has one: the page made from the same
 * file of polyris. Its URL may differ, since a section's name is part of it.
 */
export function pageInVersion(page: SourcePage, version: DocsVersion): SourcePage | undefined {
  return pagesOf(version).find((other) => other.data.source === page.data.source)
}

export interface DocsSection {
  title: string
  /** Its element id on the docs home */
  id: string
  pages: { title: string; description?: string; url: string }[]
}

/** The sidebar's sections and their pages, in order: what the version's home lists. */
export function docsSections(version: DocsVersion): DocsSection[] {
  const sections: DocsSection[] = []
  for (const node of pageTreeOf(version).children) {
    if (node.type === "separator") {
      const title = String(node.name)
      sections.push({ title, id: docsSectionId(title), pages: [] })
    } else if (node.type === "page" && sections.length > 0) {
      sections[sections.length - 1].pages.push({
        title: String(node.name),
        description: source.getNodePage(node)?.data.description,
        url: docsPageUrl(node.url),
      })
    }
  }
  return sections
}

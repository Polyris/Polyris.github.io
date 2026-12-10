import { loader } from "fumadocs-core/source"
import { metaSchema, pageSchema } from "fumadocs-core/source/schema"
import { defineDocs } from "fumadocs-mdx/macro"
import { z } from "zod"
import { DOCS_ROUTE, docsPageUrl, docsSectionId } from "@/lib/docs/config"

// content/docs is generated from the polyris docs by scripts/docs/prepare.ts.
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

export interface DocsSection {
  title: string
  /** Its element id on /docs */
  id: string
  pages: { title: string; description?: string; url: string }[]
}

/** The sidebar's sections and their pages, in order: what /docs lists. */
export function docsSections(): DocsSection[] {
  const sections: DocsSection[] = []
  for (const node of source.getPageTree().children) {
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

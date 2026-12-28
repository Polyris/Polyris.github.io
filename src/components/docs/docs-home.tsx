import { DocsBody } from "fumadocs-ui/layouts/notebook/page"
import { ChevronRight } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"
import { DOCS_PROSE } from "@/components/docs/mdx"
import { Card } from "@/components/ui/card"
import type { DocsVersion } from "@/lib/docs/config"
import { docsSections } from "@/lib/docs/source"
import { cn } from "@/lib/utils"

interface DocsHomeProps {
  intro: ReactNode
  version: DocsVersion
}

// A version's first page: the introduction of polyris' docs/README.md, then every
// section of the sidebar as cards, laid out as the landing page lays out its sections.
export function DocsHome({ intro, version }: DocsHomeProps) {
  return (
    <div className="flex flex-col gap-12">
      <div className="max-w-2xl">
        <p className="text-brand mb-3 text-xs font-semibold tracking-widest uppercase">
          Documentation
        </p>
        <h1 className="text-foreground mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
          {version.latest ? "Polyris docs" : `Polyris ${version.name} docs`}
        </h1>
        <DocsBody className={cn(DOCS_PROSE, "text-muted-foreground text-base sm:text-lg")}>
          {intro}
        </DocsBody>
      </div>

      {docsSections(version).map((section) => (
        <section key={section.id} aria-labelledby={section.id}>
          <h2
            id={section.id}
            className="text-brand mb-4 text-xs font-semibold tracking-widest uppercase"
          >
            {section.title}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {section.pages.map((page) => (
              <Link key={page.url} href={page.url} className="group">
                <Card className="group-hover:ring-brand/50 h-full gap-2 p-5 transition-shadow">
                  <p className="text-foreground group-hover:text-brand flex items-start justify-between gap-2 font-semibold transition-colors">
                    {page.title}
                    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 opacity-50" />
                  </p>
                  {page.description ? (
                    <p className="text-muted-foreground text-sm">{page.description}</p>
                  ) : null}
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

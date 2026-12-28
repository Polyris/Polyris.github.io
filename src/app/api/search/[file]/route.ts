import { createFromSource } from "fumadocs-core/search/server"
import { notFound } from "next/navigation"
import { DOCS_VERSIONS, docsSearchFile } from "@/lib/docs/config"
import { sourceOf } from "@/lib/docs/source"

export const dynamic = "force-static"
export const dynamicParams = false

interface RouteContext {
  params: Promise<{ file: string }>
}

export function generateStaticParams() {
  return DOCS_VERSIONS.map((version) => ({ file: docsSearchFile(version) }))
}

// One index per version, so a search finds only pages of the version being read.
export async function GET(_request: Request, { params }: RouteContext) {
  const { file } = await params
  const version = DOCS_VERSIONS.find((v) => docsSearchFile(v) === file)
  if (!version) notFound()
  return createFromSource(sourceOf(version), { language: "english" }).staticGET()
}

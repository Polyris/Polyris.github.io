// Finds the internal links of the exported site (out/) that lead nowhere: to no
// page or file, or to an anchor no element of the page has. Pure, so it is
// tested without a build.

import path from "node:path"
import type { Element } from "hast"
import { fromHtml } from "hast-util-from-html"
import { visit } from "unist-util-visit"

export interface ExportedPage {
  /** The HTML file, relative to out/, e.g. docs/features/dsl/index.html */
  file: string
  html: string
}

interface Link {
  from: string
  href: string
}

function isExternal(href: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")
}

/** The exported file a URL path is served from, as GitHub Pages serves out/. */
function servedFile(urlPath: string, files: ReadonlySet<string>): string | null {
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, "")
  if (rel === "" || rel.endsWith("/")) {
    return files.has(`${rel}index.html`) ? `${rel}index.html` : null
  }
  for (const candidate of [rel, `${rel}/index.html`, `${rel}.html`]) {
    if (files.has(candidate)) return candidate
  }
  return null
}

export interface LinkReport {
  /** How many internal links were checked */
  checked: number
  /** Each broken one as "<page file>: <href> — <why>" */
  broken: string[]
}

/** `files` lists every file of the export, relative to out/. */
export function findBrokenLinks(pages: ExportedPage[], files: ReadonlySet<string>): LinkReport {
  const ids = new Map<string, Set<string>>()
  const links: Link[] = []
  for (const page of pages) {
    const pageIds = new Set<string>()
    visit(fromHtml(page.html), "element", (node: Element) => {
      const { id, href } = node.properties
      if (typeof id === "string") pageIds.add(id)
      if (node.tagName === "a" && typeof href === "string") links.push({ from: page.file, href })
    })
    ids.set(page.file, pageIds)
  }

  const broken: string[] = []
  let checked = 0
  for (const { from, href } of links) {
    if (isExternal(href)) continue
    checked++
    const [beforeHash, fragment = ""] = href.split("#", 2)
    const urlPath = beforeHash.split("?")[0]
    let target: string | null = from
    if (urlPath !== "") {
      const absolute = urlPath.startsWith("/")
        ? urlPath
        : path.posix.join("/", path.posix.dirname(from), urlPath)
      target = servedFile(absolute, files)
    }
    if (target === null) {
      broken.push(`${from}: ${href} — no page or file`)
      continue
    }
    const targetIds = ids.get(target)
    if (fragment !== "" && targetIds && !targetIds.has(decodeURIComponent(fragment))) {
      broken.push(`${from}: ${href} — no element with id "${fragment}"`)
    }
  }
  return { checked, broken }
}

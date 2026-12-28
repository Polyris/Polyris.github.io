// Turns the polyris docs, as they stand at one tag, into the content Fumadocs
// renders at /docs. Pure: it reads through `RepoFiles` and returns what to
// write, so it is tested without a checkout or the network.
//
// - The sidebar is docs/README.md: each `## Section` with a table of links is a
//   group, each row a page, in that order. Nothing else lists the pages.
// - Each page keeps its text. Only these change: the `# Title` moves into the
//   frontmatter, a `## Contents` list that opens the page goes (the site builds
//   its own), every heading gets its GitHub anchor as an explicit id, and links
//   are rewritten. The index page keeps only its introduction: /docs lists the
//   sections itself.
// - A link to a published page leads to its URL here, and a link text that is
//   the file's name ("DSL.md", "DSL.md#trigger-rules") becomes the page's title
//   ("Python DSL reference § Trigger rules"). A link to anything else in the
//   repo leads to GitHub at the same tag.
// - An older version's pages stay within it: its links, its images, and its
//   install commands, which name its release instead of taking the newest one.
// - A link to a path that does not exist at that tag, or an anchor to a heading
//   the target does not have, is an error, and the build stops.

import path from "node:path"
import GithubSlugger from "github-slugger"
import type { Definition, Heading, Image, Link, Root, RootContent, Table } from "mdast"
import { toString } from "mdast-util-to-string"
import remarkGfm from "remark-gfm"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { visit } from "unist-util-visit"
import { type DocsVersion, docsSectionId, docsVersionLabel } from "../../src/lib/docs/config"
import { isExternalUrl, tryDecode } from "../lib/urls"

export const INDEX_PATH = "docs/README.md"
export const ASSETS_ROUTE = "/docs-assets"

// Sections of docs/README.md written for people who work on polyris itself:
// the index page still lists them, with their links leading to GitHub.
export const EXCLUDED_SECTIONS = ["Contributing"]

// Markdown under docs/ that polyris keeps out of docs/README.md on purpose: it is
// for people and agents working on polyris. Any other .md file under docs/ must be
// in the index, so that a new page cannot miss the site unnoticed. A path ending
// in "/" covers its folder.
export const UNPUBLISHED = [
  "docs/CLAUDE.md", // how to write the docs
  "docs/reference/STATE.md", // where development stands
  "docs/design/", // design spikes and reports
  "docs/decisions/", // the ADRs, which the index's Contributing section links to
]

// polyris' install command, up to the shell it pipes to: without POLYRIS_REF there,
// the installer takes the newest release.
const INSTALL_COMMAND = /\/releases\/latest\/download\/install\.sh \| (?=(?:ba)?sh\b)/g

const CONTENTS_HEADING = "Contents"
// The index page's name in the sidebar; /docs shows its own heading.
export const INDEX_TITLE = "Overview"

export interface RepoFiles {
  /** Every file path in the repo at the tag, relative to its root, with `/`. */
  paths: ReadonlySet<string>
  read(repoPath: string): string
}

export interface TransformOptions {
  /** e.g. https://github.com/Polyris/polyris */
  repoUrl: string
  /** The version the files belong to: `RepoFiles` holds the repo at its tag */
  version: DocsVersion
}

export interface OutputFile {
  /** Relative to the version's folder in content/docs */
  path: string
  content: string
}

export interface Asset {
  /** Repo path of the file */
  from: string
  /** Relative to public/ */
  to: string
}

export interface TransformResult {
  files: OutputFile[]
  assets: Asset[]
  /** The URL of every page written, the index's included */
  urls: string[]
  errors: string[]
}

interface Page {
  source: string
  url: string
  /** Relative to the version's folder in content/docs */
  file: string
  description: string
  section: string
}

interface Parsed {
  markdown: string
  tree: Root
  /** The `# Title`, or "" without one */
  title: string
  /** Every heading's text by its anchor, numbered over the whole file as GitHub does */
  headings: Map<string, string>
  /** The anchor of each heading node */
  anchorOf: Map<Heading, string>
}

interface Rewritten {
  url: string
  /** The published page the link leads to */
  page?: Page
  /** Its heading, when the link has an anchor */
  heading?: string
}

interface Section {
  title: string
  slug: string
  pages: Page[]
}

interface Edit {
  start: number
  end: number
  text: string
}

/** The URL segment of a section or a page: lower case, other runs of characters a hyphen. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function isUnpublished(repoPath: string): boolean {
  return UNPUBLISHED.some((entry) =>
    entry.endsWith("/") ? repoPath.startsWith(entry) : repoPath === entry,
  )
}

function pageSlug(repoPath: string): string {
  return slugify(path.posix.basename(repoPath, path.posix.extname(repoPath)))
}

function parse(markdown: string): Root {
  return unified().use(remarkParse).use(remarkGfm).parse(markdown)
}

function parseDoc(markdown: string): Parsed {
  const tree = parse(markdown)
  const slugger = new GithubSlugger()
  const headings = new Map<string, string>()
  const anchorOf = new Map<Heading, string>()
  let title = ""
  visit(tree, "heading", (heading) => {
    const text = toString(heading)
    if (heading.depth === 1 && title === "") title = text
    const anchor = slugger.slug(text)
    headings.set(anchor, text)
    anchorOf.set(heading, anchor)
  })
  return { markdown, tree, title, headings, anchorOf }
}

/** Text for a markdown link label, its markup characters escaped. */
function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_[\]<>])/g, "\\$1")
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** A repo path as a URL path: each segment encoded, parentheses too (they end a link). */
function encodePath(repoPath: string): string {
  return repoPath
    .split("/")
    .map((segment) =>
      encodeURIComponent(segment).replace(/[()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`),
    )
    .join("/")
}

function frontmatter(fields: Record<string, string>): string {
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== "")
    // A JSON string is a valid YAML scalar, quotes and backslashes escaped.
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
  return `---\n${lines.join("\n")}\n---\n\n`
}

function applyEdits(text: string, edits: Edit[]): string {
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end)
  let out = text
  for (const edit of sorted) out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
  return out
}

function offsets(node: { position?: { start: { offset?: number }; end: { offset?: number } } }) {
  const start = node.position?.start.offset
  const end = node.position?.end.offset
  if (start === undefined || end === undefined) throw new Error("markdown node without position")
  return { start, end }
}

function inCuts(node: Parameters<typeof offsets>[0], cuts: Edit[]): boolean {
  const { start, end } = offsets(node)
  return cuts.some((cut) => start < cut.end && end > cut.start)
}

/**
 * The repo path a relative link points at: null when it leaves the repo,
 * undefined when its percent-encoding is malformed.
 */
function resolveRepoPath(fromFile: string, linkPath: string): string | null | undefined {
  const decoded = tryDecode(linkPath, decodeURI)
  if (decoded === null) return undefined
  const joined = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), decoded))
  if (joined === ".." || joined.startsWith("../")) return null
  return joined.replace(/\/+$/, "").replace(/^\.$/, "")
}

function isDirectory(repo: RepoFiles, repoPath: string): boolean {
  const prefix = repoPath === "" ? "" : `${repoPath}/`
  for (const p of repo.paths) if (p.startsWith(prefix)) return true
  return false
}

/** Where a version's images are served: a release may change a file and keep its name. */
function assetsRoute(version: DocsVersion): string {
  return version.latest ? ASSETS_ROUTE : `${ASSETS_ROUTE}/${version.name}`
}

/** The sections of docs/README.md, each with the pages its table links to, served under `route`. */
function readIndex(repo: RepoFiles, route: string): Section[] {
  const tree = parse(repo.read(INDEX_PATH))
  const sections: Section[] = []
  let current: Section | null = null

  for (const node of tree.children) {
    if (node.type === "heading" && node.depth === 2) {
      const title = toString(node)
      current = { title, slug: slugify(title), pages: [] }
      sections.push(current)
      continue
    }
    if (node.type !== "table" || current === null) continue
    for (const row of (node as Table).children.slice(1)) {
      const [first, second] = row.children
      let link: Link | undefined
      visit(first, "link", (l) => {
        link ??= l
      })
      if (!link || isExternalUrl(link.url) || link.url.startsWith("#")) continue
      const source = resolveRepoPath(INDEX_PATH, link.url.split("#")[0])
      // A missing or malformed path is reported once, as a broken link of the index page.
      if (!source || !repo.paths.has(source)) continue
      const slug = pageSlug(source)
      current.pages.push({
        source,
        url: `${route}/${current.slug}/${slug}/`,
        file: `${current.slug}/${slug}.md`,
        description: second ? toString(second).trim() : "",
        section: current.title,
      })
    }
  }
  return sections.filter((s) => s.pages.length > 0)
}

/**
 * The ranges a page loses: its `# Title`, a `## Contents` list that is its
 * first section, and with `introOnly` (the index) everything from its first
 * `## Section` on.
 */
function structureEdits(markdown: string, nodes: RootContent[], introOnly: boolean): Edit[] {
  const edits: Edit[] = []
  const until = (i: number) => (i < nodes.length ? offsets(nodes[i]).start : markdown.length)
  const title = nodes.findIndex((n) => n.type === "heading" && n.depth === 1)
  if (title !== -1)
    edits.push({ start: offsets(nodes[title]).start, end: until(title + 1), text: "" })

  const first = nodes.findIndex((n) => n.type === "heading" && n.depth === 2)
  if (first === -1) return edits
  if (introOnly) {
    edits.push({ start: offsets(nodes[first]).start, end: markdown.length, text: "" })
  } else if (toString(nodes[first]) === CONTENTS_HEADING && nodes[first + 1]?.type === "list") {
    edits.push({ start: offsets(nodes[first]).start, end: until(first + 2), text: "" })
  }
  return edits
}

/** A page's view on the site: what it loses, and the anchors its headings keep. */
interface PageView {
  cuts: Edit[]
  anchors: Map<string, string>
}

class LinkRewriter {
  readonly assets = new Map<string, Asset>()

  constructor(
    private readonly repo: RepoFiles,
    private readonly options: TransformOptions,
    private readonly pagesBySource: ReadonlyMap<string, Page>,
    private readonly parsed: (source: string) => Parsed,
    private readonly view: (source: string) => PageView,
    /** The anchors /docs has: one per published section */
    private readonly indexAnchors: ReadonlyMap<string, string>,
    private readonly errors: string[],
  ) {}

  /** The heading `anchor` names among `anchors`, or an error when it names none. */
  private heading(
    fromFile: string,
    url: string,
    target: string,
    anchor: string,
    anchors: ReadonlyMap<string, string>,
  ) {
    const decoded = tryDecode(anchor)
    const heading = decoded === null ? undefined : anchors.get(decoded)
    if (heading === undefined) {
      this.errors.push(`${fromFile}: "${url}" — ${target} has no heading #${anchor}`)
    }
    return heading
  }

  /** Where a link or image in `fromFile` should lead, or null to keep it. */
  rewrite(fromFile: string, url: string, isImage: boolean): Rewritten | null {
    if (url.startsWith("#")) {
      // Within the page: only checked, against the headings the page keeps.
      if (this.pagesBySource.has(fromFile)) {
        this.heading(fromFile, url, fromFile, url.slice(1), this.view(fromFile).anchors)
      }
      return null
    }
    if (isExternalUrl(url)) return null
    const hashAt = url.indexOf("#")
    const linkPath = hashAt === -1 ? url : url.slice(0, hashAt)
    const hash = hashAt === -1 ? "" : url.slice(hashAt)
    if (linkPath.startsWith("/")) {
      this.errors.push(`${fromFile}: "${url}" is absolute; link relative to the file`)
      return null
    }
    const target = resolveRepoPath(fromFile, linkPath)
    if (target === undefined) {
      this.errors.push(`${fromFile}: "${url}" has a malformed %-escape`)
      return null
    }
    if (target === null) {
      this.errors.push(`${fromFile}: "${url}" leads outside the repository`)
      return null
    }

    const { repoUrl, version } = this.options
    const { tag, route } = version
    if (isImage) {
      if (!this.repo.paths.has(target)) {
        this.errors.push(`${fromFile}: image "${url}" does not exist at ${tag}`)
        return null
      }
      const to = `${assetsRoute(version).slice(1)}/${target}`
      this.assets.set(target, { from: target, to })
      return { url: `/${encodePath(to)}` }
    }

    const anchor = hash.slice(1)
    if (target === INDEX_PATH) {
      if (anchor) this.heading(fromFile, url, route, anchor, this.indexAnchors)
      return { url: `${route}/${hash}` }
    }
    const page = this.pagesBySource.get(target)
    if (page) {
      const heading = anchor
        ? this.heading(fromFile, url, target, anchor, this.view(target).anchors)
        : undefined
      return { url: `${page.url}${hash}`, page, heading }
    }

    if (this.repo.paths.has(target)) {
      // GitHub renders Markdown with the same anchors, so those are checked too.
      if (anchor && target.toLowerCase().endsWith(".md")) {
        this.heading(fromFile, url, target, anchor, this.parsed(target).headings)
      }
      return { url: `${repoUrl}/blob/${tag}/${encodePath(target)}${hash}` }
    }
    if (isDirectory(this.repo, target)) {
      return { url: `${repoUrl}/tree/${tag}/${encodePath(target)}${hash}` }
    }

    this.errors.push(`${fromFile}: "${url}" does not exist at ${tag}`)
    return null
  }
}

/**
 * The edit that swaps `node.url` for `next` inside the node's own source text:
 * the destination of `[text](url)` / `![alt](url)`, or of `[label]: url`.
 */
function urlEdit(
  markdown: string,
  node: Link | Image | Definition,
  next: string,
  fromFile: string,
  errors: string[],
): Edit | null {
  const { start, end } = offsets(node)
  const raw = markdown.slice(start, end)
  const destinationAt =
    node.type === "definition" ? raw.indexOf("]:") + 2 : raw.lastIndexOf("](") + 2
  const candidates = [node.url, encodeURI(node.url)]
  for (const candidate of candidates) {
    const at = raw.indexOf(candidate, destinationAt)
    if (destinationAt >= 2 && at !== -1) {
      return { start: start + at, end: start + at + candidate.length, text: next }
    }
  }
  errors.push(`${fromFile}: cannot rewrite the link "${node.url}" in "${raw}"`)
  return null
}

/**
 * The edit that swaps a link text naming the target's file ("DSL.md",
 * "../features/DSL.md#trigger-rules", "DSL.md § Trigger rules") for the page's
 * title, and the anchor for its heading's text.
 */
function linkTextEdit(node: Link, target: Rewritten, titleOf: (page: Page) => string): Edit | null {
  const [child] = node.children
  if (!target.page || node.children.length !== 1 || child.type !== "text") return null
  const fileName = escapeRegExp(path.posix.basename(target.page.source))
  const match = new RegExp(`^(?:[\\w.-]+/)*${fileName}(#\\S+)?(.*)$`, "s").exec(child.value)
  if (!match) return null
  const [, anchorInText, rest] = match
  const heading = anchorInText && target.heading ? ` § ${target.heading}` : ""
  const { start, end } = offsets(child)
  // The node is plain text, so all of it can be escaped.
  return { start, end, text: escapeMarkdown(titleOf(target.page) + heading + rest) }
}

/** A `[label]: url "title"` line, for a definition whose place a cut removes. */
function definitionLine(node: Definition, url: string): string {
  const title = node.title ? ` ${JSON.stringify(node.title)}` : ""
  return `[${node.label ?? node.identifier}]: <${url}>${title}`
}

interface LinkResult {
  edits: Edit[]
  /** Definitions inside a cut: a kept `[text][label]` may still use them */
  keptDefinitions: string[]
}

function linkEdits(
  doc: Parsed,
  fromFile: string,
  cuts: Edit[],
  rewriter: LinkRewriter,
  titleOf: (page: Page) => string,
  errors: string[],
): LinkResult {
  // `![alt][label]` takes its file from a definition: the image's, not a link's.
  const imageLabels = new Set<string>()
  visit(doc.tree, "imageReference", (node) => {
    imageLabels.add(node.identifier)
  })

  const result: LinkResult = { edits: [], keptDefinitions: [] }
  visit(doc.tree, (node) => {
    if (node.type !== "link" && node.type !== "image" && node.type !== "definition") return
    const isImage =
      node.type === "image" || (node.type === "definition" && imageLabels.has(node.identifier))
    const next = rewriter.rewrite(fromFile, node.url, isImage)
    const cut = inCuts(node, cuts)
    if (node.type === "definition" && cut) {
      result.keptDefinitions.push(definitionLine(node, next?.url ?? node.url))
      return
    }
    // A link inside a cut goes with it.
    if (next === null || cut) return
    if (next.url !== node.url) {
      const edit = urlEdit(doc.markdown, node, next.url, fromFile, errors)
      if (edit) result.edits.push(edit)
    }
    if (node.type === "link") {
      const edit = linkTextEdit(node, next, titleOf)
      if (edit) result.edits.push(edit)
    }
  })
  return result
}

/**
 * Every kept heading's anchor, as an explicit id (`## Heading [#anchor]`).
 * GitHub numbers duplicate headings over the whole file, the title and the
 * Contents list included; Fumadocs would number only what the page keeps.
 * With the ids, a link written for GitHub opens the same heading here.
 */
function headingIdEdits(doc: Parsed, cuts: Edit[]): Edit[] {
  const edits: Edit[] = []
  for (const [heading, anchor] of doc.anchorOf) {
    const last = heading.children.at(-1)
    if (!last || inCuts(heading, cuts)) continue
    const at = offsets(last).end
    edits.push({ start: at, end: at, text: ` [#${anchor}]` })
  }
  return edits
}

interface PageContext {
  version: DocsVersion
  rewriter: LinkRewriter
  parsed: (source: string) => Parsed
  view: (source: string) => PageView
  titleOf: (page: Page) => string
  errors: string[]
}

function renderPage(
  source: string,
  fields: { title: string; description: string; section: string },
  context: PageContext,
): string {
  const doc = context.parsed(source)
  const { cuts } = context.view(source)
  const links = linkEdits(doc, source, cuts, context.rewriter, context.titleOf, context.errors)
  let body = applyEdits(doc.markdown, [...cuts, ...links.edits, ...headingIdEdits(doc, cuts)])
  if (links.keptDefinitions.length > 0) {
    body = `${body.trimEnd()}\n\n${links.keptDefinitions.join("\n")}\n`
  }
  if (!context.version.latest) {
    body = body.replace(INSTALL_COMMAND, `$&POLYRIS_REF=${context.version.tag} `)
  }
  return frontmatter({ ...fields, source }) + body.trimStart()
}

export function transformDocs(repo: RepoFiles, options: TransformOptions): TransformResult {
  const { version } = options
  const errors: string[] = []
  if (!repo.paths.has(INDEX_PATH)) {
    return {
      files: [],
      assets: [],
      urls: [],
      errors: [`${INDEX_PATH} does not exist at ${version.tag}`],
    }
  }

  const indexed = readIndex(repo, version.route)
  const sections = indexed.filter((s) => !EXCLUDED_SECTIONS.includes(s.title))
  const pagesBySource = new Map<string, Page>()
  const urls = new Set<string>()
  for (const page of sections.flatMap((s) => s.pages)) {
    if (pagesBySource.has(page.source)) {
      errors.push(`${INDEX_PATH}: ${page.source} is listed twice`)
    } else if (urls.has(page.url)) {
      errors.push(`${INDEX_PATH}: ${page.source} has the same URL as another page, ${page.url}`)
    }
    pagesBySource.set(page.source, page)
    urls.add(page.url)
  }

  // Every .md file under docs/ is published, linked from an excluded section, or
  // unpublished on purpose. Only the latest docs can still be corrected, so an
  // older version may hold files that UNPUBLISHED no longer names.
  const accounted = new Set([INDEX_PATH, ...indexed.flatMap((s) => s.pages.map((p) => p.source))])
  for (const repoPath of version.latest ? [...repo.paths].sort() : []) {
    if (!repoPath.startsWith("docs/") || !repoPath.endsWith(".md")) continue
    if (accounted.has(repoPath) || isUnpublished(repoPath)) continue
    errors.push(
      `${repoPath} is not in ${INDEX_PATH}: list it there, or add it to UNPUBLISHED in scripts/docs/transform.ts`,
    )
  }

  const parsedCache = new Map<string, Parsed>()
  const parsed = (source: string): Parsed => {
    let doc = parsedCache.get(source)
    if (!doc) parsedCache.set(source, (doc = parseDoc(repo.read(source))))
    return doc
  }
  const viewCache = new Map<string, PageView>()
  const view = (source: string): PageView => {
    let pageView = viewCache.get(source)
    if (!pageView) {
      const doc = parsed(source)
      const cuts = structureEdits(doc.markdown, doc.tree.children, source === INDEX_PATH)
      const anchors = new Map<string, string>()
      for (const [heading, anchor] of doc.anchorOf) {
        if (!inCuts(heading, cuts)) anchors.set(anchor, toString(heading))
      }
      viewCache.set(source, (pageView = { cuts, anchors }))
    }
    return pageView
  }
  const titleOf = (page: Page) => parsed(page.source).title
  for (const page of pagesBySource.values()) {
    if (titleOf(page) === "") errors.push(`${page.source}: no "# Title" heading`)
  }

  const indexAnchors = new Map(sections.map((s) => [docsSectionId(s.title), s.title]))
  const context: PageContext = {
    version,
    rewriter: new LinkRewriter(repo, options, pagesBySource, parsed, view, indexAnchors, errors),
    parsed,
    view,
    titleOf,
    errors,
  }
  const files: OutputFile[] = [
    {
      path: "index.md",
      content: renderPage(
        INDEX_PATH,
        { title: INDEX_TITLE, description: "", section: "" },
        context,
      ),
    },
    {
      path: "meta.json",
      content: JSON.stringify({
        // Fumadocs shows the folders with the same `root` as one menu, by their titles.
        title: docsVersionLabel(version),
        root: "version",
        pages: ["index", ...sections.flatMap((s) => [`---${s.title}---`, `...${s.slug}`])],
      }),
    },
  ]
  for (const section of sections) {
    files.push({
      path: `${section.slug}/meta.json`,
      content: JSON.stringify({
        title: section.title,
        pages: section.pages.map((p) => path.posix.basename(p.file, ".md")),
      }),
    })
    for (const page of section.pages) {
      const fields = { title: titleOf(page), description: page.description, section: page.section }
      files.push({ path: page.file, content: renderPage(page.source, fields, context) })
    }
  }

  return {
    files,
    assets: [...context.rewriter.assets.values()],
    urls: [`${version.route}/`, ...[...pagesBySource.values()].map((page) => page.url)],
    errors,
  }
}

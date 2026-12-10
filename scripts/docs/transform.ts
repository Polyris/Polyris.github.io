// Turns the polyris docs, as they stand at one tag, into the content Fumadocs
// renders at /docs. Pure: it reads through `RepoFiles` and returns what to
// write, so it is tested without a checkout or the network.
//
// - The sidebar is docs/README.md: each `## Section` with a table of links is a
//   group, each row a page, in that order. Nothing else lists the pages.
// - Each page keeps its text. Only these change: the `# Title` moves into the
//   frontmatter, the `## Contents` list goes (the page's own table of contents
//   replaces it), and links are rewritten. The index page keeps only its
//   introduction: /docs lists the sections itself.
// - A link to a published page leads to its URL here, and a link text that is
//   the file's name ("DSL.md", "DSL.md#trigger-rules") becomes the page's title
//   ("Python DSL reference § Trigger rules"). A link to anything else in the
//   repo leads to GitHub at the same tag.
// - A link to a path that does not exist at that tag, or to a heading the page
//   does not have, is an error, and the build stops.

import path from "node:path"
import GithubSlugger from "github-slugger"
import type { Definition, Heading, Image, Link, Root, RootContent, Table } from "mdast"
import { toString } from "mdast-util-to-string"
import remarkGfm from "remark-gfm"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { visit } from "unist-util-visit"
import { DOCS_ROUTE } from "../../src/lib/docs/config"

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
  /** The git tag the files come from, e.g. v1.4.0 */
  tag: string
}

export interface OutputFile {
  /** Relative to content/docs */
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
  /** Relative to content/docs */
  file: string
  description: string
  section: string
}

interface Parsed {
  markdown: string
  tree: Root
  /** The `# Title`, or "" without one */
  title: string
  /** Heading text by anchor, as GitHub and Fumadocs make the anchors */
  headings: Map<string, string>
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
  let title = ""
  visit(tree, "heading", (heading) => {
    const text = toString(heading)
    if (heading.depth === 1 && title === "") title = text
    headings.set(slugger.slug(text), text)
  })
  return { markdown, tree, title, headings }
}

/** Text for a markdown link label, its markup characters escaped. */
function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_[\]<>])/g, "\\$1")
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function frontmatter(fields: Record<string, string>): string {
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== "")
    // A JSON string is a valid YAML scalar, quotes and backslashes escaped.
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
  return `---\n${lines.join("\n")}\n---\n\n`
}

function applyEdits(text: string, edits: Edit[]): string {
  const sorted = [...edits].sort((a, b) => b.start - a.start)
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

/** The repo path a relative link points at, or null when it leaves the repo. */
function resolveRepoPath(fromFile: string, linkPath: string): string | null {
  const joined = path.posix.normalize(
    path.posix.join(path.posix.dirname(fromFile), decodeURI(linkPath)),
  )
  if (joined === ".." || joined.startsWith("../")) return null
  return joined.replace(/\/+$/, "").replace(/^\.$/, "")
}

function isDirectory(repo: RepoFiles, repoPath: string): boolean {
  const prefix = repoPath === "" ? "" : `${repoPath}/`
  for (const p of repo.paths) if (p.startsWith(prefix)) return true
  return false
}

/** The sections of docs/README.md, each with the pages its table links to. */
function readIndex(repo: RepoFiles): Section[] {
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
      if (!link) continue
      if (/^[a-z][a-z0-9+.-]*:/i.test(link.url) || link.url.startsWith("#")) continue
      const source = resolveRepoPath(INDEX_PATH, link.url.split("#")[0])
      // A missing file is reported once, as a broken link of the index page.
      if (source === null || !repo.paths.has(source)) continue
      const slug = pageSlug(source)
      current.pages.push({
        source,
        url: `${DOCS_ROUTE}/${current.slug}/${slug}/`,
        file: `${current.slug}/${slug}.md`,
        description: second ? toString(second).trim() : "",
        section: current.title,
      })
    }
  }
  return sections.filter((s) => s.pages.length > 0)
}

class LinkRewriter {
  readonly assets = new Map<string, Asset>()

  constructor(
    private readonly repo: RepoFiles,
    private readonly options: TransformOptions,
    private readonly pagesBySource: ReadonlyMap<string, Page>,
    private readonly parsed: (source: string) => Parsed,
    private readonly errors: string[],
  ) {}

  /** The heading `anchor` names in `source`, or an error when it names none. */
  private heading(fromFile: string, url: string, source: string, anchor: string) {
    const heading = this.parsed(source).headings.get(decodeURIComponent(anchor))
    if (heading === undefined) {
      this.errors.push(`${fromFile}: "${url}" — ${source} has no heading #${anchor}`)
    }
    return heading
  }

  /** Where a link or image in `fromFile` should lead, or null to keep it. */
  rewrite(fromFile: string, url: string, isImage: boolean): Rewritten | null {
    if (url.startsWith("#")) {
      // Within the page: only checked.
      if (this.pagesBySource.has(fromFile)) this.heading(fromFile, url, fromFile, url.slice(1))
      return null
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//")) return null
    const hashAt = url.indexOf("#")
    const linkPath = hashAt === -1 ? url : url.slice(0, hashAt)
    const hash = hashAt === -1 ? "" : url.slice(hashAt)
    if (linkPath.startsWith("/")) {
      this.errors.push(`${fromFile}: "${url}" is absolute; link relative to the file`)
      return null
    }
    const target = resolveRepoPath(fromFile, linkPath)
    if (target === null) {
      this.errors.push(`${fromFile}: "${url}" leads outside the repository`)
      return null
    }

    if (isImage) {
      if (!this.repo.paths.has(target)) {
        this.errors.push(`${fromFile}: image "${url}" does not exist at ${this.options.tag}`)
        return null
      }
      const to = `${ASSETS_ROUTE.slice(1)}/${target}`
      this.assets.set(target, { from: target, to })
      return { url: `/${to}` }
    }

    if (target === INDEX_PATH) return { url: `${DOCS_ROUTE}/${hash}` }
    const page = this.pagesBySource.get(target)
    if (page) {
      const heading = hash ? this.heading(fromFile, url, target, hash.slice(1)) : undefined
      return { url: `${page.url}${hash}`, page, heading }
    }

    const { repoUrl, tag } = this.options
    if (this.repo.paths.has(target)) return { url: `${repoUrl}/blob/${tag}/${target}${hash}` }
    if (isDirectory(this.repo, target)) return { url: `${repoUrl}/tree/${tag}/${target}${hash}` }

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

function linkEdits(
  doc: Parsed,
  fromFile: string,
  rewriter: LinkRewriter,
  titleOf: (page: Page) => string,
  errors: string[],
): Edit[] {
  const edits: Edit[] = []
  visit(doc.tree, (node) => {
    if (node.type !== "link" && node.type !== "image" && node.type !== "definition") return
    const next = rewriter.rewrite(fromFile, node.url, node.type === "image")
    if (next === null) return
    if (next.url !== node.url) {
      const edit = urlEdit(doc.markdown, node, next.url, fromFile, errors)
      if (edit) edits.push(edit)
    }
    if (node.type === "link") {
      const edit = linkTextEdit(node, next, titleOf)
      if (edit) edits.push(edit)
    }
  })
  return edits
}

/**
 * The `# Title` and the `## Contents` section, as ranges to delete; with
 * `introOnly`, everything from the first `## Section` on too.
 */
function structureEdits(markdown: string, nodes: RootContent[], introOnly: boolean): Edit[] {
  const edits: Edit[] = []
  let title = false
  nodes.forEach((node, i) => {
    const next = nodes[i + 1]
    const until = next ? offsets(next).start : markdown.length
    if (node.type === "heading" && node.depth === 1 && !title) {
      title = true
      edits.push({ start: offsets(node).start, end: until, text: "" })
    }
    if (introOnly && node.type === "heading" && node.depth === 2) {
      const first = !nodes.slice(0, i).some((n) => n.type === "heading" && n.depth === 2)
      if (first) edits.push({ start: offsets(node).start, end: markdown.length, text: "" })
      return
    }
    if (node.type === "heading" && node.depth === 2 && toString(node) === CONTENTS_HEADING) {
      const end = nodes.slice(i + 1).find((n): n is Heading => n.type === "heading" && n.depth <= 2)
      edits.push({
        start: offsets(node).start,
        end: end ? offsets(end).start : markdown.length,
        text: "",
      })
    }
  })
  return edits
}

interface PageContext {
  rewriter: LinkRewriter
  parsed: (source: string) => Parsed
  titleOf: (page: Page) => string
  errors: string[]
}

function renderPage(
  source: string,
  fields: { title: string; description: string; section: string },
  context: PageContext,
  introOnly = false,
): string {
  const doc = context.parsed(source)
  const cuts = structureEdits(doc.markdown, doc.tree.children, introOnly)
  // A link inside a deleted range goes with it.
  const links = linkEdits(doc, source, context.rewriter, context.titleOf, context.errors).filter(
    (link) => !cuts.some((cut) => link.start < cut.end && link.end > cut.start),
  )
  const body = applyEdits(doc.markdown, [...cuts, ...links])
  return frontmatter({ ...fields, source }) + body.trimStart()
}

export function transformDocs(repo: RepoFiles, options: TransformOptions): TransformResult {
  const errors: string[] = []
  if (!repo.paths.has(INDEX_PATH)) {
    return {
      files: [],
      assets: [],
      urls: [],
      errors: [`${INDEX_PATH} does not exist at ${options.tag}`],
    }
  }

  const indexed = readIndex(repo)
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
  // unpublished on purpose.
  const accounted = new Set([INDEX_PATH, ...indexed.flatMap((s) => s.pages.map((p) => p.source))])
  for (const repoPath of [...repo.paths].sort()) {
    if (!repoPath.startsWith("docs/") || !repoPath.endsWith(".md")) continue
    if (accounted.has(repoPath) || isUnpublished(repoPath)) continue
    errors.push(
      `${repoPath} is not in ${INDEX_PATH}: list it there, or add it to UNPUBLISHED in scripts/docs/transform.ts`,
    )
  }

  const cache = new Map<string, Parsed>()
  const parsed = (source: string): Parsed => {
    let doc = cache.get(source)
    if (!doc) cache.set(source, (doc = parseDoc(repo.read(source))))
    return doc
  }
  const titleOf = (page: Page) => parsed(page.source).title
  for (const page of pagesBySource.values()) {
    if (titleOf(page) === "") errors.push(`${page.source}: no "# Title" heading`)
  }

  const context: PageContext = {
    rewriter: new LinkRewriter(repo, options, pagesBySource, parsed, errors),
    parsed,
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
        true,
      ),
    },
    {
      path: "meta.json",
      content: JSON.stringify({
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
    urls: [`${DOCS_ROUTE}/`, ...[...pagesBySource.values()].map((page) => page.url)],
    errors,
  }
}

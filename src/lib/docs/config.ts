import { slug } from "github-slugger"
import pinned from "../../../polyris-docs.json"

export const DOCS_REPO_URL = `https://github.com/${pinned.repo}`
export const DOCS_ROUTE = "/docs"
export const DOCS_SEARCH_ROUTE = "/api/search"

/** The docs of one minor version of polyris, as its newest release has them. */
export interface DocsVersion {
  /** The minor version, e.g. 1.4 */
  name: string
  /** The release the docs come from, e.g. v1.4.2 */
  tag: string
  latest: boolean
  /** Where its pages are served: /docs, or /docs/1.4 for an older version */
  route: string
  /** Its folder in content/docs. A name in parentheses adds nothing to the URLs. */
  folder: string
}

export function docsVersion(tag: string, { latest }: { latest: boolean }): DocsVersion {
  const name = tag.replace(/^v/, "").split(".").slice(0, 2).join(".")
  return {
    name,
    tag,
    latest,
    route: latest ? DOCS_ROUTE : `${DOCS_ROUTE}/${name}`,
    folder: latest ? "(latest)" : name,
  }
}

const olderTags: string[] = pinned.older

export const LATEST_DOCS = docsVersion(pinned.tag, { latest: true })

/** The versions /docs serves (polyris-docs.json), the latest first. */
export const DOCS_VERSIONS: DocsVersion[] = [
  LATEST_DOCS,
  ...olderTags.map((tag) => docsVersion(tag, { latest: false })),
]

/** A version's name in the version menu. */
export function docsVersionLabel(version: DocsVersion): string {
  return version.latest ? `${version.name} (latest)` : version.name
}

/** The version, among `versions`, that serves `pathname`. */
export function docsVersionAt(pathname: string, versions = DOCS_VERSIONS): DocsVersion {
  const older = versions.find((v) => !v.latest && `${pathname}/`.startsWith(`${v.route}/`))
  return older ?? versions[0]
}

/** A version's search index under DOCS_SEARCH_ROUTE: a reader downloads only the one they read. */
export function docsSearchFile(version: DocsVersion): string {
  return `${version.latest ? "latest" : version.name}.json`
}

/**
 * The URL a docs page is served at. Fumadocs gives page URLs without the
 * trailing slash; the static export serves every page with one (trailingSlash).
 */
export function docsPageUrl(url: string): string {
  return url.endsWith("/") ? url : `${url}/`
}

/**
 * The id of a section on /docs: the anchor GitHub gives the same `## Section`
 * of polyris' docs/README.md, so a link to `docs/README.md#<section>` still works.
 */
export function docsSectionId(title: string): string {
  return slug(title)
}

/** Where to propose a change to a page: its file on the default branch. */
export function docsEditUrl(sourcePath: string): string {
  return `${DOCS_REPO_URL}/edit/main/${sourcePath}`
}

/** The GitHub release a version's docs come from. */
export function docsReleaseUrl(version: DocsVersion): string {
  return `${DOCS_REPO_URL}/releases/tag/${version.tag}`
}

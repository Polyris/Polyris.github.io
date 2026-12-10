import { slug } from "github-slugger"
import pinned from "../../../polyris-docs.json"

// The docs at /docs are the polyris docs at this tag (polyris-docs.json).
export const DOCS_TAG = pinned.tag
export const DOCS_REPO_URL = `https://github.com/${pinned.repo}`
export const DOCS_ROUTE = "/docs"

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

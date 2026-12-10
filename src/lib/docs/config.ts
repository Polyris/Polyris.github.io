import pinned from "../../../polyris-docs.json"

// The docs at /docs are the polyris docs at this tag (polyris-docs.json).
export const DOCS_TAG = pinned.tag
export const DOCS_REPO_URL = `https://github.com/${pinned.repo}`
export const DOCS_ROUTE = "/docs"

/** Where to propose a change to a page: its file on the default branch. */
export function docsEditUrl(sourcePath: string): string {
  return `${DOCS_REPO_URL}/edit/main/${sourcePath}`
}

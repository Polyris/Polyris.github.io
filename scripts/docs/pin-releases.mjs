// Decides which polyris releases /docs is built from, and writes them to
// polyris-docs.json. It reads every published release tag from stdin, one per
// line. The latest docs come from the newest release; each earlier minor version,
// down to `oldest`, keeps the docs of its own newest release.
//
// Prints the tags it added (the newest one if it only removed some), and nothing
// when nothing changed. docs-sync.yml runs it before `npm ci`, so it needs only Node.

import fs from "node:fs"
import { fileURLToPath } from "node:url"

const PINNED_FILE = new URL("../../polyris-docs.json", import.meta.url)
const RELEASE_TAG = /^v\d+\.\d+\.\d+$/

/** @typedef {{ repo: string, tag: string, older: string[], oldest: string }} PinnedDocs */

/** @param {string} version e.g. v1.4.2 or 1.4 */
function numbers(version) {
  return version.replace(/^v/, "").split(".").map(Number)
}

/**
 * @param {string} a
 * @param {string} b
 */
function compare(a, b) {
  const [left, right] = [numbers(a), numbers(b)]
  for (let i = 0; i < 3; i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

/** @param {string} tag */
function minorOf(tag) {
  return numbers(tag).slice(0, 2).join(".")
}

/**
 * The docs to publish when polyris has these releases.
 *
 * @param {PinnedDocs} pinned
 * @param {string[]} tags
 * @returns {PinnedDocs}
 */
export function pinReleases(pinned, tags) {
  const releases = tags
    .filter((tag) => RELEASE_TAG.test(tag) && compare(tag, pinned.oldest) >= 0)
    .sort((a, b) => compare(b, a))
  const [tag, ...older] = releases.filter(
    (release, i) => i === 0 || minorOf(release) !== minorOf(releases[i - 1]),
  )
  if (tag === undefined) throw new Error(`polyris has no release from ${pinned.oldest} on`)
  return { ...pinned, tag, older }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  /** @type {PinnedDocs} */
  const pinned = JSON.parse(fs.readFileSync(PINNED_FILE, "utf8"))
  const next = pinReleases(pinned, fs.readFileSync(0, "utf8").split(/\s+/))
  const before = [pinned.tag, ...pinned.older]
  const after = [next.tag, ...next.older]
  if (after.join() !== before.join()) {
    fs.writeFileSync(PINNED_FILE, `${JSON.stringify(next, null, 2)}\n`)
    const added = after.filter((tag) => !before.includes(tag))
    console.log((added.length > 0 ? added : [next.tag]).join(", "))
  }
}

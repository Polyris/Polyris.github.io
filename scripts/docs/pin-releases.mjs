// Decides which polyris releases /docs is built from, and writes them to
// polyris-docs.json. It reads every published release tag from stdin, one per line.
//
// - `tag`, the latest docs: the newest release.
// - `older`: the minor versions that were the latest here before, each at its own
//   newest release. A version the site never had stays out: its docs may be the ones
//   that failed the checks, and they would hold back every release after it.
// - `skip`, kept by hand: releases whose docs the site must not use.
//
// Prints the tags it added (the newest one if it only removed some), and nothing
// when nothing changed. docs-sync.yml runs it before `npm ci`, so it needs only Node.

import fs from "node:fs"
import { fileURLToPath } from "node:url"

const PINNED_FILE = new URL("../../polyris-docs.json", import.meta.url)
const RELEASE_TAG = /^v\d+\.\d+\.\d+$/

/** @typedef {{ repo: string, tag: string, older: string[], skip: string[] }} PinnedDocs */

/** @param {string} tag e.g. v1.4.2 */
function numbers(tag) {
  return tag.slice(1).split(".").map(Number)
}

/**
 * @param {string} a
 * @param {string} b
 */
function compare(a, b) {
  const [left, right] = [numbers(a), numbers(b)]
  for (let i = 0; i < 3; i++) {
    const difference = left[i] - right[i]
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
    .filter((tag) => RELEASE_TAG.test(tag) && !pinned.skip.includes(tag))
    .sort((a, b) => compare(b, a))
  if (releases.length === 0) throw new Error("polyris has no release to publish")

  const onSite = new Set([pinned.tag, ...pinned.older].map(minorOf))
  const [tag, ...older] = releases.filter((release, i) => {
    if (i === 0) return true
    const minor = minorOf(release)
    return minor !== minorOf(releases[i - 1]) && onSite.has(minor)
  })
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

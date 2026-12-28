// Pins the polyris releases /docs is built from (releases.mjs decides) in
// polyris-docs.json. Reads every published release tag from stdin, one per line.
//
// Prints the tags it added (the newest one if it only removed some), and nothing
// when nothing changed. docs-sync.yml runs it before `npm ci`, so it needs only Node.

import fs from "node:fs"
import { pinReleases } from "./releases.mjs"

const PINNED_FILE = new URL("../../polyris-docs.json", import.meta.url)

/** @type {import("./releases.mjs").PinnedDocs} */
const pinned = JSON.parse(fs.readFileSync(PINNED_FILE, "utf8"))
const next = pinReleases(pinned, fs.readFileSync(0, "utf8").split(/\s+/))
const before = [pinned.tag, ...pinned.older]
const after = [next.tag, ...next.older]
if (after.join() !== before.join()) {
  fs.writeFileSync(PINNED_FILE, `${JSON.stringify(next, null, 2)}\n`)
  const added = after.filter((tag) => !before.includes(tag))
  console.log((added.length > 0 ? added : [next.tag]).join(", "))
}

// Runs after `next build` (postbuild): fails the build when an internal link of
// the exported site leads to no page, file or anchor. scripts/docs/transform.ts
// checks the docs' links as written; this checks them as Fumadocs rendered them,
// together with every other link of the site.

import fs from "node:fs"
import path from "node:path"
import { listFiles } from "../lib/list-files"
import { findBrokenLinks } from "./broken-links"

const OUT_DIR = path.resolve(__dirname, "../../out")

const files = listFiles(OUT_DIR)
const pages = files
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({ file, html: fs.readFileSync(path.join(OUT_DIR, file), "utf8") }))
const { checked, broken } = findBrokenLinks(pages, new Set(files))

if (broken.length > 0) {
  console.error(`links: ${broken.length} broken link(s) in out/:`)
  for (const line of broken) console.error(`  ${line}`)
  process.exit(1)
}
console.log(`links: ${checked} internal links on ${pages.length} pages, none broken`)

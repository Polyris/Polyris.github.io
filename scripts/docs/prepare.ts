// Writes content/docs and public/docs-assets from the polyris docs at the tags
// polyris-docs.json pins, a folder per version. Runs before `next dev` and `next build`.
//
// The repo at each tag is downloaded once into node_modules/.cache. To preview docs
// that are not released yet as the latest, point POLYRIS_DOCS_DIR at a polyris checkout:
//   POLYRIS_DOCS_DIR=../polyris npm run dev

import { execFileSync, spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import pinned from "../../polyris-docs.json"
import { siteConfig } from "../../src/config/site"
import { DOCS_REPO_URL, DOCS_VERSIONS, type DocsVersion } from "../../src/lib/docs/config"
import { listFiles } from "../lib/list-files"
import { ASSETS_ROUTE, type RepoFiles, transformDocs, type TransformResult } from "./transform"

const ROOT = path.resolve(__dirname, "../..")
const CONTENT_DIR = path.join(ROOT, "content/docs")
const PUBLIC_DIR = path.join(ROOT, "public")
const ASSETS_DIR = path.join(PUBLIC_DIR, ASSETS_ROUTE)
const CACHE_DIR = path.join(ROOT, "node_modules/.cache/polyris-docs")

/**
 * The files git tracks or would track in a checkout, so not node_modules or
 * builds. NUL-separated (-z), so a non-ASCII path is not quoted.
 */
function listCheckout(dir: string): string[] {
  return execFileSync(
    "git",
    ["-C", dir, "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  )
    .split("\0")
    .filter((p) => p !== "" && fs.existsSync(path.join(dir, p)))
}

async function download(repo: string, tag: string, dest: string): Promise<void> {
  const url = `https://codeload.github.com/${repo}/tar.gz/refs/tags/${tag}`
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`GET ${url}: ${response.status} ${response.statusText}`)
  }
  const partial = `${dest}.partial`
  fs.rmSync(partial, { recursive: true, force: true })
  fs.mkdirSync(partial, { recursive: true })
  const tar = spawn("tar", ["-xz", "--strip-components=1", "-C", partial], {
    stdio: ["pipe", "inherit", "inherit"],
  })
  const exited = new Promise<void>((resolve, reject) => {
    tar.on("error", reject)
    tar.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`tar exited ${code}`))))
  })
  tar.stdin.end(Buffer.from(await response.arrayBuffer()))
  await exited
  fs.renameSync(partial, dest)
}

/** The version's docs as files: the repo at its tag, or for the latest a local checkout. */
async function sourceFiles({ tag, latest }: DocsVersion): Promise<{
  dir: string
  paths: string[]
  label: string
}> {
  const local = latest ? process.env.POLYRIS_DOCS_DIR : undefined
  if (local) {
    const dir = path.resolve(local)
    return { dir, paths: listCheckout(dir), label: `${dir} (POLYRIS_DOCS_DIR)` }
  }
  const dir = path.join(CACHE_DIR, tag)
  if (!fs.existsSync(dir)) {
    console.log(`docs: downloading ${pinned.repo}@${tag}`)
    await download(pinned.repo, tag, dir)
  }
  return { dir, paths: listFiles(dir), label: `${pinned.repo}@${tag}` }
}

interface PreparedDocs {
  version: DocsVersion
  /** Where the version's files are read from */
  dir: string
  label: string
  result: TransformResult
}

async function transformVersion(version: DocsVersion): Promise<PreparedDocs> {
  const { dir, paths, label } = await sourceFiles(version)
  const repo: RepoFiles = {
    paths: new Set(paths),
    read: (repoPath) => fs.readFileSync(path.join(dir, repoPath), "utf8"),
  }
  const result = transformDocs(repo, { repoUrl: DOCS_REPO_URL, version })
  if (version.latest) {
    // The site's own links into /docs (the header, the landing page) must lead to pages.
    const { docs, quickstart, docsPages } = siteConfig
    for (const url of [docs, quickstart, ...Object.values(docsPages)]) {
      if (!result.urls.includes(url)) {
        result.errors.push(`src/config/site.ts: "${url}" is not a docs page at ${version.tag}`)
      }
    }
  }
  return { version, dir, label, result }
}

function write({ version, dir, label, result }: PreparedDocs): void {
  for (const file of result.files) {
    const target = path.join(CONTENT_DIR, version.folder, file.path)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, file.content)
  }
  for (const asset of result.assets) {
    const target = path.join(PUBLIC_DIR, asset.to)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(path.join(dir, asset.from), target)
  }
  const pages = result.files.filter((f) => f.path.endsWith(".md")).length
  console.log(`docs: ${pages} pages and ${result.assets.length} asset(s) from ${label}`)
}

async function main(): Promise<void> {
  const prepared = await Promise.all(DOCS_VERSIONS.map(transformVersion))
  const failed = prepared.filter(({ result }) => result.errors.length > 0)
  for (const { version, label, result } of failed) {
    console.error(`docs: ${result.errors.length} problem(s) in ${label}:`)
    for (const error of result.errors) console.error(`  ${error}`)
    if (!version.latest) {
      console.error(
        `  An older release cannot be corrected: to keep the one before it, add "${version.tag}" to "skip" in polyris-docs.json`,
      )
    }
  }
  if (failed.length > 0) process.exit(1)

  fs.rmSync(CONTENT_DIR, { recursive: true, force: true })
  fs.rmSync(ASSETS_DIR, { recursive: true, force: true })
  for (const docs of prepared) write(docs)
  // The order of the version menu.
  fs.writeFileSync(
    path.join(CONTENT_DIR, "meta.json"),
    JSON.stringify({ pages: DOCS_VERSIONS.map((version) => version.folder) }),
  )
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})

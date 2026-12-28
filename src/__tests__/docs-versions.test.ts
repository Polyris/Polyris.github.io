// @vitest-environment node
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { pinReleases } from "../../scripts/docs/releases.mjs"
import { docsVersion, docsVersionAt } from "@/lib/docs/config"

const PINNED = { repo: "Polyris/polyris", tag: "v1.4.2", older: [], skip: [] }

describe("pinReleases", () => {
  it("changes nothing without a new release", () => {
    expect(pinReleases(PINNED, ["v1.3.2", "v1.4.0", "v1.4.1", "v1.4.2"])).toEqual(PINNED)
  })

  it("replaces the latest docs with a patch release's", () => {
    expect(pinReleases(PINNED, ["v1.4.3", "v1.4.2"])).toEqual({ ...PINNED, tag: "v1.4.3" })
  })

  it("keeps the docs of the version a new minor release follows", () => {
    expect(pinReleases(PINNED, ["v1.5.0", "v1.4.2"])).toEqual({
      ...PINNED,
      tag: "v1.5.0",
      older: ["v1.4.2"],
    })
  })

  it("keeps them at the last patch, even if it came since the last run", () => {
    expect(pinReleases(PINNED, ["v1.5.0", "v1.4.3", "v1.4.2"])).toEqual({
      ...PINNED,
      tag: "v1.5.0",
      older: ["v1.4.3"],
    })
  })

  it("takes a patch of an older version, whatever came last", () => {
    const pinned = { ...PINNED, tag: "v1.5.0", older: ["v1.4.2"] }
    expect(pinReleases(pinned, ["v1.4.3", "v1.5.0", "v1.4.2"])).toEqual({
      ...pinned,
      older: ["v1.4.3"],
    })
  })

  it("leaves out a version the site never had: its docs may have failed the checks", () => {
    expect(pinReleases(PINNED, ["v1.6.0", "v1.5.0", "v1.4.2"])).toEqual({
      ...PINNED,
      tag: "v1.6.0",
      older: ["v1.4.2"],
    })
  })

  it("does not bring back a version removed by hand", () => {
    const pinned = { ...PINNED, tag: "v1.6.0", older: ["v1.5.1"] }
    expect(pinReleases(pinned, ["v1.4.3", "v1.5.1", "v1.6.0"])).toEqual(pinned)
  })

  it("uses no release in `skip`, new or old", () => {
    const pinned = { ...PINNED, tag: "v1.5.0", older: ["v1.4.2"], skip: ["v1.5.1", "v1.4.3"] }
    expect(pinReleases(pinned, ["v1.5.1", "v1.5.0", "v1.4.3", "v1.4.2"])).toEqual(pinned)
  })

  it("goes back to the release before when the newest one is withdrawn or skipped", () => {
    const pinned = { ...PINNED, tag: "v1.5.0", older: ["v1.4.2"] }
    expect(pinReleases(pinned, ["v1.4.2", "v1.4.1"])).toEqual(PINNED)
    expect(pinReleases({ ...pinned, skip: ["v1.5.0"] }, ["v1.5.0", "v1.4.2"])).toEqual({
      ...PINNED,
      skip: ["v1.5.0"],
    })
  })

  it("orders versions as numbers", () => {
    const pinned = { ...PINNED, tag: "v1.9.9", older: ["v1.4.2"] }
    const { tag, older } = pinReleases(pinned, ["v1.9.10", "v1.10.0", "v1.9.9", "v1.4.2"])
    expect([tag, ...older]).toEqual(["v1.10.0", "v1.9.10", "v1.4.2"])
  })

  it("passes over tags that are not releases of a version", () => {
    const tags = ["", "nightly", "v2.0.0-rc.1", "v1.5", "v1.4.2"]
    expect(pinReleases(PINNED, tags)).toEqual(PINNED)
  })

  it("refuses a list without a release to publish", () => {
    expect(() => pinReleases(PINNED, [""])).toThrow("no release to publish")
  })
})

// As docs-sync.yml runs it, on a copy: with nothing printed, the workflow stops there.
describe("pin-releases.mjs", () => {
  const SCRIPTS = "scripts/docs"

  function run(pinned: typeof PINNED, tags: string[]) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "pin-releases-"))
    try {
      fs.mkdirSync(path.join(root, SCRIPTS), { recursive: true })
      for (const script of ["pin-releases.mjs", "releases.mjs"]) {
        fs.copyFileSync(path.join(SCRIPTS, script), path.join(root, SCRIPTS, script))
      }
      const file = path.join(root, "polyris-docs.json")
      fs.writeFileSync(file, JSON.stringify(pinned))
      const printed = execFileSync(
        process.execPath,
        [path.join(root, SCRIPTS, "pin-releases.mjs")],
        { input: tags.join("\n"), encoding: "utf8" },
      )
      return { printed, pinned: JSON.parse(fs.readFileSync(file, "utf8")) }
    } finally {
      fs.rmSync(root, { recursive: true })
    }
  }

  it("pins the new releases and prints their tags", () => {
    expect(run(PINNED, ["v1.5.0", "v1.4.3", "v1.4.2"])).toEqual({
      printed: "v1.5.0, v1.4.3\n",
      pinned: { ...PINNED, tag: "v1.5.0", older: ["v1.4.3"] },
    })
  })

  it("prints nothing when nothing is new", () => {
    expect(run(PINNED, ["v1.4.2", "v1.4.1"])).toEqual({ printed: "", pinned: PINNED })
  })
})

describe("docsVersionAt", () => {
  const latest = docsVersion("v1.10.0", { latest: true })
  const older = docsVersion("v1.1.4", { latest: false })
  const at = (pathname: string) => docsVersionAt(pathname, [latest, older])

  it("knows an older version by its URLs, with the final slash or without", () => {
    expect(at("/docs/1.1/features/dsl/")).toBe(older)
    expect(at("/docs/1.1/")).toBe(older)
    expect(at("/docs/1.1")).toBe(older)
  })

  it("takes every other page as the latest version's", () => {
    expect(at("/docs/")).toBe(latest)
    expect(at("/docs/features/dsl/")).toBe(latest)
    expect(at("/docs/1.10/features/dsl/")).toBe(latest)
  })
})

// @vitest-environment node
import { describe, expect, it } from "vitest"
import { pinReleases } from "../../scripts/docs/pin-releases.mjs"
import { docsVersion, docsVersionAt } from "@/lib/docs/config"

const PINNED = { repo: "Polyris/polyris", tag: "v1.4.2", older: [], oldest: "1.4" }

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

  it("misses no release when several came since the last run", () => {
    const tags = ["v1.4.2", "v1.4.3", "v1.5.0", "v1.5.1", "v1.6.0"]
    expect(pinReleases(PINNED, tags)).toEqual({
      ...PINNED,
      tag: "v1.6.0",
      older: ["v1.5.1", "v1.4.3"],
    })
  })

  it("takes a patch of an older version, whatever came last", () => {
    const pinned = { ...PINNED, tag: "v1.5.0", older: ["v1.4.2"] }
    expect(pinReleases(pinned, ["v1.4.3", "v1.5.0", "v1.4.2"])).toEqual({
      ...pinned,
      older: ["v1.4.3"],
    })
  })

  it("orders versions as numbers", () => {
    const { tag, older } = pinReleases(PINNED, ["v1.9.10", "v1.10.0", "v1.9.9", "v1.4.2"])
    expect([tag, ...older]).toEqual(["v1.10.0", "v1.9.10", "v1.4.2"])
  })

  it("drops the versions before `oldest`", () => {
    const pinned = { ...PINNED, tag: "v1.6.0", older: ["v1.5.1", "v1.4.3"], oldest: "1.5" }
    expect(pinReleases(pinned, ["v1.4.3", "v1.5.1", "v1.6.0"]).older).toEqual(["v1.5.1"])
  })

  it("skips tags that are not releases of a version", () => {
    const tags = ["", "nightly", "v2.0.0-rc.1", "v1.5", "v1.4.2"]
    expect(pinReleases(PINNED, tags)).toEqual(PINNED)
  })

  it("refuses a list without a release to publish", () => {
    expect(() => pinReleases(PINNED, ["v1.3.2"])).toThrow("no release from 1.4 on")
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

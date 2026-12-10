import { describe, expect, it } from "vitest"

import { siteConfig } from "@/config/site"

describe("siteConfig", () => {
  it("has a non-empty name", () => {
    expect(siteConfig.name).toBeTruthy()
  })

  it("has a valid url", () => {
    expect(siteConfig.url).toMatch(/^https?:\/\//)
  })

  it("has at least one nav item with label and href", () => {
    expect(siteConfig.nav.length).toBeGreaterThan(0)
    for (const item of siteConfig.nav) {
      expect(item.label).toBeTruthy()
      expect(item.href).toBeTruthy()
    }
  })

  it("has valid absolute URLs for external link fields", () => {
    const externalFields = ["github", "tryItNow", "telemetry"] as const
    for (const field of externalFields) {
      expect(siteConfig[field]).toMatch(/^https?:\/\//)
    }
  })

  it("keeps the docs links on the site, under /docs", () => {
    expect(siteConfig.docs).toBe("/docs/")
    for (const url of [siteConfig.quickstart, ...Object.values(siteConfig.docsPages)]) {
      expect(url).toMatch(/^\/docs\/.+\/$/)
    }
  })

  it("leads /telemetry to the docs page that lists the ping's fields", () => {
    expect(siteConfig.telemetry).toBe(`${siteConfig.github}/blob/main/docs/reference/TELEMETRY.md`)
  })
})

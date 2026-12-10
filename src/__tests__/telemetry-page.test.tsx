import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import Telemetry, { metadata } from "@/app/telemetry/page"
import { siteConfig } from "@/config/site"

describe("/telemetry", () => {
  it("refreshes at once to the telemetry docs", () => {
    render(<Telemetry />)
    const refresh = document.querySelector('meta[http-equiv="refresh"]')
    expect(refresh?.getAttribute("content")).toBe(`0;url=${siteConfig.telemetry}`)
  })

  it("shows the link for a browser that does not follow the refresh", () => {
    render(<Telemetry />)
    const link = screen.getByText("Read the telemetry docs").closest("a")
    expect(link?.getAttribute("href")).toBe(siteConfig.telemetry)
  })

  it("has a card of its own, not the home page's", () => {
    expect(metadata.openGraph?.url).toBe("/telemetry/")
    expect(metadata.openGraph?.title).toBe("Telemetry | Polyris")
    expect(metadata.openGraph?.images).toBe("/opengraph-image") // the site's card image, kept
  })
})

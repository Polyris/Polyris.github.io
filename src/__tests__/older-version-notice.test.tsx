import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { OlderVersionNotice } from "@/components/docs/older-version-notice"
import { docsVersion, LATEST_DOCS } from "@/lib/docs/config"

const OLDER = docsVersion("v1.1.4", { latest: false })

describe("OlderVersionNotice", () => {
  it("names the version and leads to the same page of the latest docs", () => {
    const { container } = render(
      <OlderVersionNotice version={OLDER} latestPage={{ url: "/docs/features/dsl" }} />,
    )
    expect(container.textContent).toContain("These docs are for Polyris 1.1")
    expect(container.textContent).toContain(`The latest version is ${LATEST_DOCS.name}:`)
    const link = screen.getByRole("link", { name: "open this page in its docs" })
    expect(link.getAttribute("href")).toMatch(/^\/docs\/features\/dsl\/?$/)
  })

  it("leads to the home of the latest docs when they no longer have the page", () => {
    render(<OlderVersionNotice version={OLDER} />)
    const link = screen.getByRole("link", { name: "open its docs" })
    expect(link.getAttribute("href")).toMatch(/^\/docs\/?$/)
  })
})

import { expect, test } from "@playwright/test"

import { siteConfig } from "../src/config/site"
import { DOCS_SEARCH_ROUTE, docsSearchFile, LATEST_DOCS } from "../src/lib/docs/config"

// `npm run dev` compiles /docs and each page's markdown on first visit, so the
// pages these tests open are requested once up front. A click while a page
// hydrates is lost, so clicks that navigate or open a dialog are retried.
const WARM_UP = [
  "/docs/",
  siteConfig.quickstart,
  "/docs/features/dsl/",
  "/docs/reference/glossary/",
  `${DOCS_SEARCH_ROUTE}/${docsSearchFile(LATEST_DOCS)}`,
]
const FIRST_COMPILE = { timeout: 30_000 }
const RETRY = { timeout: 5_000 }

test.describe.configure({ timeout: 90_000 })

test.beforeAll(async ({ request }) => {
  test.setTimeout(120_000)
  for (const path of WARM_UP) expect((await request.get(path)).ok()).toBe(true)
})

test("the header's Docs link opens the docs home", async ({ page }) => {
  await page.goto("/")
  await expect(async () => {
    await page.getByRole("banner").getByRole("link", { name: "Docs" }).click()
    await expect(page).toHaveURL(/\/docs\/$/, RETRY)
  }).toPass(FIRST_COMPILE)
  await expect(page.getByRole("heading", { level: 1, name: "Polyris docs" })).toBeVisible(
    FIRST_COMPILE,
  )
})

test("the docs home lists every section's pages as cards", async ({ page }) => {
  await page.goto("/docs/")
  // A section named by more than one word is a named region too.
  await expect(page.getByRole("region", { name: "Getting started" })).toBeVisible(FIRST_COMPILE)
  const features = page.getByRole("region", { name: "Features" })
  // A card shows the page's title, then its description. polyris may reword a
  // description in any release, so this checks that there is one, not its words.
  await expect(features.getByRole("link", { name: /^Python DSL reference\s+\S/ })).toBeVisible(
    FIRST_COMPILE,
  )
})

test("the quickstart link leads to the quickstart page", async ({ page }) => {
  await page.goto(siteConfig.quickstart)
  await expect(page.getByRole("heading", { level: 1, name: /Quickstart/ })).toBeVisible()
  // Only an older version is closed to search engines.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow")
})

test("the sidebar opens a page and links between pages work", async ({ page }) => {
  await page.goto("/docs/")
  await expect(async () => {
    await page.locator("#nd-sidebar").getByRole("link", { name: "Python DSL reference" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Python DSL reference" })).toBeVisible(
      RETRY,
    )
  }).toPass(FIRST_COMPILE)

  await expect(async () => {
    // DSL.md links "[GLOSSARY.md](...)": the link reads as the page's title here.
    await page
      .locator("article")
      .getByRole("link", { name: "Glossary", exact: true })
      .first()
      .click()
    await expect(page.getByRole("heading", { level: 1, name: "Glossary" })).toBeVisible(RETRY)
  }).toPass(FIRST_COMPILE)
})

test("search finds a page", async ({ page }) => {
  await page.goto("/docs/")
  const dialog = page.getByRole("dialog", { name: "Search" })
  await expect(async () => {
    await page
      .locator("#nd-subnav")
      .getByRole("button", { name: /search/i })
      .click()
    await expect(dialog).toBeVisible(RETRY)
  }).toPass(FIRST_COMPILE)
  await dialog.getByRole("combobox", { name: "Search" }).fill("trigger rule")
  await expect(dialog.getByText("Glossary").first()).toBeVisible(FIRST_COMPILE)
})

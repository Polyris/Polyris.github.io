import { expect, type Page, test } from "@playwright/test"

import { siteConfig } from "../src/config/site"
import {
  DOCS_ROUTE,
  DOCS_SEARCH_ROUTE,
  DOCS_VERSIONS,
  docsSearchFile,
  docsVersionLabel,
  LATEST_DOCS,
} from "../src/lib/docs/config"

// The version menu, on the latest docs and the version before them. Without an older
// version there is no menu; ci.yml adds one for these tests.
const OLDER = DOCS_VERSIONS[1]
test.skip(OLDER === undefined, "polyris-docs.json has no older version")

// As in docs.spec.ts: the dev server compiles a page on its first visit, and a click
// while a page hydrates is lost.
const FIRST_COMPILE = { timeout: 30_000 }
const RETRY = { timeout: 5_000 }

test.describe.configure({ timeout: 90_000 })

const quickstartOf = (route: string) => siteConfig.quickstart.replace(DOCS_ROUTE, route)

test.beforeAll(async ({ request }) => {
  test.setTimeout(120_000)
  for (const version of [LATEST_DOCS, OLDER]) {
    const index = `${DOCS_SEARCH_ROUTE}/${docsSearchFile(version)}`
    for (const path of [quickstartOf(version.route), index]) {
      expect((await request.get(path)).ok()).toBe(true)
    }
  }
})

async function chooseOlderVersion(page: Page) {
  const sidebar = page.locator("#nd-sidebar")
  const menu = page.getByRole("dialog")
  await expect(async () => {
    await sidebar.getByRole("button", { name: docsVersionLabel(LATEST_DOCS) }).click(RETRY)
    await menu.getByRole("link", { name: docsVersionLabel(OLDER), exact: true }).click(RETRY)
    await expect(page).toHaveURL(quickstartOf(OLDER.route), RETRY)
  }).toPass(FIRST_COMPILE)
}

test("the version menu opens the same page, which leads back to the latest", async ({ page }) => {
  const article = page.locator("article")
  await page.goto(siteConfig.quickstart)
  await chooseOlderVersion(page)
  await expect(article.getByRole("heading", { level: 1, name: /Quickstart/ })).toBeVisible()
  await expect(article.getByText(`These docs are for Polyris ${OLDER.name}`)).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow")

  await expect(async () => {
    await article.getByRole("link", { name: "open this page in its docs" }).click(RETRY)
    await expect(page).toHaveURL(siteConfig.quickstart, RETRY)
  }).toPass(FIRST_COMPILE)
})

test("search finds the pages of the version being read", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: "Search" })
  const search = async (text: string) => {
    await expect(async () => {
      await page
        .locator("#nd-subnav")
        .getByRole("button", { name: /search/i })
        .click(RETRY)
      await expect(dialog).toBeVisible(RETRY)
    }).toPass(FIRST_COMPILE)
    await dialog.getByRole("combobox", { name: "Search" }).fill(text)
    await expect(dialog.getByText("Glossary").first()).toBeVisible(FIRST_COMPILE)
  }

  // The older version's index comes late, as on a slow connection. Until it does, the
  // dialog must not offer what the search before found in the latest version.
  await page.route(`**${DOCS_SEARCH_ROUTE}/${docsSearchFile(OLDER)}`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2_000))
    await route.continue()
  })

  await page.goto(siteConfig.quickstart)
  await search("trigger rule")
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()

  await chooseOlderVersion(page)
  await search("trigger rule")
  await dialog.getByText("Glossary").first().click()
  await expect(page.getByRole("heading", { level: 1, name: "Glossary" })).toBeVisible(FIRST_COMPILE)
  await expect(page).toHaveURL((url) => url.pathname.startsWith(`${OLDER.route}/`))
})

test("each version's search index holds only its own pages", async ({ request }) => {
  // The index has page URLs without the final slash.
  const quickstartIn = (index: string, route: string) =>
    index.includes(`"${quickstartOf(route).slice(0, -1)}"`)

  for (const [version, other] of [
    [LATEST_DOCS, OLDER],
    [OLDER, LATEST_DOCS],
  ]) {
    const response = await request.get(`${DOCS_SEARCH_ROUTE}/${docsSearchFile(version)}`)
    const index = await response.text()
    expect(quickstartIn(index, version.route)).toBe(true)
    expect(quickstartIn(index, other.route)).toBe(false)
  }
})

test("the sitemap lists the latest docs only", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text()
  expect(sitemap).toContain(`${siteConfig.url}${siteConfig.quickstart}`)
  expect(sitemap).not.toContain(`${siteConfig.url}${OLDER.route}/`)
})

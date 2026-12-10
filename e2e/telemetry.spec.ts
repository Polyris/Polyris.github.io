import { expect, test } from "@playwright/test"

import { siteConfig } from "../src/config/site"

// Every polyris release prints https://polyris.io/telemetry with its telemetry notice.
test("/telemetry leads to the telemetry docs", async ({ page }) => {
  await page.route(`${siteConfig.telemetry}*`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Telemetry docs</h1>" }),
  )
  await page.goto("/telemetry") // as polyris prints it, without the trailing slash
  await expect(page).toHaveURL(siteConfig.telemetry)
  await expect(page.getByRole("heading", { name: "Telemetry docs" })).toBeVisible()
})

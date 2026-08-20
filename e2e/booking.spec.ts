import { expect, test, type Page } from "@playwright/test";

// Clerk development instances hydrate on the canonical localhost origin. The
// server can still be health-checked at 127.0.0.1 by Playwright's webServer.
const appUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

async function submitPublicSearch(page: Page) {
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/flights/search",
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: /Search flights/i }).click();
  const response = await responsePromise;
  const failureBody = response.ok() ? "" : await response.text();
  expect(
    response.ok(),
    `Flight search returned HTTP ${response.status()}${failureBody ? `: ${failureBody}` : ""}`,
  ).toBe(true);
}

test("desktop and mobile booking desk smoke", async ({ page }, testInfo) => {
  await page.goto(appUrl);
  await expect(page).toHaveTitle(/AeroDesk/);
  await expect(page.getByRole("heading", { name: /Booking, with a human altitude/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Build your itinerary" })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(3);
  expect(await page.getByRole("tab").allTextContents()).toEqual(expect.arrayContaining([expect.stringContaining("First Class"), expect.stringContaining("Business"), expect.stringContaining("Economy")]));
  const metrics = await page.evaluate(() => ({ width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width);
  if (testInfo.project.name === "mobile-safari") {
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    await expect(page.locator(".desktop-nav")).toBeHidden();
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
    await page.getByRole("button", { name: "Close menu" }).click();
  } else await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Next departures, ready when you are." })).toBeVisible();
  const conciergeTrigger = page.getByRole("button", { name: "Open AI flight concierge" });
  await expect(conciergeTrigger).toBeVisible();
  await conciergeTrigger.click();
  const conciergeDialog = page.getByRole("dialog", { name: "Flight concierge" });
  await expect(conciergeDialog).toBeVisible();
  await expect(page.getByText("Sign in to use the Pro concierge.")).toBeVisible();
  await expect(page.locator(".ui-dialog-overlay")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(conciergeDialog).toBeHidden();
  await expect(conciergeTrigger).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath("booking-desk.png"), fullPage: true });
});

test("public round-trip search renders seven flexible dates", async ({ page }) => {
  await page.goto(appUrl);
  await submitPublicSearch(page);
  await expect(page.getByRole("heading", { name: /Outbound to CDG/i })).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.locator(".flex-date")).toHaveCount(7);
  await expect(page.locator(".flight-card").first()).toBeVisible();
  await expect.poll(async () => page.locator(".flex-date-active").evaluate((active) => {
    const strip = active.parentElement;
    if (!strip) return false;
    const activeBox = active.getBoundingClientRect();
    const stripBox = strip.getBoundingClientRect();
    return activeBox.left >= stripBox.left - 1 && activeBox.right <= stripBox.right + 1;
  })).toBe(true);
  await page.getByRole("button", { name: "Next day" }).click();
  await expect(page.locator(".flex-date-active")).toHaveCount(1);
  await expect(page.locator(".flex-date")).toHaveCount(7);
});

test("same-day return is accepted by the public search", async ({ page }) => {
  await page.goto(appUrl);
  const departure = await page.locator("#depart-date").inputValue();
  await page.locator("#return-date").fill(departure);
  await submitPublicSearch(page);
  await expect(page.getByRole("heading", { name: /Outbound to CDG/i })).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText("Choose a return date on or after your departure date.")).toHaveCount(0);
});

test("standalone aircraft demo is removed from navigation and routing", async ({ page }) => {
  await page.goto(appUrl);
  await expect(page.getByRole("link", { name: "Cabins" })).toHaveCount(0);

  const response = await page.goto(`${appUrl}/aircraft`);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page could not be found." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cabins" })).toHaveCount(0);
});

test("concierge checkout handoff remains protected", async ({ page }) => {
  await page.goto(`${appUrl}/checkout?bookingId=e2e-unowned-hold`);
  await expect(page.getByRole("heading", { name: "Sign in to open this hold." })).toBeVisible();
  await expect(page.getByText("Only the Clerk account that approved the hold can see or confirm it.")).toBeVisible();
});

test("embedded Studio is reachable and isolated from the customer shell", async ({ page }) => {
  const response = await page.goto(`${appUrl}/studio`);

  expect(response?.ok()).toBe(true);
  await expect(page.locator("#sanity")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/i);
  await expect(page.locator(".site-shell")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toHaveCount(0);

  const manifest = await page.request.get(`${appUrl}/studio/static/create-manifest.json`);
  expect(manifest.ok()).toBe(true);
  expect(manifest.headers()["content-type"]).toContain("application/json");
});

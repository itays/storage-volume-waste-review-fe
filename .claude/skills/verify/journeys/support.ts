import {
  type APIRequestContext,
  test as base,
  expect,
  type Page,
  type TestInfo,
} from "@playwright/test"
import type { VolumeList } from "@/lib/volumes"

export { expect }

// Every journey fails on an uncaught page error.
export const test = base.extend<{ pageErrors: Error[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = []
      page.on("pageerror", (error) => errors.push(error))
      await use(errors)
      expect(errors, "uncaught page errors").toEqual([])
    },
    { auto: true },
  ],
})

export type Width = "laptop" | "phone"

export function width(testInfo: TestInfo): Width {
  return testInfo.project.name as Width
}

// The store is shared by every journey in one instance, so each project
// reviews its own volume and no two journeys ever review the same one.
export const REVIEW_TARGET = {
  laptop: { id: "vol-001", name: "analytics-scratch-01", tier: "Major" },
  phone: { id: "vol-002", name: "ml-training-cache", tier: "Major" },
} as const
export const API_REVIEW_TARGET = { id: "vol-012", name: "jenkins-agent-root" }

/** Screenshot to disk (next to the trace) and into the HTML report. */
export async function snap(page: Page, testInfo: TestInfo, name: string) {
  const path = testInfo.outputPath(`${name}.png`)
  await page.screenshot({ path, fullPage: true })
  await testInfo.attach(name, { path, contentType: "image/png" })
}

export async function settleAnimations(page: Page) {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished))
  )
}

export async function attachJson(
  testInfo: TestInfo,
  name: string,
  body: unknown
) {
  await testInfo.attach(name, {
    body: JSON.stringify(body, null, 2),
    contentType: "application/json",
  })
}

/** Server truth, read over HTTP the same way the UI reads it. */
export async function serverList(
  request: APIRequestContext,
  tier = "All"
): Promise<VolumeList> {
  const response = await request.get(`/api/volumes?tier=${tier}`)
  expect(response.status()).toBe(200)
  return response.json()
}

/**
 * Navigate and wait for hydration: the page server-renders skeletons and loads
 * volumes on the client, so controls clicked earlier are ignored. Settled means
 * the global counts, the load-error alert, or nothing else to wait for.
 */
export async function openApp(page: Page, path = "/") {
  await page.goto(path)
  await expect(
    globalCounts(page).or(
      page.getByRole("alert").filter({ hasText: "Volumes couldn't be loaded" })
    )
  ).toBeVisible({ timeout: 15_000 })
}

export function globalCounts(page: Page) {
  return page.getByText(/\d+ volumes? · \d+ needs? review/)
}

export function countsText(totals: VolumeList["totals"]) {
  const volumes = `${totals.volumes} ${totals.volumes === 1 ? "volume" : "volumes"}`
  const need = `${totals.needingReview} ${totals.needingReview === 1 ? "needs" : "need"}`
  return `${volumes} · ${need} review`
}

export function resultCount(page: Page, n: number) {
  return page.getByText(`${n} ${n === 1 ? "volume" : "volumes"}`, {
    exact: true,
  })
}

export function table(page: Page) {
  return page.getByRole("table", { name: "Storage volumes" })
}

export function volumeRow(page: Page, name: string) {
  return page.getByRole("row").filter({
    has: page.getByRole("button", { name, exact: true }),
  })
}

export async function chooseTier(page: Page, label: string) {
  await page.getByRole("combobox", { name: "Savings tier" }).click()
  await page.getByRole("option", { name: label, exact: true }).click()
}

export function drawer(page: Page, name: string) {
  return page.getByRole("dialog", { name })
}

/** Fails if the page itself scrolls sideways (the table may scroll inside its card). */
export async function expectNoPageHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.scrollingElement ?? document.documentElement
    return root.scrollWidth - root.clientWidth
  })
  expect(overflow, "page scrolls horizontally").toBeLessThanOrEqual(0)
}

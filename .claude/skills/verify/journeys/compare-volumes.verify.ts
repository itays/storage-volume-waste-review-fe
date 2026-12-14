import type { Page } from "@playwright/test"
import { displayName, formatUsd, identifyingName } from "@/lib/format"
import type { Volume } from "@/lib/volumes"
import {
  chooseTier,
  expect,
  expectNoPageHorizontalScroll,
  openApp,
  serverList,
  settleAnimations,
  snap,
  test,
  width,
} from "./support"

const PAIR = ["vol-006", "vol-003"] as const

const ROW_LABELS = [
  "Savings tier",
  "Estimated monthly savings",
  "Monthly cost",
  "Finding",
  "Volume type",
  "Size",
  "State",
  "Last attached (UTC)",
  "Region",
  "Owner",
  "Review",
  "Evidence",
]

function compareCheckbox(page: Page, volume: Volume) {
  return page.getByRole("checkbox", {
    name: `Select ${identifyingName(volume)} to compare`,
  })
}

function compareButton(page: Page) {
  return page.getByRole("button", { name: "Compare", exact: true })
}

test("compare two volumes side by side, each with its own tier, savings and evidence @normal", async ({
  page,
  request,
}, testInfo) => {
  const { volumes } = await serverList(request)
  const pair = PAIR.map((id) => {
    const volume = volumes.find((candidate) => candidate.id === id)
    if (!volume) throw new Error(`${id} missing from the server list`)
    return volume
  })
  const [first, second] = pair
  const third = volumes.find((volume) => !PAIR.some((id) => id === volume.id))
  if (!third) throw new Error("no third volume to disable")

  await openApp(page)
  await compareCheckbox(page, first).check()
  await expect(page.getByText("1 of 2 selected", { exact: true })).toBeVisible()
  await expect(compareButton(page)).toBeDisabled()
  await compareCheckbox(page, second).check()
  await expect(page.getByText("2 selected", { exact: true })).toBeVisible()
  await expect(compareCheckbox(page, third)).toBeDisabled()
  await expect(compareButton(page)).toBeEnabled()
  await settleAnimations(page)
  await snap(page, testInfo, "compare-bar")

  await compareButton(page).click()
  const sheet = page.getByRole("dialog", { name: "Compare volumes" })
  await expect(sheet).toBeVisible()
  await settleAnimations(page)

  const comparison = sheet.getByRole("table", { name: "Volume comparison" })
  const header = comparison.getByRole("row").first()
  for (const volume of pair) {
    await expect(
      header.getByText(displayName(volume), { exact: true })
    ).toBeVisible()
    await expect(header.getByText(volume.id, { exact: true })).toBeVisible()
  }
  await expect(comparison.getByRole("rowheader")).toHaveText(ROW_LABELS)

  const row = (label: string) =>
    comparison.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: label, exact: true }),
    })
  await expect(row("Savings tier").getByRole("cell")).toHaveText(
    pair.map((volume) => volume.tier)
  )
  await expect(row("Estimated monthly savings").getByRole("cell")).toHaveText(
    pair.map((volume) => formatUsd(volume.estimatedMonthlySavingsUsd))
  )
  await expect(row("Last attached (UTC)").getByRole("cell").nth(1)).toHaveText(
    "Not available"
  )
  const review = row("Review").getByRole("cell")
  await expect(review.nth(0).getByText("Evidence changed")).toBeVisible()
  await expect(review.nth(1).getByText("Evidence changed")).toHaveCount(0)
  const evidence = row("Evidence").getByRole("cell")
  for (const [index, volume] of pair.entries()) {
    await expect(evidence.nth(index).getByRole("listitem")).toHaveText(
      volume.evidence.map((item) => new RegExp(`^${item.title}`))
    )
  }
  await snap(page, testInfo, "compare-sheet")

  const scroller = comparison.locator("..")
  const overflow = await scroller.evaluate(
    (el) => el.scrollWidth - el.clientWidth
  )
  expect(overflow, "comparison scrolls sideways").toBeLessThanOrEqual(0)
  if (width(testInfo) === "phone") {
    await expectNoPageHorizontalScroll(page)
    await scroller.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
    const top = await scroller.evaluate((el) => el.getBoundingClientRect().top)
    const headerBox = await header.boundingBox()
    expect(
      Math.abs((headerBox?.y ?? Number.POSITIVE_INFINITY) - top),
      "header stays pinned"
    ).toBeLessThanOrEqual(1)
    await expect(header.getByText(first.id, { exact: true })).toBeVisible()
    await snap(page, testInfo, "compare-sheet-scrolled")
  }

  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(compareButton(page)).toBeFocused()
  await expect(compareCheckbox(page, first)).toBeChecked()
  await expect(compareCheckbox(page, second)).toBeChecked()

  await chooseTier(page, first.tier)
  await expect(compareCheckbox(page, first)).not.toBeChecked()
  await expect(page.getByText("2 selected", { exact: true })).toHaveCount(0)
})

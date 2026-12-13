import { expect, type Page, test } from "@playwright/test"

test.describe.configure({ mode: "serial" })

function globalCounts(page: Page) {
  return page.getByText(/\d+ volumes? · \d+ needs? review/)
}

function volumeRow(page: Page, name: string) {
  return page.getByRole("row").filter({
    has: page.getByRole("button", { name, exact: true }),
  })
}

test("review a volume end to end", { tag: "@smoke" }, async ({ page }) => {
  const pageErrors: Error[] = []
  page.on("pageerror", (error) => pageErrors.push(error))

  await page.goto("/")
  await expect(page).toHaveTitle("Storage volume waste review")
  await expect(globalCounts(page)).toHaveText("12 volumes · 10 need review")
  await expect(page.getByText("12 volumes", { exact: true })).toBeVisible()
  await expect(page.getByRole("dialog")).toBeHidden()

  await page.getByRole("combobox", { name: "Savings tier" }).click()
  await page.getByRole("option", { name: "Major" }).click()
  await expect(page).toHaveURL(/tier=Major/)
  await expect(page.getByText("3 volumes", { exact: true })).toBeVisible()
  await expect(globalCounts(page)).toHaveText("12 volumes · 10 need review")

  const nameButton = page.getByRole("button", {
    name: "analytics-scratch-01",
    exact: true,
  })
  await nameButton.click()
  const drawer = page.getByRole("dialog", { name: "analytics-scratch-01" })
  await expect(drawer).toBeVisible()
  await expect(drawer.getByText("10 Nov 2025", { exact: true })).toBeVisible()

  await drawer.getByRole("button", { name: "Save review" }).click()
  const note = drawer.getByLabel("Review note")
  await expect(drawer.getByText("Enter a review note.")).toBeVisible()
  await expect(note).toHaveAttribute("aria-invalid", "true")
  await expect(drawer.getByText("Needs review")).toBeVisible()

  await note.fill("  Confirmed idle with Dana; safe to snapshot and delete.  ")
  await drawer.getByRole("button", { name: "Save review" }).click()
  await expect(drawer.getByText("Review saved.")).toBeVisible()
  await expect(
    drawer.getByText("Confirmed idle with Dana; safe to snapshot and delete.", {
      exact: true,
    })
  ).toBeVisible()
  await expect(drawer.getByLabel("Review note")).toHaveCount(0)
  await expect(drawer.getByText("Major", { exact: true })).toBeVisible()
  await expect(globalCounts(page)).toHaveText("12 volumes · 9 need review")

  await page.keyboard.press("Escape")
  await expect(drawer).toBeHidden()
  await expect(nameButton).toBeFocused()
  await expect(
    volumeRow(page, "analytics-scratch-01").getByText("Reviewed")
  ).toBeVisible()

  await page.reload()
  await expect(page).toHaveURL(/tier=Major/)
  await expect(globalCounts(page)).toHaveText("12 volumes · 9 need review")
  await expect(
    volumeRow(page, "analytics-scratch-01").getByText("Reviewed")
  ).toBeVisible()
  await nameButton.click()
  await expect(
    drawer.getByText("Confirmed idle with Dana; safe to snapshot and delete.", {
      exact: true,
    })
  ).toBeVisible()
  await expect(drawer.getByRole("button", { name: "Save review" })).toHaveCount(
    0
  )

  expect(pageErrors).toEqual([])
})

test("closing the drawer discards an unsaved note and restores focus", async ({
  page,
}) => {
  await page.goto("/")
  const detailsButton = page.getByRole("button", {
    name: "View details for ml-training-cache",
  })
  await detailsButton.click()
  const drawer = page.getByRole("dialog", { name: "ml-training-cache" })
  await drawer.getByLabel("Review note").fill("Half-written thought")
  await expect(drawer.getByText("20 / 500 characters")).toBeVisible()

  await drawer.getByRole("button", { name: "Close" }).click()
  await expect(drawer).toBeHidden()
  await expect(detailsButton).toBeFocused()

  await detailsButton.press("Enter")
  await expect(drawer.getByLabel("Review note")).toHaveValue("")
})

test("a failed save keeps the note and allows a retry", async ({ page }) => {
  let failNextSave = true
  await page.route("**/api/volumes/vol-004/review", async (route) => {
    if (!failNextSave) return route.continue()
    failNextSave = false
    await new Promise((resolve) => setTimeout(resolve, 500))
    await route.fulfill({
      status: 500,
      json: {
        error: {
          code: "server_error",
          message: "The review could not be saved. Try again.",
        },
      },
    })
  })

  await page.goto("/?tier=Significant")
  await page
    .getByRole("button", { name: "orders-db-data", exact: true })
    .click()
  const drawer = page.getByRole("dialog", { name: "orders-db-data" })
  await drawer.getByLabel("Review note").fill("Owner agreed to shrink it.")

  await drawer.getByRole("button", { name: "Save review" }).click()
  await expect(
    drawer.getByRole("button", { name: "Saving review…" })
  ).toBeDisabled()
  await expect(drawer.getByText("Review not saved")).toBeVisible()
  await expect(drawer.getByLabel("Review note")).toHaveValue(
    "Owner agreed to shrink it."
  )
  await expect(drawer.getByText("Needs review")).toBeVisible()

  await drawer.getByRole("button", { name: "Save review" }).click()
  await expect(drawer.getByText("Review saved.")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(
    volumeRow(page, "orders-db-data").getByText("Reviewed")
  ).toBeVisible()
})

test("switching tiers never leaves the previous tier's rows actionable", async ({
  page,
}) => {
  await page.goto("/")
  await expect(page.getByText("12 volumes", { exact: true })).toBeVisible()

  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route("**/api/volumes?tier=Major", async (route) => {
    await released
    await route.continue()
  })

  await page.getByRole("combobox", { name: "Savings tier" }).click()
  await page.getByRole("option", { name: "Major" }).click()
  await expect(
    page.getByRole("button", { name: "legacy-app-root", exact: true })
  ).toHaveCount(0)
  await expect(page.getByText("12 volumes", { exact: true })).toHaveCount(0)

  release()
  await expect(page.getByText("3 volumes", { exact: true })).toBeVisible()
  await expect(
    page.getByRole("button", { name: "legacy-app-root", exact: true })
  ).toHaveCount(0)
})

test("history navigation never reopens a drawer the user did not reopen", async ({
  page,
}) => {
  await page.goto("/")
  await expect(page.getByText("12 volumes", { exact: true })).toBeVisible()
  await page.getByRole("combobox", { name: "Savings tier" }).click()
  await page.getByRole("option", { name: "Minor" }).click()
  await expect(page.getByText("2 volumes", { exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByText("12 volumes", { exact: true })).toBeVisible()

  await page
    .getByRole("button", { name: "ml-training-cache", exact: true })
    .click()
  const drawer = page.getByRole("dialog", { name: "ml-training-cache" })
  await expect(drawer).toBeVisible()

  await page.goForward()
  await expect(page.getByText("2 volumes", { exact: true })).toBeVisible()
  await expect(drawer).toBeHidden()

  await page.goBack()
  await expect(page.getByText("12 volumes", { exact: true })).toBeVisible()
  await expect(page.getByRole("dialog")).toBeHidden()
})

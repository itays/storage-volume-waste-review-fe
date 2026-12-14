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

test("record, change and clear a plan without touching the review", async ({
  page,
}) => {
  await page.goto("/?tier=Significant")
  await expect(globalCounts(page)).toBeVisible()
  const [counts] = await globalCounts(page).allTextContents()
  const row = volumeRow(page, "build-cache-eu")
  await expect(row.getByText("No plan recorded")).toBeVisible()

  const nameButton = page.getByRole("button", {
    name: "build-cache-eu",
    exact: true,
  })
  await nameButton.click()
  const drawer = page.getByRole("dialog", { name: "build-cache-eu" })
  const plan = drawer.getByRole("region", { name: "Planned action" })
  const save = plan.getByRole("button", { name: "Save plan" })
  await expect(plan.getByText("No plan recorded")).toBeVisible()

  await plan.getByRole("radio", { name: "Keep", exact: true }).click()
  await save.click()
  await expect(plan.getByText("Plan: Keep", { exact: true })).toBeVisible()

  await plan.getByRole("radio", { name: "Migrate to gp3", exact: true }).click()
  await save.click()
  await expect(
    plan.getByText("Plan: Migrate to gp3", { exact: true })
  ).toBeVisible()
  await expect(drawer.getByText("Needs review")).toBeVisible()
  await expect(drawer.getByText("Significant", { exact: true })).toBeVisible()
  await expect(globalCounts(page)).toHaveText(counts)

  await page.keyboard.press("Escape")
  await expect(row.getByText("Plan: Migrate to gp3")).toBeVisible()
  await expect(row.getByText("Needs review")).toBeVisible()

  await page.reload()
  await expect(row.getByText("Plan: Migrate to gp3")).toBeVisible()
  await nameButton.click()
  await expect(
    plan.getByRole("radio", { name: "Migrate to gp3", exact: true })
  ).toHaveAttribute("aria-checked", "true")

  await plan.getByRole("button", { name: "Clear plan" }).click()
  await expect(plan.getByText("Plan cleared.")).toBeVisible()
  await expect(plan.getByText("No plan recorded")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(row.getByText("No plan recorded")).toBeVisible()
  await expect(globalCounts(page)).toHaveText(counts)
})

test("a Delete plan asks first, and Cancel or Escape keeps the drawer open", async ({
  page,
}) => {
  await page.goto("/?tier=Minor")
  await page
    .getByRole("button", { name: "dev-sandbox-02", exact: true })
    .click()
  const drawer = page.getByRole("dialog", { name: "dev-sandbox-02" })
  const plan = drawer.getByRole("region", { name: "Planned action" })
  const save = plan.getByRole("button", { name: "Save plan" })
  const deleteRadio = plan.getByRole("radio", { name: "Delete", exact: true })
  const confirm = page.getByRole("alertdialog", {
    name: "Record Delete as the plan?",
  })

  await deleteRadio.click()
  await save.click()
  await expect(confirm).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(confirm).toBeHidden()
  await expect(drawer).toBeVisible()
  await expect(save).toBeFocused()
  await expect(deleteRadio).toHaveAttribute("aria-checked", "true")

  await save.click()
  await confirm.getByRole("button", { name: "Cancel" }).click()
  await expect(confirm).toBeHidden()
  await expect(drawer).toBeVisible()
  await expect(save).toBeFocused()
  await expect(plan.getByText("No plan recorded")).toBeVisible()

  await save.click()
  await confirm.getByRole("button", { name: "Record Delete plan" }).click()
  await expect(plan.getByText("Plan: Delete", { exact: true })).toBeVisible()
  await expect(save).toBeFocused()
  await expect(drawer.getByText("Needs review")).toBeVisible()
  await expect(drawer.getByText("Minor", { exact: true })).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(
    volumeRow(page, "dev-sandbox-02").getByText("Plan: Delete")
  ).toBeVisible()
})

test("flags only the volume whose evidence changed after its review", async ({
  page,
}) => {
  const name =
    "Finance Reconciliation Batch Staging Volume with Extended Retention and Multi-Region Replication Window"
  await page.goto("/")
  const flagged = page
    .getByRole("table", { name: "Storage volumes" })
    .getByRole("row")
    .filter({ hasText: "Evidence changed" })
  await expect(flagged).toHaveCount(1)
  await expect(flagged.getByText("Reviewed")).toBeVisible()

  await flagged.getByRole("button", { name, exact: true }).click()
  const drawer = page.getByRole("dialog", { name })
  await expect(drawer.getByText("Evidence changed since review")).toBeVisible()
  await expect(
    drawer.getByText("This does not change the savings tier.", {
      exact: false,
    })
  ).toBeVisible()
  const changed = drawer
    .getByRole("listitem")
    .filter({ hasText: "Changed since review" })
  await expect(changed).toHaveCount(1)
  await expect(changed.getByText("IOPS headroom")).toBeVisible()
  await expect(
    changed.getByText(
      "Provisioned 12,000 IOPS; peak observed over 30 days rose to 7,900.",
      { exact: true }
    )
  ).toBeVisible()
  await expect(
    changed.getByText(
      "At review: Provisioned 12,000 IOPS; peak observed over 30 days was 1,450.",
      { exact: true }
    )
  ).toBeVisible()
  await expect(drawer.getByText("Significant", { exact: true })).toBeVisible()
  await expect(drawer.getByText("Reviewed", { exact: true })).toBeVisible()
})

function compareCheckbox(page: Page, name: string) {
  return page.getByRole("checkbox", { name: `Select ${name} to compare` })
}

test("compare two volumes side by side with their own tiers and savings", async ({
  page,
}) => {
  await page.goto("/")
  await expect(page.getByText("12 volumes", { exact: true })).toBeVisible()
  const compare = page.getByRole("button", { name: "Compare", exact: true })

  await compareCheckbox(page, "logs-archive").check()
  await expect(page.getByText("1 of 2 selected", { exact: true })).toBeVisible()
  await expect(compare).toBeDisabled()

  await compareCheckbox(page, "orders-db-data").check()
  await expect(page.getByText("2 selected", { exact: true })).toBeVisible()
  await compare.click()

  const sheet = page.getByRole("dialog", { name: "Compare volumes" })
  const header = sheet.getByRole("row").first()
  await expect(header.getByText("logs-archive", { exact: true })).toBeVisible()
  await expect(
    header.getByText("orders-db-data", { exact: true })
  ).toBeVisible()
  const tier = sheet.getByRole("row", { name: /^Savings tier/ })
  await expect(tier.getByRole("cell")).toHaveText(["Moderate", "Significant"])
  const savings = sheet.getByRole("row", {
    name: /^Estimated monthly savings/,
  })
  await expect(savings.getByRole("cell")).toHaveText(["$110", "$64"])

  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(compare).toBeFocused()
  await expect(compareCheckbox(page, "logs-archive")).toBeChecked()
  await expect(compareCheckbox(page, "orders-db-data")).toBeChecked()
})

test("only two volumes can be selected, and Clear empties the selection", async ({
  page,
}) => {
  await page.goto("/")
  await compareCheckbox(page, "logs-archive").check()
  await compareCheckbox(page, "Unnamed volume vol-003").check()
  await expect(compareCheckbox(page, "staging-redis")).toBeDisabled()
  await expect(compareCheckbox(page, "logs-archive")).toBeEnabled()

  await page.getByRole("button", { name: "Clear", exact: true }).click()
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0)
  await expect(compareCheckbox(page, "Unnamed volume vol-003")).toBeFocused()
  await expect(compareCheckbox(page, "staging-redis")).toBeEnabled()
  await expect(
    page.getByRole("button", { name: "Compare", exact: true })
  ).toHaveCount(0)
})

test("changing the tier filter clears the selection", async ({ page }) => {
  await page.goto("/")
  await compareCheckbox(page, "analytics-scratch-01").check()
  await compareCheckbox(page, "ml-training-cache").check()
  await expect(page.getByText("2 selected", { exact: true })).toBeVisible()

  await page.getByRole("combobox", { name: "Savings tier" }).click()
  await page.getByRole("option", { name: "Major" }).click()
  await expect(page.getByText("3 volumes", { exact: true })).toBeVisible()
  await expect(compareCheckbox(page, "analytics-scratch-01")).not.toBeChecked()
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0)
  await expect(page.getByText("2 selected", { exact: true })).toHaveCount(0)
})

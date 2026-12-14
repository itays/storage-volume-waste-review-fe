import type { Page } from "@playwright/test"
import type { Volume } from "@/lib/volumes"
import {
  countsText,
  drawer,
  expect,
  expectNoPageHorizontalScroll,
  globalCounts,
  openApp,
  serverList,
  snap,
  test,
  volumeRow,
  width,
} from "./support"

const PLAN_TARGET = {
  laptop: { id: "vol-008", name: "logs-archive", tier: "Moderate" },
  phone: { id: "vol-010", name: "staging-redis", tier: "Moderate" },
} as const

const SEEDED = {
  id: "vol-006",
  name: "Finance Reconciliation Batch Staging Volume with Extended Retention and Multi-Region Replication Window",
}

function find(volumes: Volume[], id: string) {
  const volume = volumes.find((candidate) => candidate.id === id)
  if (!volume) throw new Error(`${id} missing from the server list`)
  return volume
}

async function settleAnimations(page: Page) {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished))
  )
}

function radio(page: Page, sheetName: string, action: string) {
  return drawer(page, sheetName).getByRole("radio", {
    name: action,
    exact: true,
  })
}

test("record, change and clear a plan; Delete asks first @normal", async ({
  page,
  request,
}, testInfo) => {
  const target = PLAN_TARGET[width(testInfo)]
  const before = await serverList(request)
  const volumeBefore = find(before.volumes, target.id)
  expect(volumeBefore.plannedAction, `${target.id} must have no plan`).toBe(
    null
  )
  expect(volumeBefore.reviewed).toBe(false)

  await openApp(page)
  const row = volumeRow(page, target.name)
  await expect(row.getByText("No plan recorded")).toBeVisible()
  await expect(row.getByText("Needs review", { exact: true })).toBeVisible()
  await expect(
    volumeRow(page, SEEDED.name).getByText("Plan: Resize")
  ).toBeVisible()
  await row.getByText("No plan recorded").scrollIntoViewIfNeeded()
  await snap(page, testInfo, "table-before")

  const opener = page.getByRole("button", { name: target.name, exact: true })
  await opener.click()
  const sheet = drawer(page, target.name)
  await expect(sheet).toBeVisible()
  const plan = sheet.getByRole("region", { name: "Planned action" })
  await expect(plan.getByText("No plan recorded")).toBeVisible()
  await expect(plan.getByText(/changes nothing in AWS/)).toBeVisible()
  const save = plan.getByRole("button", { name: "Save plan" })
  await save.scrollIntoViewIfNeeded()
  await snap(page, testInfo, "drawer-no-plan")

  await save.click()
  await expect(plan.getByText("Choose a planned action.")).toBeVisible()
  expect(
    find((await serverList(request)).volumes, target.id).plannedAction
  ).toBe(null)

  for (const action of ["Keep", "Resize", "Migrate to gp3"] as const) {
    await radio(page, target.name, action).click()
    await save.click()
    await expect(
      plan.getByText("Plan saved. Nothing changed in AWS.")
    ).toBeVisible()
    await expect(
      plan.getByText(`Plan: ${action}`, { exact: true })
    ).toBeVisible()
    const after = await serverList(request)
    expect(find(after.volumes, target.id)).toEqual({
      ...volumeBefore,
      plannedAction: action,
    })
    expect(after.totals).toEqual(before.totals)
    await snap(page, testInfo, `plan-saved-${action.replaceAll(" ", "-")}`)
  }
  await expect(sheet.getByText("Needs review", { exact: true })).toBeVisible()
  await expect(sheet.getByText(target.tier, { exact: true })).toBeVisible()

  const deleteRadio = radio(page, target.name, "Delete")
  await deleteRadio.click()
  await save.click()
  const confirm = page.getByRole("alertdialog", {
    name: "Record Delete as the plan?",
  })
  await expect(confirm).toBeVisible()
  await expect(
    confirm.getByText(
      "This records your intent only. The volume is not deleted and nothing changes in AWS. You can change the plan later."
    )
  ).toBeVisible()
  await settleAnimations(page)
  await snap(page, testInfo, "delete-confirm")

  await page.keyboard.press("Escape")
  await expect(confirm).toBeHidden()
  await expect(sheet).toBeVisible()
  await expect(save).toBeFocused()
  await expect(deleteRadio).toHaveAttribute("aria-checked", "true")

  await save.click()
  await expect(confirm).toBeVisible()
  await confirm.getByRole("button", { name: "Cancel" }).click()
  await expect(confirm).toBeHidden()
  await expect(sheet).toBeVisible()
  await expect(save).toBeFocused()
  await expect(deleteRadio).toHaveAttribute("aria-checked", "true")
  expect(
    find((await serverList(request)).volumes, target.id).plannedAction
  ).toBe("Migrate to gp3")
  await snap(page, testInfo, "delete-cancelled")

  await save.click()
  await confirm.getByRole("button", { name: "Record Delete plan" }).click()
  await expect(confirm).toBeHidden()
  await expect(plan.getByText("Plan: Delete", { exact: true })).toBeVisible()
  await expect(save).toBeFocused()
  const deleted = await serverList(request)
  expect(find(deleted.volumes, target.id)).toEqual({
    ...volumeBefore,
    plannedAction: "Delete",
  })
  expect(deleted.totals).toEqual(before.totals)
  await snap(page, testInfo, "plan-saved-Delete")

  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(opener).toBeFocused()
  await expect(row.getByText("Plan: Delete")).toBeVisible()
  await expect(row.getByText("Needs review", { exact: true })).toBeVisible()
  await expect(globalCounts(page)).toHaveText(countsText(before.totals))
  await row.getByText("Plan: Delete").scrollIntoViewIfNeeded()
  await snap(page, testInfo, "table-after-delete-plan")

  await page.reload()
  await expect(row.getByText("Plan: Delete")).toBeVisible()
  await opener.click()
  await expect(plan.getByText("Plan: Delete", { exact: true })).toBeVisible()
  await expect(deleteRadio).toHaveAttribute("aria-checked", "true")
  await snap(page, testInfo, "plan-after-reload")

  await plan.getByRole("button", { name: "Clear plan" }).click()
  await expect(plan.getByText("Plan cleared.")).toBeVisible()
  await expect(plan.getByText("No plan recorded")).toBeVisible()
  expect(
    find((await serverList(request)).volumes, target.id).plannedAction
  ).toBe(null)
  await snap(page, testInfo, "plan-cleared")

  await radio(page, target.name, "Keep").click()
  await save.click()
  await expect(plan.getByText("Plan: Keep", { exact: true })).toBeVisible()
  await sheet.getByLabel("Review note").fill("Plan first, then review")
  await sheet.getByRole("button", { name: "Save review" }).click()
  await expect(sheet.getByText(/^Review saved\./)).toBeVisible()
  await expect(plan.getByText("Plan: Keep", { exact: true })).toBeVisible()
  await radio(page, target.name, "Resize").click()
  await save.click()
  await expect(plan.getByText("Plan: Resize", { exact: true })).toBeVisible()
  const reviewed = await serverList(request)
  expect(find(reviewed.volumes, target.id)).toEqual({
    ...volumeBefore,
    reviewed: true,
    reviewNote: "Plan first, then review",
    plannedAction: "Resize",
  })
  expect(reviewed.totals).toEqual({
    volumes: before.totals.volumes,
    needingReview: before.totals.needingReview - 1,
  })
  await snap(page, testInfo, "reviewed-volume-plan-changed")

  await page.keyboard.press("Escape")
  await expect(row.getByText("Reviewed", { exact: true })).toBeVisible()
  await expect(row.getByText("Plan: Resize")).toBeVisible()
  await expectNoPageHorizontalScroll(page)
})

test("a failed plan save keeps the selection and changes nothing @save-error", async ({
  page,
  request,
}, testInfo) => {
  const target = PLAN_TARGET[width(testInfo)]
  const before = await serverList(request)

  await openApp(page)
  await page.getByRole("button", { name: target.name, exact: true }).click()
  const sheet = drawer(page, target.name)
  const plan = sheet.getByRole("region", { name: "Planned action" })
  const save = plan.getByRole("button", { name: "Save plan" })

  await radio(page, target.name, "Resize").click()
  await save.click()
  const alert = plan.getByRole("alert").filter({ hasText: "Plan not saved" })
  await expect(alert).toBeVisible()
  await expect(
    alert.getByText(/The plan could not be saved\. Try again\./)
  ).toBeVisible()
  await expect(radio(page, target.name, "Resize")).toHaveAttribute(
    "aria-checked",
    "true"
  )
  await expect(plan.getByText("No plan recorded")).toBeVisible()
  await expect(save).toBeEnabled()
  await save.scrollIntoViewIfNeeded()
  await snap(page, testInfo, "plan-save-error")

  await radio(page, target.name, "Delete").click()
  await expect(alert).toBeHidden()
  await save.click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Record Delete plan" })
    .click()
  await expect(alert).toBeVisible()
  await expect(radio(page, target.name, "Delete")).toHaveAttribute(
    "aria-checked",
    "true"
  )
  await expect(sheet).toBeVisible()
  await snap(page, testInfo, "plan-delete-save-error")

  expect(await serverList(request)).toEqual(before)
  await expect(globalCounts(page)).toHaveText(countsText(before.totals))
})

test("the plan choices lock while a save is pending @slow", async ({
  page,
}, testInfo) => {
  const target = PLAN_TARGET[width(testInfo)]

  await openApp(page)
  await page.getByRole("button", { name: target.name, exact: true }).click()
  const plan = drawer(page, target.name).getByRole("region", {
    name: "Planned action",
  })

  await radio(page, target.name, "Keep").click()
  await plan.getByRole("button", { name: "Save plan" }).click()
  await expect(plan.getByRole("button", { name: "Saving plan…" })).toBeVisible()
  await expect(radio(page, target.name, "Resize")).toBeDisabled()
  await snap(page, testInfo, "plan-pending-locked")

  await expect(plan.getByText("Plan: Keep")).toBeVisible()
  await expect(radio(page, target.name, "Resize")).toBeEnabled()
  await expect(radio(page, target.name, "Keep")).toHaveAttribute(
    "aria-checked",
    "true"
  )
})

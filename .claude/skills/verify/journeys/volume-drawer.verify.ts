import {
  drawer,
  expect,
  expectNoPageHorizontalScroll,
  openApp,
  serverList,
  snap,
  test,
  width,
} from "./support"

test("drawer shows facts and evidence, and Escape restores focus @normal", async ({
  page,
  request,
}, testInfo) => {
  const { volumes } = await serverList(request)
  const volume = volumes.find((v) => v.id === "vol-005")
  if (!volume) throw new Error("fixture vol-005 missing")

  await openApp(page)
  const opener = page.getByRole("button", {
    name: volume.name as string,
    exact: true,
  })
  await opener.click()
  const sheet = drawer(page, volume.name as string)
  await expect(sheet).toBeVisible()
  await expect(sheet.getByText(volume.findingSummary)).toBeVisible()
  await expect(sheet.getByText(volume.tier, { exact: true })).toBeVisible()
  for (const label of [
    "Region",
    "Owner",
    "Last attached",
    "Volume ID",
    "Volume type",
    "Size",
    "State",
    "Monthly cost",
    "Estimated savings",
  ]) {
    await expect(sheet.getByText(label, { exact: true })).toBeVisible()
  }
  await expect(sheet.getByText(volume.id, { exact: true })).toBeVisible()
  await expect(sheet.getByRole("heading", { name: "Evidence" })).toBeVisible()
  await expect(sheet.getByRole("listitem")).toHaveCount(volume.evidence.length)
  await expect(sheet.getByText("Needs review", { exact: true })).toBeVisible()
  await expect(sheet.getByLabel("Review note")).toBeVisible()
  await snap(page, testInfo, "drawer-open")

  if (width(testInfo) === "phone") {
    const box = await sheet.boundingBox()
    expect(box?.width).toBeGreaterThanOrEqual(388) // full width at 390px
    await expectNoPageHorizontalScroll(page)
  }

  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(opener).toBeFocused()
})

test("details button opens the drawer and Close returns focus to it @normal", async ({
  page,
}, testInfo) => {
  await openApp(page)
  const details = page.getByRole("button", {
    name: "View details for Unnamed volume vol-003",
  })
  await details.click()
  const sheet = drawer(page, "Unnamed volume")
  await expect(sheet).toBeVisible()
  await expect(sheet.getByText("Not available", { exact: true })).toBeVisible()
  await snap(page, testInfo, "drawer-unnamed")
  await sheet.getByRole("button", { name: "Close" }).click()
  await expect(sheet).toBeHidden()
  await expect(details).toBeFocused()
})

test("missing owner and an already-reviewed volume @normal", async ({
  page,
}, testInfo) => {
  await openApp(page, "/?tier=Minor")
  await page
    .getByRole("button", { name: "dev-sandbox-02", exact: true })
    .click()
  const sandbox = drawer(page, "dev-sandbox-02")
  await expect(
    sandbox.getByText("Unknown owner", { exact: true })
  ).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(sandbox).toBeHidden()

  // vol-006 arrives reviewed: saved note, no form.
  await openApp(page, "/?tier=Significant")
  await page
    .getByRole("button", { name: /^Finance Reconciliation Batch/ })
    .first()
    .click()
  const reviewed = page.getByRole("dialog", {
    name: /^Finance Reconciliation Batch/,
  })
  await expect(reviewed.getByText("Reviewed", { exact: true })).toBeVisible()
  await expect(reviewed.getByText("Saved note")).toBeVisible()
  await expect(
    reviewed.getByRole("button", { name: "Save review" })
  ).toHaveCount(0)
  await expect(reviewed.getByLabel("Review note")).toHaveCount(0)
  await snap(page, testInfo, "drawer-already-reviewed")
})

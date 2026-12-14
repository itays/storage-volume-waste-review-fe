import {
  drawer,
  expect,
  expectNoPageHorizontalScroll,
  openApp,
  serverList,
  snap,
  table,
  test,
  width,
} from "./support"

test("changed evidence is marked in the row and explained in the drawer @normal", async ({
  page,
  request,
}, testInfo) => {
  const { volumes } = await serverList(request)
  const changed = volumes.filter((v) => v.evidenceChanges.length > 0)
  expect(changed.map((v) => v.id)).toEqual(["vol-006"])
  const [volume] = changed
  const [change] = volume.evidenceChanges
  if (change?.kind !== "changed") throw new Error("vol-006 change missing")
  const current = volume.evidence.find((item) => item.title === change.title)
  if (!current) throw new Error("vol-006 changed item missing")

  await openApp(page)
  const flagged = table(page)
    .getByRole("row")
    .filter({ hasText: "Evidence changed" })
  await expect(flagged).toHaveCount(1)
  const opener = flagged.getByRole("button", {
    name: volume.name as string,
    exact: true,
  })
  await expect(flagged.getByText("Reviewed", { exact: true })).toBeVisible()
  await flagged.getByText("Evidence changed").scrollIntoViewIfNeeded()
  await snap(page, testInfo, "table-evidence-changed")

  await opener.click()
  const sheet = drawer(page, volume.name as string)
  await expect(sheet.getByText("Evidence changed since review")).toBeVisible()
  await expect(
    sheet.getByText("This does not change the savings tier.", { exact: false })
  ).toBeVisible()
  const item = sheet.getByRole("listitem").filter({ hasText: change.title })
  await expect(item.getByText("Changed since review")).toBeVisible()
  await expect(item.getByText(current.detail, { exact: true })).toBeVisible()
  await expect(
    item.getByText(`At review: ${change.detailAtReview}`, { exact: true })
  ).toBeVisible()
  await expect(sheet.getByText(volume.tier, { exact: true })).toBeVisible()
  await expect(sheet.getByText("Reviewed", { exact: true })).toBeVisible()
  await snap(page, testInfo, "drawer-evidence-changed")

  if (width(testInfo) === "phone") await expectNoPageHorizontalScroll(page)
})

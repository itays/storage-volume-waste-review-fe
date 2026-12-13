import {
  chooseTier,
  countsText,
  drawer,
  expect,
  globalCounts,
  openApp,
  REVIEW_TARGET,
  serverList,
  snap,
  test,
  volumeRow,
  width,
} from "./support"

test("save a review: validation, success, server state, reload @normal", async ({
  page,
  request,
}, testInfo) => {
  const target = REVIEW_TARGET[width(testInfo)]
  const before = await serverList(request)
  const volumeBefore = before.volumes.find((v) => v.id === target.id)
  expect(
    volumeBefore?.reviewed,
    `${target.id} must be unreviewed (fresh instance?)`
  ).toBe(false)

  await openApp(page)
  await chooseTier(page, target.tier)
  const opener = page.getByRole("button", { name: target.name, exact: true })
  await opener.click()
  const sheet = drawer(page, target.name)
  await expect(sheet).toBeVisible()

  // Empty note: server-side validation message, nothing saved.
  await sheet.getByRole("button", { name: "Save review" }).click()
  const note = sheet.getByLabel("Review note")
  await expect(sheet.getByText("Enter a review note.")).toBeVisible()
  await expect(note).toHaveAttribute("aria-invalid", "true")
  await snap(page, testInfo, "review-empty-note-error")
  expect((await serverList(request)).totals).toEqual(before.totals)

  const text = `Verified idle via ${testInfo.project.name} journey`
  await note.fill(`   ${text}   `)
  await expect(
    sheet.getByText(`${text.length + 6} / 500 characters`)
  ).toBeVisible()
  await sheet.getByRole("button", { name: "Save review" }).click()
  await expect(sheet.getByText(/^Review saved\./)).toBeVisible()
  await expect(sheet.getByText(text, { exact: true })).toBeVisible()
  await expect(sheet.getByLabel("Review note")).toHaveCount(0)
  await expect(sheet.getByText(target.tier, { exact: true })).toBeVisible()
  await snap(page, testInfo, "review-saved")

  // Side effect: the server stored the trimmed note and nothing else changed.
  const after = await serverList(request)
  const volumeAfter = after.volumes.find((v) => v.id === target.id)
  expect(volumeAfter).toEqual({
    ...volumeBefore,
    reviewed: true,
    reviewNote: text,
  })
  expect(after.totals).toEqual({
    volumes: before.totals.volumes,
    needingReview: before.totals.needingReview - 1,
  })
  await expect(globalCounts(page)).toHaveText(countsText(after.totals))

  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(opener).toBeFocused()
  await expect(volumeRow(page, target.name).getByText("Reviewed")).toBeVisible()

  await page.reload()
  await expect(page).toHaveURL(new RegExp(`tier=${target.tier}`))
  await expect(volumeRow(page, target.name).getByText("Reviewed")).toBeVisible()
  await opener.click()
  await expect(sheet.getByText(text, { exact: true })).toBeVisible()
  await expect(sheet.getByRole("button", { name: "Save review" })).toHaveCount(
    0
  )
  await snap(page, testInfo, "review-after-reload")
})

test("save failure keeps the note and changes nothing @save-error", async ({
  page,
  request,
}, testInfo) => {
  const target = REVIEW_TARGET[width(testInfo)]
  const before = await serverList(request)

  await openApp(page)
  await page.getByRole("button", { name: target.name, exact: true }).click()
  const sheet = drawer(page, target.name)
  const note = sheet.getByLabel("Review note")
  await note.fill("This save should fail")
  await sheet.getByRole("button", { name: "Save review" }).click()

  const alert = sheet.getByRole("alert").filter({ hasText: "Review not saved" })
  await expect(alert).toBeVisible()
  await expect(
    alert.getByText(/The review could not be saved\. Try again\./)
  ).toBeVisible()
  await expect(note).toHaveValue("This save should fail")
  await expect(sheet.getByText("Needs review", { exact: true })).toBeVisible()
  await expect(sheet.getByRole("button", { name: "Save review" })).toBeEnabled()
  await snap(page, testInfo, "save-error")

  expect(await serverList(request)).toEqual(before)
  await expect(globalCounts(page)).toHaveText(countsText(before.totals))
})

test("slow save shows a disabled pending button @slow", async ({
  page,
}, testInfo) => {
  const target = REVIEW_TARGET[width(testInfo)]
  await openApp(page)
  await page.getByRole("button", { name: target.name, exact: true }).click()
  const sheet = drawer(page, target.name)
  await sheet.getByLabel("Review note").fill("Slow save check")
  await sheet.getByRole("button", { name: "Save review" }).click()
  const pending = sheet.getByRole("button", { name: "Saving review…" })
  await expect(pending).toBeDisabled()
  await snap(page, testInfo, "slow-saving")
  await expect(sheet.getByText(/^Review saved\./)).toBeVisible({
    timeout: 10_000,
  })
  await snap(page, testInfo, "slow-saved")
})

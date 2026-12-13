import {
  countsText,
  expect,
  expectNoPageHorizontalScroll,
  globalCounts,
  openApp,
  resultCount,
  serverList,
  snap,
  table,
  test,
  volumeRow,
  width,
} from "./support"

test("table lists every volume and matches the server @normal", async ({
  page,
  request,
}, testInfo) => {
  const server = await serverList(request)
  await openApp(page)
  await expect(page).toHaveTitle("Storage volume waste review")
  await expect(globalCounts(page)).toHaveText(countsText(server.totals))
  await expect(resultCount(page, server.volumes.length)).toBeVisible()

  const grid = table(page)
  await expect(grid).toHaveAttribute("aria-busy", "false")
  for (const header of [
    "Volume",
    "Region",
    "Savings tier",
    "Finding",
    "Review status",
    "Details",
  ]) {
    await expect(grid.getByRole("columnheader", { name: header })).toHaveCount(
      1
    )
  }
  // header row + one row per volume
  await expect(grid.getByRole("row")).toHaveCount(server.volumes.length + 1)

  // Unnamed volumes show a placeholder plus their ID.
  const unnamed = page.getByRole("button", {
    name: "View details for Unnamed volume vol-003",
  })
  await expect(unnamed).toBeVisible()
  await expect(
    page.getByRole("row").filter({ has: unnamed }).getByText("vol-003")
  ).toBeVisible()

  // Review status per row mirrors the server.
  for (const volume of server.volumes.filter((v) => v.name)) {
    await expect(
      volumeRow(page, volume.name as string).getByText(
        volume.reviewed ? "Reviewed" : "Needs review",
        { exact: true }
      )
    ).toBeVisible()
  }
  await snap(page, testInfo, "table-all")

  if (width(testInfo) === "phone") {
    await expectNoPageHorizontalScroll(page)
    // The table keeps its min width and scrolls inside its own container.
    const inner = await grid.evaluate((el) => {
      const box = el.parentElement as HTMLElement
      return { scroll: box.scrollWidth, client: box.clientWidth }
    })
    expect(inner.scroll).toBeGreaterThan(inner.client)
  }
})

test("empty dataset shows the no-volumes state @empty", async ({
  page,
}, testInfo) => {
  await openApp(page)
  await expect(globalCounts(page)).toHaveText("0 volumes · 0 need review")
  await expect(page.getByText("No volumes to review")).toBeVisible()
  await expect(
    page.getByText(
      "There are no storage volumes with waste findings right now."
    )
  ).toBeVisible()
  await expect(table(page)).toHaveCount(0)
  await snap(page, testInfo, "empty-state")
  await expectNoPageHorizontalScroll(page)
})

test("load failure shows an error with a working retry @load-error", async ({
  page,
}, testInfo) => {
  const loads: number[] = []
  page.on("response", (response) => {
    if (response.url().includes("/api/volumes")) loads.push(response.status())
  })
  await openApp(page)
  const alert = page.getByRole("alert").filter({
    hasText: "Volumes couldn't be loaded",
  })
  // The client retries once before showing the error.
  await expect(alert).toBeVisible({ timeout: 15_000 })
  await expect(
    alert.getByText("Volumes could not be loaded. Try again.")
  ).toBeVisible()
  await expect(table(page)).toHaveCount(0)
  await snap(page, testInfo, "load-error")

  const before = loads.length
  await alert.getByRole("button", { name: "Retry" }).click()
  await expect.poll(() => loads.length).toBeGreaterThan(before)
  await expect(alert).toBeVisible({ timeout: 15_000 })
  expect(loads.every((status) => status === 500)).toBe(true)
  await snap(page, testInfo, "load-error-after-retry")
  await expectNoPageHorizontalScroll(page)
})

test("slow load shows skeletons, then rows @slow", async ({
  page,
}, testInfo) => {
  await page.goto("/") // not openApp: the loading state is what we want to see
  const grid = table(page)
  await expect(grid).toHaveAttribute("aria-busy", "true")
  await snap(page, testInfo, "slow-loading")
  await expect(grid).toHaveAttribute("aria-busy", "false", { timeout: 10_000 })
  await expect(resultCount(page, 12)).toBeVisible()
  await expect(globalCounts(page)).toHaveText(
    /^12 volumes · \d+ needs? review$/
  )
  await snap(page, testInfo, "slow-loaded")
})

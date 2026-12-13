import {
  chooseTier,
  countsText,
  expect,
  globalCounts,
  openApp,
  resultCount,
  serverList,
  snap,
  table,
  test,
} from "./support"

const TIER_COUNTS = { Major: 3, Significant: 4, Moderate: 3, Minor: 2 }

test("each tier filters rows, updates the URL and keeps global counts @normal", async ({
  page,
  request,
}, testInfo) => {
  const all = await serverList(request)
  await openApp(page)
  await expect(resultCount(page, all.volumes.length)).toBeVisible()

  for (const [tier, count] of Object.entries(TIER_COUNTS)) {
    await chooseTier(page, tier)
    await expect(page).toHaveURL(new RegExp(`[?&]tier=${tier}\\b`))
    await expect(resultCount(page, count)).toBeVisible()
    const rows = table(page).getByRole("row")
    await expect(rows).toHaveCount(count + 1)
    // Every visible row carries the chosen tier badge, and matches the server.
    const server = await serverList(request, tier)
    expect(server.volumes).toHaveLength(count)
    for (const volume of server.volumes) {
      const label = volume.name ?? `Unnamed volume ${volume.id}`
      await expect(
        page.getByRole("button", { name: `View details for ${label}` })
      ).toBeVisible()
    }
    await expect(table(page).getByText(tier, { exact: true })).toHaveCount(
      count
    )
    // Global counts describe every volume, whatever the filter.
    await expect(globalCounts(page)).toHaveText(countsText(all.totals))
    await snap(page, testInfo, `tier-${tier}`)
  }

  await chooseTier(page, "All tiers")
  await expect(page).not.toHaveURL(/tier=/)
  await expect(resultCount(page, all.volumes.length)).toBeVisible()
})

test("tier deep link and an unknown tier @normal", async ({ page }) => {
  await openApp(page, "/?tier=Moderate")
  await expect(resultCount(page, 3)).toBeVisible()
  await expect(page.getByRole("combobox", { name: "Savings tier" })).toHaveText(
    /Moderate/
  )

  await openApp(page, "/?tier=Bogus")
  await expect(resultCount(page, 12)).toBeVisible()
  await expect(page).not.toHaveURL(/tier=/)
})

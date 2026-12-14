import { describe, expect, it } from "vitest"
import { withUpdatedVolume } from "@/lib/volume-api"
import type { Volume } from "@/lib/volumes"
import { createVolumeStore } from "@/server/volume-store"

function volume(id: string) {
  const found = createVolumeStore()
    .listVolumes("All")
    .volumes.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`No fixture ${id}`)
  return found
}

function saved(result: { ok: true; volume: Volume } | { ok: false }) {
  if (!result.ok) throw new Error("save failed")
  return result.volume
}

function reviewedVol001() {
  return saved(createVolumeStore().reviewVolume("vol-001", { note: "Checked" }))
}

describe("withUpdatedVolume after a review", () => {
  it("replaces the row and drops the needing-review count", () => {
    const list = createVolumeStore().listVolumes("Major")
    const next = withUpdatedVolume(list, volume("vol-001"), reviewedVol001())

    expect(next.volumes[0]).toMatchObject({
      id: "vol-001",
      reviewed: true,
      reviewNote: "Checked",
    })
    expect(next.volumes.map((row) => row.id)).toEqual(
      list.volumes.map((row) => row.id)
    )
    expect(next.totals).toEqual({ volumes: 12, needingReview: 9 })
  })

  it("drops the global count in lists filtered to another tier", () => {
    const list = createVolumeStore().listVolumes("Minor")
    const next = withUpdatedVolume(list, volume("vol-001"), reviewedVol001())

    expect(next.volumes).toEqual(list.volumes)
    expect(next.totals).toEqual({ volumes: 12, needingReview: 9 })
  })

  it("does not count a volume twice when the list already shows it reviewed", () => {
    const store = createVolumeStore()
    store.reviewVolume("vol-001", { note: "Checked" })
    const list = store.listVolumes("All")

    expect(
      withUpdatedVolume(list, volume("vol-001"), reviewedVol001()).totals
        .needingReview
    ).toBe(9)
  })
})

describe("withUpdatedVolume after a plan change", () => {
  it("replaces the row and keeps the count for an unreviewed volume", () => {
    const list = createVolumeStore().listVolumes("Major")
    const planned = saved(
      createVolumeStore().setPlan("vol-001", { action: "Delete" })
    )
    const next = withUpdatedVolume(list, volume("vol-001"), planned)

    expect(next.volumes[0]).toMatchObject({
      id: "vol-001",
      reviewed: false,
      plannedAction: "Delete",
    })
    expect(next.totals).toEqual(list.totals)
  })

  it.each(["All", "Minor"] as const)(
    "keeps the count for a reviewed volume in the %s list",
    (tier) => {
      const list = createVolumeStore().listVolumes(tier)
      const planned = saved(
        createVolumeStore().setPlan("vol-006", { action: null })
      )

      expect(
        withUpdatedVolume(list, volume("vol-006"), planned).totals
      ).toEqual(list.totals)
    }
  )
})

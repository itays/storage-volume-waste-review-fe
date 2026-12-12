import { describe, expect, it } from "vitest"
import { withReviewedVolume } from "@/lib/volume-api"
import { createVolumeStore } from "@/server/volume-store"

function reviewedVolume() {
  const store = createVolumeStore()
  const result = store.reviewVolume("vol-001", { note: "Checked" })
  if (!result.ok) throw new Error(result.message)
  return result.volume
}

describe("withReviewedVolume", () => {
  it("replaces the row and drops the needing-review count", () => {
    const list = createVolumeStore().listVolumes("Major")
    const next = withReviewedVolume(list, reviewedVolume())

    expect(next.volumes[0]).toMatchObject({
      id: "vol-001",
      reviewed: true,
      reviewNote: "Checked",
    })
    expect(next.volumes.map((volume) => volume.id)).toEqual(
      list.volumes.map((volume) => volume.id)
    )
    expect(next.totals).toEqual({ volumes: 12, needingReview: 9 })
  })

  it("drops the global count in lists filtered to another tier", () => {
    const list = createVolumeStore().listVolumes("Minor")
    const next = withReviewedVolume(list, reviewedVolume())

    expect(next.volumes).toEqual(list.volumes)
    expect(next.totals).toEqual({ volumes: 12, needingReview: 9 })
  })

  it("does not count a volume twice when the list already shows it reviewed", () => {
    const store = createVolumeStore()
    store.reviewVolume("vol-001", { note: "Checked" })
    const list = store.listVolumes("All")

    expect(
      withReviewedVolume(list, reviewedVolume()).totals.needingReview
    ).toBe(9)
  })
})

import { beforeEach, describe, expect, it } from "vitest"
import { PLANNED_ACTIONS, TIERS, type Volume } from "@/lib/volumes"
import { createVolumeStore, type VolumeStore } from "@/server/volume-store"
import fixtures from "../../docs/volumes.json"

let store: VolumeStore

beforeEach(() => {
  store = createVolumeStore()
})

function tierCounts() {
  return TIERS.map((tier) => store.listVolumes(tier).volumes.length)
}

describe("listVolumes", () => {
  it("returns every volume in fixture order", () => {
    const { volumes } = store.listVolumes("All")
    expect(volumes.map((volume) => volume.id)).toEqual(
      fixtures.map((volume) => volume.id)
    )
  })

  it("reports global totals", () => {
    expect(store.listVolumes("All").totals).toEqual({
      volumes: 12,
      needingReview: 10,
    })
  })

  it("filters by tier while keeping global totals and fixture order", () => {
    const major = store.listVolumes("Major")
    expect(major.volumes.map((volume) => volume.id)).toEqual([
      "vol-001",
      "vol-002",
      "vol-003",
    ])
    expect(major.totals).toEqual({ volumes: 12, needingReview: 10 })
  })

  it("splits volumes 3/4/3/2 across Major, Significant, Moderate, Minor", () => {
    expect(tierCounts()).toEqual([3, 4, 3, 2])
  })

  it("returns copies that cannot change the store", () => {
    store.listVolumes("All").volumes[0].reviewed = true
    expect(store.listVolumes("All").totals.needingReview).toBe(10)
  })

  it("serves an empty dataset with zero totals", () => {
    expect(createVolumeStore([]).listVolumes("All")).toEqual({
      volumes: [],
      totals: { volumes: 0, needingReview: 0 },
    })
  })
})

describe("reviewVolume", () => {
  it("marks the volume reviewed with the trimmed note and changes nothing else", () => {
    const before = store.listVolumes("All").volumes[0] as Volume

    const result = store.reviewVolume("vol-001", {
      note: "  Confirmed idle with Dana.  ",
    })

    const expected = {
      ...before,
      reviewed: true,
      reviewNote: "Confirmed idle with Dana.",
    }
    expect(result).toEqual({ ok: true, volume: expected })
    expect(store.listVolumes("All").volumes[0]).toEqual(expected)
  })

  it("drops needing review to 9 and keeps tier counts", () => {
    store.reviewVolume("vol-001", { note: "Checked" })

    expect(store.listVolumes("All").totals).toEqual({
      volumes: 12,
      needingReview: 9,
    })
    expect(store.listVolumes("Minor").totals.needingReview).toBe(9)
    expect(tierCounts()).toEqual([3, 4, 3, 2])
  })

  it("accepts a note of exactly 500 characters after trimming", () => {
    const note = "a".repeat(500)
    const result = store.reviewVolume("vol-001", { note: ` ${note} ` })
    expect(result).toMatchObject({ ok: true, volume: { reviewNote: note } })
  })

  it.each([
    ["a missing note", {}, "Enter a review note."],
    ["a non-string note", { note: 42 }, "The review note must be text."],
    ["a blank note", { note: "   " }, "Enter a review note."],
    [
      "a note over 500 characters",
      { note: "a".repeat(501) },
      "Review notes can be at most 500 characters.",
    ],
    [
      "a body that is not an object",
      "Checked",
      "Send the review as a JSON object with a note.",
    ],
    ["a null body", null, "Send the review as a JSON object with a note."],
  ])("rejects %s as invalid_note", (_label, body, message) => {
    expect(store.reviewVolume("vol-001", body)).toEqual({
      ok: false,
      code: "invalid_note",
      message,
    })
    expect(store.listVolumes("All").totals.needingReview).toBe(10)
  })

  it("rejects an unknown volume ID", () => {
    expect(store.reviewVolume("vol-999", { note: "Checked" })).toMatchObject({
      ok: false,
      code: "volume_not_found",
    })
  })

  it("rejects a repeat review and keeps the first note", () => {
    store.reviewVolume("vol-001", { note: "First" })

    expect(store.reviewVolume("vol-001", { note: "Second" })).toMatchObject({
      ok: false,
      code: "already_reviewed",
    })
    expect(store.listVolumes("All").volumes[0].reviewNote).toBe("First")
  })

  it("rejects reviewing a volume that arrived already reviewed", () => {
    expect(store.reviewVolume("vol-006", { note: "Again" })).toMatchObject({
      ok: false,
      code: "already_reviewed",
    })
  })
})

describe("evidenceChanges", () => {
  const VOL_006_CHANGE = {
    kind: "changed",
    title: "IOPS headroom",
    detail:
      "Provisioned 12,000 IOPS; peak observed over 30 days rose to 7,900.",
    detailAtReview:
      "Provisioned 12,000 IOPS; peak observed over 30 days was 1,450.",
  }

  function changedVolumes(source = store) {
    return Object.fromEntries(
      source
        .listVolumes("All")
        .volumes.filter((volume) => volume.evidenceChanges.length > 0)
        .map((volume) => [volume.id, volume.evidenceChanges])
    )
  }

  function reviewedSeed(evidenceAtReview: Volume["evidence"]) {
    return [
      {
        ...fixtures[0],
        reviewed: true,
        reviewNote: "Checked",
        evidence: [
          { title: "Utilization", detail: "Peak 80% over 30 days." },
          { title: "Snapshots", detail: "Three daily snapshots." },
          { title: "Owner", detail: "Dana Levi" },
        ],
        evidenceAtReview,
      },
    ]
  }

  it("reports only vol-006, whose IOPS headroom changed after its review", () => {
    expect(changedVolumes()).toEqual({ "vol-006": [VOL_006_CHANGE] })
    expect(store.listVolumes("Significant").volumes).toContainEqual(
      expect.objectContaining({
        id: "vol-006",
        tier: "Significant",
        reviewed: true,
        estimatedMonthlySavingsUsd: 420,
      })
    )
  })

  it("reports no changes right after a fresh review", () => {
    const result = store.reviewVolume("vol-001", { note: "Checked" })

    expect(result).toMatchObject({ ok: true, volume: { evidenceChanges: [] } })
    expect(changedVolumes()).toEqual({ "vol-006": [VOL_006_CHANGE] })
  })

  it("keeps vol-006's change when its plan changes", () => {
    expect(store.setPlan("vol-006", { action: "Keep" })).toMatchObject({
      ok: true,
      volume: { evidenceChanges: [VOL_006_CHANGE] },
    })
  })

  it("lists changed and added items in current order, then removed items", () => {
    const seeded = createVolumeStore(
      reviewedSeed([
        { title: "Retention", detail: "Kept for 7 days." },
        { title: "Owner", detail: "Dana Levi" },
        { title: "Utilization", detail: "Peak 12% over 30 days." },
        { title: "Tags", detail: "No cost-center tag." },
      ])
    )

    expect(changedVolumes(seeded)).toEqual({
      "vol-001": [
        {
          kind: "changed",
          title: "Utilization",
          detail: "Peak 80% over 30 days.",
          detailAtReview: "Peak 12% over 30 days.",
        },
        { kind: "added", title: "Snapshots", detail: "Three daily snapshots." },
        {
          kind: "removed",
          title: "Retention",
          detailAtReview: "Kept for 7 days.",
        },
        {
          kind: "removed",
          title: "Tags",
          detailAtReview: "No cost-center tag.",
        },
      ],
    })
  })

  it("reports no changes when the evidence at review matches in another order", () => {
    const seeded = createVolumeStore(
      reviewedSeed([
        { title: "Owner", detail: "Dana Levi" },
        { title: "Snapshots", detail: "Three daily snapshots." },
        { title: "Utilization", detail: "Peak 80% over 30 days." },
      ])
    )

    expect(changedVolumes(seeded)).toEqual({})
  })

  it("treats a reviewed seed without evidenceAtReview as unchanged", () => {
    const { evidenceAtReview: _, ...seed } = reviewedSeed([])[0]

    expect(changedVolumes(createVolumeStore([seed]))).toEqual({})
  })

  it.each([
    ["a reviewed volume without a note", { reviewed: true, reviewNote: null }],
    [
      "an unreviewed volume with a note",
      { reviewed: false, reviewNote: "Stray note" },
    ],
    [
      "an unreviewed volume with evidence at review",
      { reviewed: false, reviewNote: null, evidenceAtReview: [] },
    ],
  ])("rejects a seed with %s", (_label, overrides) => {
    expect(() =>
      createVolumeStore([{ ...fixtures[0], ...overrides }])
    ).toThrow()
  })
})

describe("setPlan", () => {
  function plans() {
    return Object.fromEntries(
      store
        .listVolumes("All")
        .volumes.filter((volume) => volume.plannedAction !== null)
        .map((volume) => [volume.id, volume.plannedAction])
    )
  }

  it("seeds vol-006 with a Resize plan and every other volume with none", () => {
    expect(plans()).toEqual({ "vol-006": "Resize" })
  })

  it.each(PLANNED_ACTIONS)(
    "records %s on an unreviewed volume and changes nothing else",
    (action) => {
      const before = store.listVolumes("All")

      const result = store.setPlan("vol-001", { action })

      const expected = { ...before.volumes[0], plannedAction: action }
      expect(result).toEqual({ ok: true, volume: expected })
      const after = store.listVolumes("All")
      expect(after.volumes[0]).toEqual(expected)
      expect(after.volumes[0].reviewed).toBe(false)
      expect(after.totals).toEqual(before.totals)
    }
  )

  it("changes the plan of a reviewed volume and keeps its review", () => {
    const result = store.setPlan("vol-006", { action: "Delete" })

    expect(result).toMatchObject({
      ok: true,
      volume: {
        id: "vol-006",
        tier: "Significant",
        reviewed: true,
        reviewNote: expect.stringContaining("finance platform team"),
        plannedAction: "Delete",
      },
    })
  })

  it("clears the plan with a null action", () => {
    store.setPlan("vol-001", { action: "Keep" })

    expect(store.setPlan("vol-001", { action: null })).toMatchObject({
      ok: true,
      volume: { plannedAction: null },
    })
    expect(store.setPlan("vol-006", { action: null })).toMatchObject({
      ok: true,
      volume: { plannedAction: null },
    })
    expect(plans()).toEqual({})
  })

  it("converges to the same state when the same plan is sent twice", () => {
    const first = store.setPlan("vol-001", { action: "Resize" })
    const second = store.setPlan("vol-001", { action: "Resize" })

    expect(second).toEqual(first)
    expect(plans()).toEqual({ "vol-001": "Resize", "vol-006": "Resize" })
  })

  it("leaves a review possible after a plan is recorded", () => {
    store.setPlan("vol-001", { action: "Delete" })

    expect(store.reviewVolume("vol-001", { note: "Checked" })).toMatchObject({
      ok: true,
      volume: { reviewed: true, plannedAction: "Delete" },
    })
  })

  it.each([
    ["a missing action", {}],
    ["an unknown action", { action: "Destroy" }],
    ["a lowercase action", { action: "delete" }],
    ["a body that is not an object", "Delete"],
    ["a null body", null],
  ])("rejects %s as invalid_plan and keeps the plan", (_label, body) => {
    expect(store.setPlan("vol-006", body)).toEqual({
      ok: false,
      code: "invalid_plan",
      message:
        "Send the plan as a JSON object whose action is one of Keep, Resize, Migrate to gp3, Delete, or null to clear it.",
    })
    expect(plans()).toEqual({ "vol-006": "Resize" })
  })

  it("rejects an unknown volume ID", () => {
    expect(store.setPlan("vol-999", { action: "Keep" })).toMatchObject({
      ok: false,
      code: "volume_not_found",
    })
  })
})

import { describe, expect, it } from "vitest"
import { toggleCompared } from "@/lib/compare-selection"

describe("toggleCompared", () => {
  it("adds volumes in the order they are picked", () => {
    expect(toggleCompared(toggleCompared([], "vol-002"), "vol-001")).toEqual([
      "vol-002",
      "vol-001",
    ])
  })

  it("removes a picked volume and keeps the other", () => {
    expect(toggleCompared(["vol-001", "vol-002"], "vol-001")).toEqual([
      "vol-002",
    ])
    expect(toggleCompared(["vol-001", "vol-002"], "vol-002")).toEqual([
      "vol-001",
    ])
    expect(toggleCompared(["vol-001"], "vol-001")).toEqual([])
  })

  it("ignores a third volume", () => {
    const pair = ["vol-001", "vol-002"] as const
    expect(toggleCompared(pair, "vol-003")).toBe(pair)
  })
})

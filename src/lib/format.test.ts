import { describe, expect, it } from "vitest"
import {
  displayName,
  formatGiB,
  formatUsd,
  formatUtcDate,
  identifyingName,
} from "@/lib/format"

describe("formatUtcDate", () => {
  it("formats the UTC calendar day", () => {
    expect(formatUtcDate("2026-02-11T07:30:00Z")).toBe("11 Feb 2026")
  })

  it("does not shift late-UTC timestamps into the next day", () => {
    expect(formatUtcDate("2026-02-10T23:59:00Z")).toBe("10 Feb 2026")
  })

  it("uses three-letter month abbreviations", () => {
    expect(formatUtcDate("2026-09-03T00:00:00Z")).toBe("3 Sep 2026")
  })
})

describe("formatUsd", () => {
  it("drops cents at ten dollars and above", () => {
    expect(formatUsd(1480)).toBe("$1,480")
    expect(formatUsd(10)).toBe("$10")
  })

  it("keeps cents below ten dollars", () => {
    expect(formatUsd(0.64)).toBe("$0.64")
    expect(formatUsd(3)).toBe("$3.00")
  })
})

describe("formatGiB", () => {
  it("adds thousands separators", () => {
    expect(formatGiB(2048)).toBe("2,048 GiB")
  })
})

describe("displayName", () => {
  it("falls back for a missing name", () => {
    expect(displayName({ name: null })).toBe("Unnamed volume")
    expect(displayName({ name: "logs-archive" })).toBe("logs-archive")
  })
})

describe("identifyingName", () => {
  it("adds the ID when the name is missing", () => {
    expect(identifyingName({ id: "vol-003", name: null })).toBe(
      "Unnamed volume vol-003"
    )
    expect(identifyingName({ id: "vol-008", name: "logs-archive" })).toBe(
      "logs-archive"
    )
  })
})

import { z } from "zod"

export const TIERS = ["Major", "Significant", "Moderate", "Minor"] as const
export type Tier = (typeof TIERS)[number]

export const TIER_FILTERS = ["All", ...TIERS] as const
export type TierFilter = (typeof TIER_FILTERS)[number]
export const tierFilterSchema = z.enum(TIER_FILTERS)

export const REVIEW_NOTE_MAX_LENGTH = 500

export const PLANNED_ACTIONS = [
  "Keep",
  "Resize",
  "Migrate to gp3",
  "Delete",
] as const
export type PlannedAction = (typeof PLANNED_ACTIONS)[number]
export const plannedActionSchema = z.enum(PLANNED_ACTIONS)

export type Evidence = { title: string; detail: string }

export type EvidenceChange =
  | { kind: "added"; title: string; detail: string }
  | { kind: "changed"; title: string; detail: string; detailAtReview: string }
  | { kind: "removed"; title: string; detailAtReview: string }

export type Volume = {
  id: string
  name: string | null
  region: string
  tier: Tier
  findingSummary: string
  owner: string | null
  lastAttached: string | null
  volumeType: string
  sizeGiB: number
  state: string
  monthlyCostUsd: number
  estimatedMonthlySavingsUsd: number
  evidence: Evidence[]
  reviewed: boolean
  reviewNote: string | null
  plannedAction: PlannedAction | null
  evidenceChanges: EvidenceChange[]
}

export type VolumeList = {
  volumes: Volume[]
  totals: { volumes: number; needingReview: number }
}

export type ApiErrorCode =
  | "invalid_tier"
  | "invalid_json"
  | "invalid_note"
  | "invalid_plan"
  | "volume_not_found"
  | "already_reviewed"
  | "server_error"

export type ApiError = { error: { code: ApiErrorCode; message: string } }

import { z } from "zod"
import {
  type ApiErrorCode,
  type Evidence,
  type EvidenceChange,
  PLANNED_ACTIONS,
  plannedActionSchema,
  REVIEW_NOTE_MAX_LENGTH,
  TIERS,
  type TierFilter,
  type Volume,
  type VolumeList,
} from "@/lib/volumes"
import fixtures from "../../docs/volumes.json"

type StoredVolume = Omit<
  Volume,
  "reviewed" | "reviewNote" | "evidenceChanges"
> & {
  review: { note: string; evidence: Evidence[] } | null
}

const evidenceSchema = z.array(
  z.object({ title: z.string(), detail: z.string() })
)

const seedVolumeFields = {
  id: z.string(),
  name: z.string().nullable(),
  region: z.string(),
  tier: z.enum(TIERS),
  findingSummary: z.string(),
  owner: z.string().nullable(),
  lastAttached: z.iso.datetime().nullable(),
  volumeType: z.string(),
  sizeGiB: z.number(),
  state: z.string(),
  monthlyCostUsd: z.number(),
  estimatedMonthlySavingsUsd: z.number(),
  evidence: evidenceSchema,
  plannedAction: plannedActionSchema.nullable().default(null),
}

const seedVolumeSchema = z
  .discriminatedUnion("reviewed", [
    z.object({
      ...seedVolumeFields,
      reviewed: z.literal(true),
      reviewNote: z.string().min(1),
      evidenceAtReview: evidenceSchema.optional(),
    }),
    z.object({
      ...seedVolumeFields,
      reviewed: z.literal(false),
      reviewNote: z.null(),
      evidenceAtReview: z.never().optional(),
    }),
  ])
  .transform(
    ({ reviewed, reviewNote, evidenceAtReview, ...volume }): StoredVolume => ({
      ...volume,
      review: reviewed
        ? { note: reviewNote, evidence: evidenceAtReview ?? volume.evidence }
        : null,
    })
  )

function evidenceChanges(
  atReview: Evidence[],
  current: Evidence[]
): EvidenceChange[] {
  const detailsAtReview = new Map(
    atReview.map((item) => [item.title, item.detail])
  )
  const currentTitles = new Set(current.map((item) => item.title))
  return [
    ...current.flatMap((item): EvidenceChange[] => {
      const detailAtReview = detailsAtReview.get(item.title)
      if (detailAtReview === undefined) {
        return [{ kind: "added", ...item }]
      }
      return detailAtReview === item.detail
        ? []
        : [{ kind: "changed", ...item, detailAtReview }]
    }),
    ...atReview
      .filter((item) => !currentTitles.has(item.title))
      .map(
        (item): EvidenceChange => ({
          kind: "removed",
          title: item.title,
          detailAtReview: item.detail,
        })
      ),
  ]
}

function toVolume({ review, ...volume }: StoredVolume): Volume {
  return structuredClone({
    ...volume,
    reviewed: review !== null,
    reviewNote: review?.note ?? null,
    evidenceChanges: review
      ? evidenceChanges(review.evidence, volume.evidence)
      : [],
  })
}

const reviewBodySchema = z.object(
  {
    note: z
      .string({
        error: (issue) =>
          issue.input === undefined
            ? "Enter a review note."
            : "The review note must be text.",
      })
      .trim()
      .min(1, "Enter a review note.")
      .max(
        REVIEW_NOTE_MAX_LENGTH,
        `Review notes can be at most ${REVIEW_NOTE_MAX_LENGTH} characters.`
      ),
  },
  { error: "Send the review as a JSON object with a note." }
)

const INVALID_PLAN_MESSAGE = `Send the plan as a JSON object whose action is one of ${PLANNED_ACTIONS.join(", ")}, or null to clear it.`

const planBodySchema = z.object(
  { action: z.enum(PLANNED_ACTIONS, INVALID_PLAN_MESSAGE).nullable() },
  INVALID_PLAN_MESSAGE
)

export type ReviewErrorCode = Extract<
  ApiErrorCode,
  "invalid_note" | "volume_not_found" | "already_reviewed"
>

export type ReviewResult =
  | { ok: true; volume: Volume }
  | { ok: false; code: ReviewErrorCode; message: string }

export type PlanResult =
  | { ok: true; volume: Volume }
  | {
      ok: false
      code: Extract<ApiErrorCode, "invalid_plan" | "volume_not_found">
      message: string
    }

export type VolumeStore = ReturnType<typeof createVolumeStore>

export function createVolumeStore(seed: unknown = fixtures) {
  const volumes = z.array(seedVolumeSchema).parse(seed)

  function listVolumes(tier: TierFilter): VolumeList {
    return {
      volumes: volumes
        .filter((volume) => tier === "All" || volume.tier === tier)
        .map(toVolume),
      totals: {
        volumes: volumes.length,
        needingReview: volumes.filter((volume) => volume.review === null)
          .length,
      },
    }
  }

  function reviewVolume(id: string, body: unknown): ReviewResult {
    const volume = volumes.find((candidate) => candidate.id === id)
    if (!volume) {
      return {
        ok: false,
        code: "volume_not_found",
        message: `No volume with ID ${id} exists.`,
      }
    }
    if (volume.review) {
      return {
        ok: false,
        code: "already_reviewed",
        message: "This volume has already been reviewed.",
      }
    }
    const parsed = reviewBodySchema.safeParse(body)
    if (!parsed.success) {
      return {
        ok: false,
        code: "invalid_note",
        message: parsed.error.issues[0].message,
      }
    }
    volume.review = {
      note: parsed.data.note,
      evidence: structuredClone(volume.evidence),
    }
    return { ok: true, volume: toVolume(volume) }
  }

  function setPlan(id: string, body: unknown): PlanResult {
    const volume = volumes.find((candidate) => candidate.id === id)
    if (!volume) {
      return {
        ok: false,
        code: "volume_not_found",
        message: `No volume with ID ${id} exists.`,
      }
    }
    const parsed = planBodySchema.safeParse(body)
    if (!parsed.success) {
      return {
        ok: false,
        code: "invalid_plan",
        message: parsed.error.issues[0].message,
      }
    }
    volume.plannedAction = parsed.data.action
    return { ok: true, volume: toVolume(volume) }
  }

  return { listVolumes, reviewVolume, setPlan }
}

export const volumeStore = createVolumeStore()

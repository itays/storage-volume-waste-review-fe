import { CheckIcon, FileDiffIcon } from "lucide-react"
import type { PlannedAction } from "@/lib/volumes"

export function ReviewStatus({ reviewed }: { reviewed: boolean }) {
  return reviewed ? (
    <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
      <CheckIcon aria-hidden="true" className="size-4" />
      Reviewed
    </span>
  ) : (
    <span className="whitespace-nowrap text-muted-foreground">
      Needs review
    </span>
  )
}

export function EvidenceChangedStatus() {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
      <FileDiffIcon aria-hidden="true" className="size-3.5" />
      Evidence changed
    </span>
  )
}

export function PlanStatus({ action }: { action: PlannedAction | null }) {
  return action ? (
    <span>Plan: {action}</span>
  ) : (
    <span className="text-muted-foreground">No plan recorded</span>
  )
}

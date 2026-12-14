import { type ReactNode, type RefObject, useRef } from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  EvidenceChangedStatus,
  PlanStatus,
  ReviewStatus,
} from "@/components/waste-review/review-status"
import { TierBadge } from "@/components/waste-review/tier-badge"
import {
  EvidenceList,
  LastAttachedValue,
  OwnerValue,
  SavedNote,
} from "@/components/waste-review/volume-fields"
import { displayName, formatGiB, formatUsd } from "@/lib/format"
import type { Volume } from "@/lib/volumes"

const COMPARE_ROWS: {
  label: string
  render: (volume: Volume) => ReactNode
}[] = [
  {
    label: "Savings tier",
    render: (volume) => <TierBadge tier={volume.tier} />,
  },
  {
    label: "Estimated monthly savings",
    render: (volume) => formatUsd(volume.estimatedMonthlySavingsUsd),
  },
  {
    label: "Monthly cost",
    render: (volume) => formatUsd(volume.monthlyCostUsd),
  },
  { label: "Finding", render: (volume) => volume.findingSummary },
  { label: "Volume type", render: (volume) => volume.volumeType },
  { label: "Size", render: (volume) => formatGiB(volume.sizeGiB) },
  { label: "State", render: (volume) => volume.state },
  {
    label: "Last attached (UTC)",
    render: (volume) => (
      <LastAttachedValue lastAttached={volume.lastAttached} />
    ),
  },
  { label: "Region", render: (volume) => volume.region },
  { label: "Owner", render: (volume) => <OwnerValue owner={volume.owner} /> },
  {
    label: "Review",
    render: (volume) => (
      <div className="flex flex-col gap-1.5">
        <ReviewStatus reviewed={volume.reviewed} />
        {volume.evidenceChanges.length > 0 && <EvidenceChangedStatus />}
        <PlanStatus action={volume.plannedAction} />
        {volume.reviewNote && <SavedNote note={volume.reviewNote} />}
      </div>
    ),
  },
  { label: "Evidence", render: (volume) => <EvidenceList volume={volume} /> },
]

export function VolumeCompare({
  volumes,
  open,
  onOpenChange,
  returnFocusTo,
}: {
  volumes: readonly [Volume, Volume]
  open: boolean
  onOpenChange: (open: boolean) => void
  returnFocusTo: RefObject<HTMLElement | null>
}) {
  const popupRef = useRef<HTMLDivElement>(null)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        ref={popupRef}
        side="right"
        initialFocus={popupRef}
        finalFocus={returnFocusTo}
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl"
      >
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="text-xl font-semibold">
            Compare volumes
          </SheetTitle>
          <SheetDescription>
            Each volume keeps its own savings tier, evidence and estimated
            savings.
          </SheetDescription>
        </SheetHeader>
        <div className="@container min-h-0 flex-1 overflow-y-auto">
          <table
            aria-label="Volume comparison"
            className="grid grid-cols-2 gap-x-4 px-4 pb-4 text-left @xl:grid-cols-[10rem_1fr_1fr]"
          >
            <thead className="sticky -top-px z-10 col-span-full grid grid-cols-subgrid border-b bg-popover">
              <tr className="col-span-full grid grid-cols-subgrid py-3">
                <th className="font-normal @max-xl:sr-only">
                  <span className="sr-only">Detail</span>
                </th>
                {volumes.map((volume) => (
                  <th
                    key={volume.id}
                    scope="col"
                    className="flex min-w-0 flex-col gap-0.5 font-normal"
                  >
                    <span className="font-medium wrap-break-word">
                      {displayName(volume)}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {volume.id}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="col-span-full grid grid-cols-subgrid">
              {COMPARE_ROWS.map((row) => (
                <tr
                  key={row.label}
                  className="col-span-full grid grid-cols-subgrid gap-y-2 border-b py-3 last:border-b-0"
                >
                  <th
                    scope="row"
                    className="col-span-full font-normal text-muted-foreground @xl:col-span-1"
                  >
                    {row.label}
                  </th>
                  {volumes.map((volume) => (
                    <td key={volume.id} className="min-w-0 wrap-break-word">
                      {row.render(volume)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SheetContent>
    </Sheet>
  )
}

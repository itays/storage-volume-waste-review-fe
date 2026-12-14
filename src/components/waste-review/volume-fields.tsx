import type { ReactNode } from "react"
import { formatUtcDate } from "@/lib/format"
import type { EvidenceChange, Volume } from "@/lib/volumes"

export function Muted({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>
}

export function OwnerValue({ owner }: { owner: string | null }) {
  return owner ?? <Muted>Unknown owner</Muted>
}

export function LastAttachedValue({
  lastAttached,
}: {
  lastAttached: string | null
}) {
  return lastAttached ? (
    formatUtcDate(lastAttached)
  ) : (
    <Muted>Not available</Muted>
  )
}

export function SavedNote({ note }: { note: string }) {
  return (
    <figure className="flex flex-col gap-1 rounded-lg bg-muted p-3">
      <figcaption className="text-xs text-muted-foreground">
        Saved note
      </figcaption>
      <blockquote className="wrap-break-word whitespace-pre-wrap">
        {note}
      </blockquote>
    </figure>
  )
}

const CHANGE_MARKER = {
  added: "New since review",
  changed: "Changed since review",
  removed: "No longer reported",
} as const satisfies Record<EvidenceChange["kind"], string>

export function EvidenceList({
  volume,
}: {
  volume: Pick<Volume, "evidence" | "evidenceChanges">
}) {
  const changes = new Map(
    volume.evidenceChanges.map((change) => [change.title, change])
  )
  const removed = volume.evidenceChanges.filter(
    (change) => change.kind === "removed"
  )

  return (
    <ul className="flex flex-col gap-3">
      {volume.evidence.map((item) => {
        const change = changes.get(item.title)
        return (
          <EvidenceItem
            key={item.title}
            title={item.title}
            marker={change && CHANGE_MARKER[change.kind]}
            detail={item.detail}
            detailAtReview={
              change?.kind === "changed" ? change.detailAtReview : undefined
            }
          />
        )
      })}
      {removed.map((change) => (
        <EvidenceItem
          key={`removed-${change.title}`}
          title={change.title}
          marker={CHANGE_MARKER.removed}
          detailAtReview={change.detailAtReview}
        />
      ))}
    </ul>
  )
}

function EvidenceItem({
  title,
  marker,
  detail,
  detailAtReview,
}: {
  title: string
  marker?: string
  detail?: string
  detailAtReview?: string
}) {
  return (
    <li className="flex flex-col gap-1 rounded-lg border p-3 wrap-break-word">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{title}</span>
        {marker && <span className="text-xs font-medium">{marker}</span>}
      </span>
      {detail && <span className="text-muted-foreground">{detail}</span>}
      {detailAtReview && (
        <span className="text-xs text-muted-foreground">
          At review: {detailAtReview}
        </span>
      )}
    </li>
  )
}

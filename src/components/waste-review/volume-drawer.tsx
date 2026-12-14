import {
  type UseMutationResult,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query"
import { cn } from "cn"
import { CircleAlertIcon, FileDiffIcon } from "lucide-react"
import { type RefObject, useId, useRef, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { PlanSection } from "@/components/waste-review/plan-section"
import { ReviewStatus } from "@/components/waste-review/review-status"
import { TierBadge } from "@/components/waste-review/tier-badge"
import { displayName, formatGiB, formatUsd, formatUtcDate } from "@/lib/format"
import {
  ApiRequestError,
  saveReview,
  volumesQueryKey,
  withUpdatedVolume,
} from "@/lib/volume-api"
import {
  type EvidenceChange,
  REVIEW_NOTE_MAX_LENGTH,
  type Volume,
  type VolumeList,
} from "@/lib/volumes"

export function VolumeDrawer({
  volume,
  open,
  onOpenChange,
  returnFocusTo,
}: {
  volume: Volume | undefined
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
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        {volume && <VolumeDetails key={volume.id} volume={volume} />}
      </SheetContent>
    </Sheet>
  )
}

function VolumeDetails({ volume }: { volume: Volume }) {
  const [justSaved, setJustSaved] = useState(false)
  const review = useSaveReview(volume, () => setJustSaved(true))
  const reviewFormId = useId()

  return (
    <>
      <SheetHeader className="gap-2 border-b pr-12">
        <TierBadge tier={volume.tier} />
        <SheetTitle className="text-xl font-semibold wrap-break-word">
          {displayName(volume)}
        </SheetTitle>
        <SheetDescription>{volume.findingSummary}</SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
        <VolumeFacts volume={volume} />
        <EvidenceSection volume={volume} />
        {volume.reviewed ? (
          <section
            ref={justSaved ? focusOnMount : undefined}
            tabIndex={-1}
            aria-labelledby="review-heading"
            className="flex flex-col gap-3 outline-none"
          >
            <h3 id="review-heading" className="font-medium">
              Review
            </h3>
            <ReviewStatus reviewed />
            {justSaved && (
              <p role="status" className="text-muted-foreground">
                Review saved. The savings tier and evidence are unchanged.
              </p>
            )}
            {volume.reviewNote && (
              <figure className="flex flex-col gap-1 rounded-lg bg-muted p-3">
                <figcaption className="text-xs text-muted-foreground">
                  Saved note
                </figcaption>
                <blockquote className="wrap-break-word whitespace-pre-wrap">
                  {volume.reviewNote}
                </blockquote>
              </figure>
            )}
          </section>
        ) : (
          <ReviewForm id={reviewFormId} review={review} />
        )}
        <PlanSection volume={volume} />
      </div>
      {!volume.reviewed && (
        <ReviewFooter formId={reviewFormId} review={review} />
      )}
    </>
  )
}

function focusOnMount(node: HTMLElement | null) {
  node?.focus()
}

function scrollIntoViewOnMount(node: HTMLElement | null) {
  node?.scrollIntoView({ block: "nearest" })
}

function VolumeFacts({ volume }: { volume: Volume }) {
  return (
    <dl className="grid grid-cols-5 gap-x-4 gap-y-2">
      <Fact label="Region">{volume.region}</Fact>
      <Fact label="Owner">{volume.owner ?? <Muted>Unknown owner</Muted>}</Fact>
      <Fact label="Last attached">
        {volume.lastAttached ? (
          formatUtcDate(volume.lastAttached)
        ) : (
          <Muted>Not available</Muted>
        )}
      </Fact>
      <Fact label="Volume ID">
        <span className="font-mono">{volume.id}</span>
      </Fact>
      <Fact label="Volume type">{volume.volumeType}</Fact>
      <Fact label="Size">{formatGiB(volume.sizeGiB)}</Fact>
      <Fact label="State">{volume.state}</Fact>
      <Fact label="Monthly cost">
        {formatUsd(volume.monthlyCostUsd)} <Muted>per month</Muted>
      </Fact>
      <Fact label="Estimated savings">
        {formatUsd(volume.estimatedMonthlySavingsUsd)}{" "}
        <Muted>estimated, per month</Muted>
      </Fact>
    </dl>
  )
}

const CHANGE_MARKER = {
  added: "New since review",
  changed: "Changed since review",
  removed: "No longer reported",
} as const satisfies Record<EvidenceChange["kind"], string>

function EvidenceSection({ volume }: { volume: Volume }) {
  const changes = new Map(
    volume.evidenceChanges.map((change) => [change.title, change])
  )
  const removed = volume.evidenceChanges.filter(
    (change) => change.kind === "removed"
  )

  return (
    <section aria-labelledby="evidence-heading" className="flex flex-col gap-3">
      <h3 id="evidence-heading" className="font-medium">
        Evidence
      </h3>
      {volume.evidenceChanges.length > 0 && (
        <Alert role="note">
          <FileDiffIcon />
          <AlertTitle>Evidence changed since review</AlertTitle>
          <AlertDescription>
            Changed items show what you saw at review time. This does not change
            the savings tier.
          </AlertDescription>
        </Alert>
      )}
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
    </section>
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
    <li className="flex flex-col gap-1 rounded-lg border p-3">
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

function Fact({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="col-span-5 grid grid-cols-subgrid">
      <dt className="col-span-2 text-muted-foreground">{label}</dt>
      <dd className="col-span-3 wrap-break-word">{children}</dd>
    </div>
  )
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>
}

type ReviewMutation = UseMutationResult<Volume, Error, string>

function useSaveReview(volume: Volume, onSaved: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (note: string) => saveReview(volume.id, note),
    onSuccess: (reviewed) => {
      onSaved()
      queryClient.setQueriesData<VolumeList>(
        { queryKey: volumesQueryKey },
        (list) => list && withUpdatedVolume(list, volume, reviewed)
      )
      void queryClient.invalidateQueries({ queryKey: volumesQueryKey })
    },
    onError: (error) => {
      if (
        error instanceof ApiRequestError &&
        error.code === "already_reviewed"
      ) {
        void queryClient.invalidateQueries({ queryKey: volumesQueryKey })
      }
    },
  })
}

function invalidNoteMessage(error: Error | null) {
  return error instanceof ApiRequestError && error.code === "invalid_note"
    ? error.message
    : undefined
}

function ReviewForm({ id, review }: { id: string; review: ReviewMutation }) {
  const [note, setNote] = useState("")
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const noteId = useId()
  const countId = useId()
  const errorId = useId()

  const noteError = invalidNoteMessage(review.error)
  const overLimit = note.length > REVIEW_NOTE_MAX_LENGTH

  return (
    <section aria-labelledby="review-heading" className="flex flex-col gap-3">
      <h3 id="review-heading" className="font-medium">
        Review
      </h3>
      <ReviewStatus reviewed={false} />
      <form
        id={id}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (review.isPending) return
          review.mutate(note, {
            onError: (error) => {
              if (invalidNoteMessage(error)) noteRef.current?.focus()
            },
          })
        }}
      >
        <Field data-invalid={Boolean(noteError)}>
          <FieldLabel htmlFor={noteId}>Review note</FieldLabel>
          <Textarea
            ref={noteRef}
            id={noteId}
            rows={4}
            value={note}
            aria-invalid={Boolean(noteError)}
            aria-describedby={noteError ? `${errorId} ${countId}` : countId}
            placeholder="What did you check, and who did you talk to?"
            onChange={(event) => {
              setNote(event.target.value)
              if (noteError) review.reset()
            }}
          />
          <div className="flex items-start justify-between gap-3">
            <FieldError id={errorId} ref={scrollIntoViewOnMount}>
              {noteError}
            </FieldError>
            <FieldDescription
              id={countId}
              className={cn(
                "ml-auto shrink-0 tabular-nums",
                overLimit && "text-destructive"
              )}
            >
              {note.length} / {REVIEW_NOTE_MAX_LENGTH} characters
            </FieldDescription>
          </div>
        </Field>
      </form>
    </section>
  )
}

function ReviewFooter({
  formId,
  review,
}: {
  formId: string
  review: ReviewMutation
}) {
  const error =
    review.error instanceof ApiRequestError ? review.error : undefined
  const saveError =
    review.error && !invalidNoteMessage(review.error)
      ? (error?.message ?? "The review could not be saved. Try again.")
      : undefined

  return (
    <SheetFooter className="border-t">
      {saveError && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Review not saved</AlertTitle>
          <AlertDescription>
            {saveError} Your note is still here.
          </AlertDescription>
        </Alert>
      )}
      <Button
        type="submit"
        form={formId}
        size="lg"
        className="h-11"
        disabled={review.isPending}
      >
        {review.isPending ? (
          <>
            <Spinner aria-hidden="true" />
            Saving review…
          </>
        ) : (
          "Save review"
        )}
      </Button>
    </SheetFooter>
  )
}

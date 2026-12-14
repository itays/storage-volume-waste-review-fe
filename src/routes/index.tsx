import { useQuery } from "@tanstack/react-query"
import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { CircleAlertIcon, HardDriveIcon, SearchXIcon } from "lucide-react"
import { type Ref, useCallback, useId, useRef, useState } from "react"
import { z } from "zod"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardFooter, CardHeader } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { AppShell } from "@/components/waste-review/app-shell"
import { VolumeCompare } from "@/components/waste-review/volume-compare"
import { VolumeDrawer } from "@/components/waste-review/volume-drawer"
import {
  type OpenVolume,
  VolumeTable,
} from "@/components/waste-review/volume-table"
import { type CompareSelection, toggleCompared } from "@/lib/compare-selection"
import { pluralize } from "@/lib/format"
import { volumesQueryOptions } from "@/lib/volume-api"
import {
  TIER_FILTERS,
  type TierFilter,
  tierFilterSchema,
  type VolumeList,
} from "@/lib/volumes"

const searchSchema = z.object({
  tier: tierFilterSchema.default("All").catch("All"),
})

export const Route = createFileRoute("/")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ tier: "All" })] },
  component: WasteReviewPage,
})

const TIER_OPTIONS = TIER_FILTERS.map((value) => ({
  value,
  label: value === "All" ? "All tiers" : value,
}))

type DrawerState = { volumeId: string; open: boolean }

function WasteReviewPage() {
  const { tier } = Route.useSearch()
  const navigate = Route.useNavigate()
  const query = useQuery(volumesQueryOptions(tier))
  const [drawer, setDrawer] = useState<DrawerState>()
  const [compared, setCompared] = useState<CompareSelection>([])
  const [compareOpen, setCompareOpen] = useState(false)
  const [selectionTier, setSelectionTier] = useState(tier)
  if (selectionTier !== tier) {
    setSelectionTier(tier)
    setDrawer(undefined)
    setCompared([])
    setCompareOpen(false)
  }
  const openerRef = useRef<HTMLElement | null>(null)
  const compareButtonRef = useRef<HTMLButtonElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  const openVolume = useCallback<OpenVolume>((volume, opener) => {
    openerRef.current = opener
    setDrawer({ volumeId: volume.id, open: true })
  }, [])

  const toggleVolume = useCallback((id: string) => {
    setCompared((current) => toggleCompared(current, id))
  }, [])

  const selectedVolume = query.data?.volumes.find(
    (volume) => volume.id === drawer?.volumeId
  )
  const [first, second] = compared.map((id) =>
    query.data?.volumes.find((volume) => volume.id === id)
  )
  const comparedVolumes =
    first && second ? ([first, second] as const) : undefined

  return (
    <AppShell>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pt-8 pb-6 md:px-8">
        <div className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Storage volume waste review
          </h1>
          <p className="text-muted-foreground">
            Check the evidence behind each savings finding and record what you
            reviewed. Reviews never change anything in AWS.
          </p>
          <GlobalCounts totals={query.data?.totals} />
        </div>

        <Card ref={cardRef} className="min-h-96 flex-1 gap-0 pb-0">
          <CardHeader className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <TierSelect
              tier={tier}
              onChange={(next) =>
                navigate({ search: (prev) => ({ ...prev, tier: next }) })
              }
            />
            <p aria-live="polite" className="text-muted-foreground">
              {query.data &&
                `${query.data.volumes.length} ${pluralize(query.data.volumes.length, "volume", "volumes")}`}
            </p>
          </CardHeader>

          {query.isError ? (
            <div className="flex-1 border-t p-6">
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Volumes couldn't be loaded</AlertTitle>
                <AlertDescription>{query.error.message}</AlertDescription>
                <AlertAction>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={query.isFetching}
                    onClick={() => query.refetch()}
                  >
                    {query.isFetching && <Spinner aria-hidden="true" />}
                    Retry
                  </Button>
                </AlertAction>
              </Alert>
            </div>
          ) : query.data?.totals.volumes === 0 ? (
            <Empty className="border-t">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <HardDriveIcon />
                </EmptyMedia>
                <EmptyTitle>No volumes to review</EmptyTitle>
                <EmptyDescription>
                  There are no storage volumes with waste findings right now.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : query.data?.volumes.length === 0 ? (
            <Empty className="border-t">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchXIcon />
                </EmptyMedia>
                <EmptyTitle>No {tier} volumes</EmptyTitle>
                <EmptyDescription>
                  No volumes have this savings tier. Choose another tier.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <VolumeTable
                volumes={query.data?.volumes}
                onOpenVolume={openVolume}
                compared={compared}
                onToggleCompared={toggleVolume}
              />
              <CompareBar
                count={compared.length}
                compareRef={compareButtonRef}
                onCompare={() => setCompareOpen(true)}
                onClear={() => {
                  cardRef.current
                    ?.querySelector<HTMLElement>(
                      '[role="checkbox"][aria-checked="true"]'
                    )
                    ?.focus()
                  setCompared([])
                }}
              />
            </>
          )}

          <CardFooter className="border-t py-4 text-muted-foreground">
            Reviewing a volume keeps its savings tier and changes nothing in
            AWS.
          </CardFooter>
        </Card>
      </div>

      <VolumeDrawer
        volume={selectedVolume}
        open={Boolean(drawer?.open && selectedVolume)}
        onOpenChange={(open) =>
          setDrawer((current) => current && { ...current, open })
        }
        returnFocusTo={openerRef}
      />
      {comparedVolumes && (
        <VolumeCompare
          volumes={comparedVolumes}
          open={compareOpen}
          onOpenChange={setCompareOpen}
          returnFocusTo={compareButtonRef}
        />
      )}
    </AppShell>
  )
}

function GlobalCounts({
  totals,
}: {
  totals: VolumeList["totals"] | undefined
}) {
  if (!totals) {
    return (
      <div className="flex items-center gap-2" aria-hidden="true">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-28" />
      </div>
    )
  }
  return (
    <p>
      <strong className="font-semibold">{totals.volumes}</strong>{" "}
      {pluralize(totals.volumes, "volume", "volumes")} ·{" "}
      <strong className="font-semibold">{totals.needingReview}</strong>{" "}
      {pluralize(totals.needingReview, "needs", "need")} review
    </p>
  )
}

const COMPARE_STATUS = [
  { count: "", hint: "" },
  { count: "1 of 2 selected", hint: "Select one more volume to compare." },
  {
    count: "2 selected",
    hint: "Only two volumes can be compared. Uncheck one to choose another.",
  },
] as const satisfies Record<CompareSelection["length"], object>

function CompareBar({
  count,
  compareRef,
  onCompare,
  onClear,
}: {
  count: CompareSelection["length"]
  compareRef: Ref<HTMLButtonElement>
  onCompare: () => void
  onClear: () => void
}) {
  const status = COMPARE_STATUS[count]
  return (
    <div
      className={
        count > 0
          ? "flex flex-wrap items-center gap-x-4 gap-y-3 border-t bg-muted/40 px-4 py-3"
          : undefined
      }
    >
      <p
        aria-live="polite"
        className={count > 0 ? "mr-auto flex flex-col gap-0.5" : "sr-only"}
      >
        <span className="font-medium">{status.count}</span>
        <span className="text-muted-foreground">{status.hint}</span>
      </p>
      {count > 0 && (
        <div className="flex gap-2">
          <Button variant="outline" className="h-10" onClick={onClear}>
            Clear
          </Button>
          <Button
            ref={compareRef}
            className="h-10"
            disabled={count < 2}
            onClick={onCompare}
          >
            Compare
          </Button>
        </div>
      )}
    </div>
  )
}

function TierSelect({
  tier,
  onChange,
}: {
  tier: TierFilter
  onChange: (tier: TierFilter) => void
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-3">
      <Label htmlFor={id}>Savings tier</Label>
      <Select
        value={tier}
        items={TIER_OPTIONS}
        onValueChange={(value) => {
          if (value) onChange(value)
        }}
      >
        <SelectTrigger id={id} className="h-10 min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TIER_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

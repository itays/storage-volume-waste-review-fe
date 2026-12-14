import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import { cn } from "cn"
import { PanelRightOpenIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  EvidenceChangedStatus,
  PlanStatus,
  ReviewStatus,
} from "@/components/waste-review/review-status"
import { TierBadge } from "@/components/waste-review/tier-badge"
import type { CompareSelection } from "@/lib/compare-selection"
import { identifyingName } from "@/lib/format"
import type { Volume } from "@/lib/volumes"

const NO_VOLUMES: Volume[] = []

const FIT_TEXT =
  "block truncate @4xl:overflow-visible @4xl:whitespace-normal @4xl:wrap-break-word"

export type OpenVolume = (volume: Volume, opener: HTMLElement) => void

const features = tableFeatures({
  columnMeta: {} as { className: string },
  tableMeta: {} as {
    openVolume: OpenVolume
    compared: CompareSelection
    toggleCompared: (id: string) => void
  },
})

const helper = createColumnHelper<typeof features, Volume>()

const columns = helper.columns([
  helper.display({
    id: "compare",
    header: () => <span className="sr-only">Compare</span>,
    meta: { className: "w-[5%]" },
    cell: ({ row, table }) => {
      const volume = row.original
      const meta = table.options.meta
      const compared = meta?.compared ?? []
      const checked = compared.some((id) => id === volume.id)
      return (
        <Checkbox
          aria-label={`Select ${identifyingName(volume)} to compare`}
          checked={checked}
          disabled={!checked && compared.length === 2}
          onCheckedChange={() => meta?.toggleCompared(volume.id)}
        />
      )
    },
  }),
  helper.accessor("name", {
    header: "Volume",
    meta: { className: "w-[26%]" },
    cell: ({ row, table }) => {
      const volume = row.original
      return (
        <button
          type="button"
          className={cn(
            FIT_TEXT,
            "max-w-full rounded-sm text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          )}
          onClick={(event) =>
            table.options.meta?.openVolume(volume, event.currentTarget)
          }
        >
          {volume.name ?? (
            <>
              <span
                className={cn(FIT_TEXT, "font-normal text-muted-foreground")}
              >
                Unnamed volume
              </span>
              <span
                className={cn(
                  FIT_TEXT,
                  "font-mono text-xs font-normal text-muted-foreground"
                )}
              >
                {volume.id}
              </span>
            </>
          )}
        </button>
      )
    },
  }),
  helper.accessor("region", {
    header: "Region",
    meta: { className: "w-[12%]" },
    cell: ({ getValue }) => <span className={FIT_TEXT}>{getValue()}</span>,
  }),
  helper.accessor("tier", {
    header: "Savings tier",
    meta: { className: "w-[13%]" },
    cell: ({ getValue }) => <TierBadge tier={getValue()} />,
  }),
  helper.accessor("findingSummary", {
    header: "Finding",
    meta: { className: "w-[23%]" },
    cell: ({ getValue }) => <span className={FIT_TEXT}>{getValue()}</span>,
  }),
  helper.accessor("reviewed", {
    header: "Review status",
    meta: { className: "w-[14%]" },
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <ReviewStatus reviewed={row.original.reviewed} />
        {row.original.evidenceChanges.length > 0 && (
          <span className="text-xs">
            <EvidenceChangedStatus />
          </span>
        )}
        <span className="text-xs text-muted-foreground">
          <PlanStatus action={row.original.plannedAction} />
        </span>
      </div>
    ),
  }),
  helper.display({
    id: "details",
    header: () => <span className="sr-only">Details</span>,
    meta: { className: "w-[7%] text-right" },
    cell: ({ row, table }) => {
      const volume = row.original
      return (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`View details for ${identifyingName(volume)}`}
          onClick={(event) =>
            table.options.meta?.openVolume(volume, event.currentTarget)
          }
        >
          <PanelRightOpenIcon />
        </Button>
      )
    },
  }),
])

const SKELETON_ROW_IDS = Array.from(
  { length: 6 },
  (_, index) => `skeleton-${index}`
)

const HEAD_CLASS =
  "border-b px-3 text-xs font-medium whitespace-normal text-muted-foreground"
const CELL_CLASS = "px-3 py-3 align-middle whitespace-normal"

export function VolumeTable({
  volumes,
  onOpenVolume,
  compared,
  onToggleCompared,
}: {
  volumes: Volume[] | undefined
  onOpenVolume: OpenVolume
  compared: CompareSelection
  onToggleCompared: (id: string) => void
}) {
  const table = useTable({
    features,
    columns,
    data: volumes ?? NO_VOLUMES,
    getRowId: (volume) => volume.id,
    meta: {
      openVolume: onOpenVolume,
      compared,
      toggleCompared: onToggleCompared,
    },
  })
  const headers = table.getHeaderGroups()[0].headers

  return (
    <Table
      aria-label="Storage volumes"
      aria-busy={!volumes}
      containerClassName="@container min-h-0 flex-1 overflow-auto border-t"
      className="min-w-4xl table-fixed border-separate border-spacing-0"
    >
      <TableHeader className="sticky top-0 z-10 bg-card">
        <TableRow className="hover:bg-transparent">
          {headers.map((header) => (
            <TableHead
              key={header.id}
              className={cn(
                HEAD_CLASS,
                header.column.columnDef.meta?.className
              )}
            >
              <table.FlexRender header={header} />
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className="[&_td]:border-b [&_tr:last-child_td]:border-b-0">
        {volumes
          ? table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getAllCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn(
                      CELL_CLASS,
                      cell.column.columnDef.meta?.className
                    )}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))
          : SKELETON_ROW_IDS.map((rowId) => (
              <TableRow key={rowId}>
                {headers.map((header) => (
                  <TableCell key={header.id} className={CELL_CLASS}>
                    <Skeleton className="h-4 w-3/4" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
      </TableBody>
    </Table>
  )
}

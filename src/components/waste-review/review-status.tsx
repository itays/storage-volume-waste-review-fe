import { CheckIcon } from "lucide-react"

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

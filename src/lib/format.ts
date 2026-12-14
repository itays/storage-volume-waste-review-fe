import type { Volume } from "@/lib/volumes"

const utcDate = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

const wholeUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

const centsUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const integer = new Intl.NumberFormat("en-US")

export function formatUtcDate(iso: string): string {
  const parts = Object.fromEntries(
    utcDate.formatToParts(new Date(iso)).map((part) => [part.type, part.value])
  )
  return `${parts.day} ${parts.month} ${parts.year}`
}

export function formatUsd(amount: number): string {
  return (amount >= 10 ? wholeUsd : centsUsd).format(amount)
}

export function formatGiB(size: number): string {
  return `${integer.format(size)} GiB`
}

export function displayName(volume: Pick<Volume, "name">): string {
  return volume.name ?? "Unnamed volume"
}

export function identifyingName(volume: Pick<Volume, "id" | "name">): string {
  return volume.name ?? `Unnamed volume ${volume.id}`
}

export function pluralize(count: number, singular: string, plural: string) {
  return count === 1 ? singular : plural
}

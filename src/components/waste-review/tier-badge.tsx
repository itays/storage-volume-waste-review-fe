import { Badge } from "@/components/ui/badge"
import type { Tier } from "@/lib/volumes"

const TIER_VARIANT = {
  Major: "major",
  Significant: "significant",
  Moderate: "moderate",
  Minor: "minor",
} as const satisfies Record<Tier, string>

export function TierBadge({ tier }: { tier: Tier }) {
  return <Badge variant={TIER_VARIANT[tier]}>{tier}</Badge>
}

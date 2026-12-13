import { createFileRoute } from "@tanstack/react-router"
import { TIER_FILTERS, tierFilterSchema } from "@/lib/volumes"
import { apiError } from "@/server/api-response"
import { activeStore, demoFailure } from "@/server/demo-scenario"

export const Route = createFileRoute("/api/volumes")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const failure = await demoFailure("load")
        if (failure) return failure

        const tierParam = new URL(request.url).searchParams.get("tier")
        const tier = tierFilterSchema.safeParse(tierParam ?? "All")
        if (!tier.success) {
          return apiError(
            "invalid_tier",
            `Unknown savings tier "${tierParam}". Use one of: ${TIER_FILTERS.join(", ")}.`
          )
        }
        return Response.json(activeStore().listVolumes(tier.data))
      },
    },
  },
})

import { createFileRoute } from "@tanstack/react-router"
import { apiError } from "@/server/api-response"
import { activeStore, demoFailure } from "@/server/demo-scenario"

export const Route = createFileRoute("/api/volumes/$volumeId/plan")({
  server: {
    handlers: {
      PUT: async ({ request, params }) => {
        const failure = await demoFailure("plan")
        if (failure) return failure

        let body: unknown
        try {
          body = await request.json()
        } catch {
          return apiError(
            "invalid_json",
            "The request body must be valid JSON."
          )
        }
        const result = activeStore().setPlan(params.volumeId, body)
        return result.ok
          ? Response.json(result.volume)
          : apiError(result.code, result.message)
      },
    },
  },
})

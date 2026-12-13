import { createFileRoute } from "@tanstack/react-router"
import { apiError } from "@/server/api-response"
import { activeStore, demoFailure } from "@/server/demo-scenario"

export const Route = createFileRoute("/api/volumes/$volumeId/review")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const failure = await demoFailure("save")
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
        const result = activeStore().reviewVolume(params.volumeId, body)
        return result.ok
          ? Response.json(result.volume)
          : apiError(result.code, result.message)
      },
    },
  },
})

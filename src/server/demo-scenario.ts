import { z } from "zod"
import { apiError } from "@/server/api-response"
import {
  createVolumeStore,
  type VolumeStore,
  volumeStore,
} from "@/server/volume-store"

const demoScenarioSchema = z.enum(["empty", "load-error", "save-error", "slow"])

const SLOW_RESPONSE_MS = 1500

const FAILURE_MESSAGES = {
  load: "Volumes could not be loaded. Try again.",
  save: "The review could not be saved. Try again.",
}

const emptyStore = createVolumeStore([])

function demoScenario() {
  const parsed = demoScenarioSchema.safeParse(process.env.DEMO_SCENARIO)
  return parsed.success ? parsed.data : undefined
}

export function activeStore(): VolumeStore {
  return demoScenario() === "empty" ? emptyStore : volumeStore
}

export async function demoFailure(
  operation: keyof typeof FAILURE_MESSAGES
): Promise<Response | undefined> {
  const scenario = demoScenario()
  if (scenario === "slow") {
    await new Promise((resolve) => setTimeout(resolve, SLOW_RESPONSE_MS))
  }
  if (scenario === `${operation}-error`) {
    return apiError("server_error", FAILURE_MESSAGES[operation])
  }
}

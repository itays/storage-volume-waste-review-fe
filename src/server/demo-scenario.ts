import { z } from "zod"
import { apiError } from "@/server/api-response"
import {
  createVolumeStore,
  type VolumeStore,
  volumeStore,
} from "@/server/volume-store"

const demoScenarioSchema = z.enum(["empty", "load-error", "save-error", "slow"])

const SLOW_RESPONSE_MS = 1500

const FAILURES = {
  load: {
    scenario: "load-error",
    message: "Volumes could not be loaded. Try again.",
  },
  save: {
    scenario: "save-error",
    message: "The review could not be saved. Try again.",
  },
  plan: {
    scenario: "save-error",
    message: "The plan could not be saved. Try again.",
  },
} as const satisfies Record<
  string,
  { scenario: z.infer<typeof demoScenarioSchema>; message: string }
>

const emptyStore = createVolumeStore([])

function demoScenario() {
  const parsed = demoScenarioSchema.safeParse(process.env.DEMO_SCENARIO)
  return parsed.success ? parsed.data : undefined
}

export function activeStore(): VolumeStore {
  return demoScenario() === "empty" ? emptyStore : volumeStore
}

export async function demoFailure(
  operation: keyof typeof FAILURES
): Promise<Response | undefined> {
  const scenario = demoScenario()
  if (scenario === "slow") {
    await new Promise((resolve) => setTimeout(resolve, SLOW_RESPONSE_MS))
  }
  const failure = FAILURES[operation]
  if (scenario === failure.scenario) {
    return apiError("server_error", failure.message)
  }
}

import { queryOptions } from "@tanstack/react-query"
import type {
  ApiError,
  ApiErrorCode,
  PlannedAction,
  TierFilter,
  Volume,
  VolumeList,
} from "@/lib/volumes"

export class ApiRequestError extends Error {
  code: ApiErrorCode | "network_error"

  constructor(code: ApiErrorCode | "network_error", message: string) {
    super(message)
    this.code = code
  }
}

function isApiError(body: unknown): body is ApiError {
  return (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof (body as ApiError).error?.message === "string"
  )
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new ApiRequestError(
      "network_error",
      "Could not reach the server. Check your connection and try again."
    )
  }
  const body: unknown = await response.json().catch(() => null)
  if (response.ok) return body as T
  if (isApiError(body)) {
    throw new ApiRequestError(body.error.code, body.error.message)
  }
  throw new ApiRequestError(
    "server_error",
    `The server responded with an error (${response.status}). Try again.`
  )
}

export const volumesQueryKey = ["volumes"] as const

export function volumesQueryOptions(tier: TierFilter) {
  return queryOptions({
    queryKey: [...volumesQueryKey, tier],
    queryFn: () =>
      request<VolumeList>(`/api/volumes?tier=${encodeURIComponent(tier)}`),
    retry: 1,
  })
}

export function saveReview(volumeId: string, note: string) {
  return request<Volume>(
    `/api/volumes/${encodeURIComponent(volumeId)}/review`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ note }),
    }
  )
}

export function savePlan(volumeId: string, action: PlannedAction | null) {
  return request<Volume>(`/api/volumes/${encodeURIComponent(volumeId)}/plan`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action }),
  })
}

export function withUpdatedVolume(
  list: VolumeList,
  previous: Volume,
  next: Volume
): VolumeList {
  const listed =
    list.volumes.find((volume) => volume.id === next.id) ?? previous
  const needingReviewDelta = Number(!next.reviewed) - Number(!listed.reviewed)
  return {
    volumes: list.volumes.map((volume) =>
      volume.id === next.id ? next : volume
    ),
    totals: {
      ...list.totals,
      needingReview: list.totals.needingReview + needingReviewDelta,
    },
  }
}

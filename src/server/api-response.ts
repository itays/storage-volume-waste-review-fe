import type { ApiError, ApiErrorCode } from "@/lib/volumes"

const STATUS_BY_CODE = {
  invalid_tier: 400,
  invalid_json: 400,
  invalid_note: 422,
  invalid_plan: 422,
  volume_not_found: 404,
  already_reviewed: 409,
  server_error: 500,
} as const satisfies Record<ApiErrorCode, number>

export function apiError(code: ApiErrorCode, message: string): Response {
  const body: ApiError = { error: { code, message } }
  return Response.json(body, { status: STATUS_BY_CODE[code] })
}

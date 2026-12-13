import type { APIResponse } from "@playwright/test"
import { API_REVIEW_TARGET, attachJson, expect, test } from "./support"

// The API does not depend on viewport: run it once, under the laptop project.
test.skip(({ isMobile }) => isMobile, "API journeys run once, under laptop")

async function record(
  testInfo: Parameters<typeof attachJson>[0],
  name: string,
  response: APIResponse
) {
  const body = await response.json()
  await attachJson(testInfo, name, { status: response.status(), body })
  return body
}

function expectError(body: unknown, code: string) {
  expect(body).toEqual({
    error: { code, message: expect.any(String) },
  })
}

test("GET filters by tier, keeps global totals, rejects unknown tiers @normal", async ({
  request,
}, testInfo) => {
  const all = await request.get("/api/volumes")
  const allBody = await record(testInfo, "GET all", all)
  expect(all.status()).toBe(200)
  expect(allBody.volumes).toHaveLength(12)
  expect(allBody.totals.volumes).toBe(12)

  for (const [tier, count] of [
    ["All", 12],
    ["Major", 3],
    ["Significant", 4],
    ["Moderate", 3],
    ["Minor", 2],
  ] as const) {
    const res = await request.get(`/api/volumes?tier=${tier}`)
    const body = await record(testInfo, `GET tier=${tier}`, res)
    expect(res.status()).toBe(200)
    expect(body.volumes).toHaveLength(count)
    expect(body.totals).toEqual(allBody.totals)
  }

  const bad = await request.get("/api/volumes?tier=major")
  expect(bad.status()).toBe(400)
  expectError(await record(testInfo, "GET tier=major", bad), "invalid_tier")
})

test("POST review: every error code, then success @normal", async ({
  request,
}, testInfo) => {
  const url = `/api/volumes/${API_REVIEW_TARGET.id}/review`
  const cases = [
    {
      name: "invalid json",
      data: Buffer.from("{not json"),
      status: 400,
      code: "invalid_json",
    },
    {
      name: "blank note",
      data: { note: "   " },
      status: 422,
      code: "invalid_note",
    },
    {
      name: "non-string note",
      data: { note: 42 },
      status: 422,
      code: "invalid_note",
    },
    {
      name: "501 chars",
      data: { note: "a".repeat(501) },
      status: 422,
      code: "invalid_note",
    },
  ]
  for (const c of cases) {
    const res = await request.post(url, {
      headers: { "content-type": "application/json" },
      data: c.data,
    })
    expect(res.status(), c.name).toBe(c.status)
    expectError(await record(testInfo, `POST ${c.name}`, res), c.code)
  }

  const missing = await request.post("/api/volumes/vol-999/review", {
    data: { note: "x" },
  })
  expect(missing.status()).toBe(404)
  expectError(
    await record(testInfo, "POST unknown id", missing),
    "volume_not_found"
  )

  const already = await request.post("/api/volumes/vol-006/review", {
    data: { note: "again" },
  })
  expect(already.status()).toBe(409)
  expectError(
    await record(testInfo, "POST reviewed vol-006", already),
    "already_reviewed"
  )

  const ok = await request.post(url, { data: { note: "  api journey  " } })
  const okBody = await record(testInfo, "POST success", ok)
  expect(ok.status()).toBe(200)
  expect(okBody).toMatchObject({
    id: API_REVIEW_TARGET.id,
    reviewed: true,
    reviewNote: "api journey",
  })

  const repeat = await request.post(url, { data: { note: "second" } })
  expect(repeat.status()).toBe(409)
  const list = await (await request.get("/api/volumes?tier=Minor")).json()
  expect(
    list.volumes.find((v: { id: string }) => v.id === API_REVIEW_TARGET.id)
      .reviewNote
  ).toBe("api journey")
})

test("empty scenario serves zero volumes @empty", async ({
  request,
}, testInfo) => {
  const res = await request.get("/api/volumes")
  expect(res.status()).toBe(200)
  expect(await record(testInfo, "GET all", res)).toEqual({
    volumes: [],
    totals: { volumes: 0, needingReview: 0 },
  })
  const post = await request.post("/api/volumes/vol-001/review", {
    data: { note: "x" },
  })
  expect(post.status()).toBe(404)
  expectError(await record(testInfo, "POST vol-001", post), "volume_not_found")
})

test("load-error scenario fails GET with server_error @load-error", async ({
  request,
}, testInfo) => {
  for (const tier of ["All", "Major", "bogus"]) {
    const res = await request.get(`/api/volumes?tier=${tier}`)
    expect(res.status()).toBe(500)
    expectError(await record(testInfo, `GET tier=${tier}`, res), "server_error")
  }
})

test("save-error scenario fails POST and leaves the store alone @save-error", async ({
  request,
}, testInfo) => {
  const before = await (await request.get("/api/volumes")).json()
  const post = await request.post(
    `/api/volumes/${API_REVIEW_TARGET.id}/review`,
    {
      data: { note: "x" },
    }
  )
  expect(post.status()).toBe(500)
  expectError(await record(testInfo, "POST", post), "server_error")
  expect(await (await request.get("/api/volumes")).json()).toEqual(before)
})

test("slow scenario delays both routes by about 1.5s @slow", async ({
  request,
}, testInfo) => {
  let start = Date.now()
  const get = await request.get("/api/volumes")
  const getMs = Date.now() - start
  expect(get.status()).toBe(200)

  start = Date.now()
  const post = await request.post("/api/volumes/vol-999/review", {
    data: { note: "x" },
  })
  const postMs = Date.now() - start
  expect(post.status()).toBe(404)

  await attachJson(testInfo, "timings", { getMs, postMs })
  expect(getMs).toBeGreaterThanOrEqual(1400)
  expect(postMs).toBeGreaterThanOrEqual(1400)
})

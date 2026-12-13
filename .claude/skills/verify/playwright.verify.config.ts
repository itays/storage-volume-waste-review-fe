// Playwright config for verify journeys. Run through scripts/journeys.sh, which
// sets VERIFY_URL (an instance from launch.sh) and VERIFY_EVIDENCE (output dir).
// No webServer: the journeys never start or reuse a server on their own.
import { defineConfig, devices } from "@playwright/test"

const baseURL = process.env.VERIFY_URL
if (!baseURL) throw new Error("VERIFY_URL is not set. Use scripts/journeys.sh.")
const evidence = process.env.VERIFY_EVIDENCE ?? ".verify/evidence/adhoc"

export default defineConfig({
  testDir: "./journeys",
  testMatch: "**/*.verify.ts",
  outputDir: `${evidence}/artifacts`,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ["list"],
    ["json", { outputFile: `${evidence}/results.json` }],
    ["html", { outputFolder: `${evidence}/report`, open: "never" }],
  ],
  use: {
    baseURL,
    trace: "on",
    screenshot: "on",
  },
  projects: [
    {
      name: "laptop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "phone",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
  ],
})

import { defineConfig, devices } from "@playwright/test";

const runnerBuild = process.env.E2E_RUNNER_BUILD === "1";
const loopback = "http://127.0.0.1:3967";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: 0,
  use: {
    baseURL: runnerBuild
      ? loopback
      : process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env.PLAYWRIGHT_CHANNEL,
      },
    },
  ],
  webServer: runnerBuild
    ? {
        command: "npm run start -- --hostname 127.0.0.1 --port 3967",
        url: loopback + "/login",
        reuseExistingServer: false,
        timeout: 120_000,
        env: { E2E_TEST_PASSWORD: "", E2E_TEST_EMAIL: "" },
      }
    : process.env.PLAYWRIGHT_BASE_URL
      ? undefined
      : {
          command: "npm run start",
          url: "http://localhost:3000/login",
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
});

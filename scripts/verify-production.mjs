import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const repo = "mynhcuti/noteeeee";
const sha =
  process.argv[2] ??
  execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("Expected a full commit SHA");
const site = "https://www.mimicucu.qd.je";

async function waitForBuild() {
  const url = `https://api.github.com/repos/${repo}/commits/${sha}/check-runs`;
  const deadline = Date.now() + 12 * 60_000;
  while (Date.now() < deadline) {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok && response.status < 500) {
      throw new Error(
        `GitHub checks unavailable (HTTP ${response.status}). Inspect https://github.com/${repo}/commit/${sha}/checks`,
      );
    }
    if (response.ok) {
      const { check_runs: runs } = await response.json();
      const build = runs.find(
        (run) =>
          run.app?.slug === "cloudflare-workers-and-pages" &&
          run.name === "Workers Builds: noteeeee" &&
          run.head_sha === sha,
      );
      console.log(
        sha.slice(0, 7),
        build?.conclusion ?? build?.status ?? "waiting for Cloudflare",
      );
      if (build?.status === "completed") {
        if (build.conclusion === "success") return;
        throw new Error(
          `Cloudflare build ${build.conclusion}: ${build.details_url}`,
        );
      }
    }
    await sleep(20_000);
  }
  throw new Error("Cloudflare deployment still unconfirmed after 12 minutes");
}

function checkMain() {
  const remote = execFileSync(
    "git",
    ["ls-remote", "origin", "refs/heads/main"],
    { encoding: "utf8" },
  );
  if (remote.split(/\s/)[0] !== sha)
    throw new Error("Verify the current main commit instead");
}

checkMain();
await waitForBuild();
checkMain();
// The signed-in test runs in GitHub's main-only environment, even when this machine is off.
execFileSync(
  process.execPath,
  [
    "node_modules/@playwright/test/cli.js",
    "test",
    "tests/e2e/workflows.spec.ts",
    "--grep",
    "redirects unauthenticated",
    "--reporter=list",
    "--retries=1",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PLAYWRIGHT_BASE_URL: site,
      PLAYWRIGHT_CHANNEL: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
    },
  },
);
checkMain();
async function waitForBrowserTests() {
  const url = `https://api.github.com/repos/${repo}/actions/workflows/production-smoke.yml/runs?head_sha=${sha}`;
  const deadline = Date.now() + 21 * 60_000;
  while (Date.now() < deadline) {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (response.ok) {
      const { workflow_runs: runs } = await response.json();
      const run = runs.find(
        (item) => item.head_sha === sha && item.conclusion !== "skipped",
      );
      console.log(
        "Production browser tests:",
        run?.conclusion ?? run?.status ?? "waiting",
      );
      if (run?.status === "completed") {
        if (run.conclusion !== "success")
          throw new Error(`Browser tests failed: ${run.html_url}`);
        console.log(run.html_url);
        return;
      }
    } else if (response.status < 500) {
      throw new Error(`GitHub Actions unavailable (HTTP ${response.status})`);
    }
    await sleep(35_000);
  }
  throw new Error(
    "Signed-in tests not confirmed. Inspect the production-smoke workflow.",
  );
}
await waitForBrowserTests();
checkMain();
console.log(`Verified signed-out and signed-in flows on ${site} for ${sha}`);

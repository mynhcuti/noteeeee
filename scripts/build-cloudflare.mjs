import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const origin = "https://www.mimicucu.qd.je";
const result = spawnSync(process.execPath, [
  "node_modules/@opennextjs/cloudflare/dist/cli/index.js", "build"
], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_APP_URL: origin, NEXT_PUBLIC_SITE_URL: origin }
});

// OpenNext 1.21 copies every dotenv file into this module. Use only Worker
// bindings at runtime. Never upload local service or encryption keys.
const file = ".open-next/cloudflare/next-env.mjs";
if (existsSync(file)) {
  writeFileSync(file, "export const production = {}, development = {}, test = {};\n");
} else if (result.status === 0) {
  throw new Error("Check the OpenNext environment module before uploading.");
}
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

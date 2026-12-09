import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
const path = resolve("dist/server/wrangler.json");
let config;
try {
  config = JSON.parse(await readFile(path, "utf8"));
} catch {
  throw new Error("Run npm run build before npm run db:migrate.");
}
config.d1_databases = config.d1_databases.map((binding) => ({
  ...binding,
  migrations_dir: resolve("drizzle"),
}));
const configPath = resolve("dist/server/wrangler.local.json");
await writeFile(configPath, JSON.stringify(config, null, 2));
const result = spawnSync(
  process.execPath,
  [
    "--import",
    "./scripts/sites-env.mjs",
    "./node_modules/wrangler/bin/wrangler.js",
    "d1",
    "migrations",
    "apply",
    "DB",
    "--local",
    "--config",
    configPath,
    "--persist-to",
    ".wrangler/state",
  ],
  { stdio: "inherit" },
);
process.exitCode = result.status ?? 1;

// Rewrites image URLs in production posts after importing a dev snapshot that includes file storage.
//   1. npx convex export --include-file-storage --path snapshot.zip
//   2. npx convex import --prod --replace-all snapshot.zip
//   3. node scripts/migrate-storage-urls.mjs
// Both deployments must have the current functions (run `npx convex dev --once` and deploy prod first).
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const cliPath = join(dirname(createRequire(import.meta.url).resolve("convex/package.json")), "bin", "main.js");
const run = (...args) => {
  const out = execFileSync(process.execPath, [cliPath, "run", ...args], { encoding: "utf8", maxBuffer: 1 << 26 });
  return JSON.parse(out.slice(out.search(/[[{]/)));
};

const files = run("migrations:storageFiles").filter((f) => f.url);
console.log(`dev: ${files.length} stored files`);
const result = run("--prod", "migrations:rewriteStorageUrls", JSON.stringify({ files }));
console.log("prod:", result);
if (result.missingHere) console.warn(`${result.missingHere} files are missing in prod. Was the snapshot exported with --include-file-storage?`);

import { readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const roots = ["functions", "lib", "public/js"];
const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name.endsWith(".js")) files.push(full);
  }
}
for (const dir of roots) walk(join(ROOT, dir));
files.push(join(ROOT, "public/maison.js"));
let failed = 0;
for (const file of [...new Set(files)]) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failed++;
    process.stderr.write(`FAIL ${file}\n${result.stderr || result.stdout}`);
  }
}
console.log(`${files.length} JavaScript files checked; ${failed} syntax errors.`);
if (failed) process.exitCode = 1;

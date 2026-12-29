import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const portalSource = path.join(root, "portal/src");
const sourceExtensions = new Set([".ts", ".tsx", ".js", ".jsx"]);
const failures = [];

function inspect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "generated") inspect(absolute);
      continue;
    }
    if (!sourceExtensions.has(path.extname(entry.name))) continue;
    const content = readFileSync(absolute, "utf8");
    if (/\buse server\b/.test(content)) failures.push(`${absolute}: server action in portal`);
    if (/from\s+["'][^"']*(?:\.\.\/)+backend\//.test(content))
      failures.push(`${absolute}: direct import from backend`);
    if (/from\s+["']@starter\/contracts/.test(content))
      failures.push(`${absolute}: use the generated portal contract instead`);
  }
}

inspect(portalSource);
if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exitCode = 1;
} else {
  console.log("Portal boundaries passed.");
}

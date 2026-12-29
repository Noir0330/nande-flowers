#!/usr/bin/env node
// Copy the backend-owned API schemas into the portal. Do not edit the generated copy.

import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "../packages/contracts/src");
const DEST = path.resolve(here, "../../portal/src/api/generated/contracts");

const BANNER = `// Generated from backend/packages/contracts/src. Do not edit by hand.
// Regenerate with: cd backend && pnpm gen:contracts
`;

async function collect(dir, base = dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collect(full, base)));
    } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".spec.ts")) {
      files.push(path.relative(base, full));
    }
  }
  return files;
}

async function main() {
  if (!existsSync(SRC)) {
    console.error(`Contract source directory not found: ${SRC}`);
    process.exit(1);
  }

  // Remove stale generated files when a contract is deleted.
  await rm(DEST, { recursive: true, force: true });
  await mkdir(DEST, { recursive: true });

  const files = await collect(SRC);
  for (const relative of files) {
    const target = path.join(DEST, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, BANNER + (await readFile(path.join(SRC, relative), "utf8")));
  }

  console.log(`Generated ${files.length} contract files in portal/src/api/generated/contracts`);
  for (const file of files) console.log(`  ${file}`);
}

main();

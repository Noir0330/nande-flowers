import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Use the project's existing TypeScript compiler and Node test runner; no test dependency.
const root = fileURLToPath(new URL("../", import.meta.url));
const output = mkdtempSync(join(tmpdir(), "starter-admin-errors-"));
try {
  execFileSync(
    process.execPath,
    [
      join(root, "node_modules/typescript/bin/tsc"),
      "--module",
      "commonjs",
      "--moduleResolution",
      "node",
      "--target",
      "es2022",
      "--esModuleInterop",
      "--resolveJsonModule",
      "--skipLibCheck",
      "--strict",
      "--types",
      "node,next-intl",
      "--outDir",
      output,
      "src/lib/i18n/admin-errors/translate.test.ts",
    ],
    { cwd: root, stdio: "inherit" },
  );
  execFileSync(
    process.execPath,
    ["--test", join(output, "lib/i18n/admin-errors/translate.test.js")],
    {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, NODE_PATH: join(root, "node_modules") },
    },
  );
} finally {
  rmSync(output, { recursive: true, force: true });
}

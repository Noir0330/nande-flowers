import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = mkdtempSync(join(tmpdir(), "starter-date-picker-"));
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
      "--skipLibCheck",
      "--strict",
      "--types",
      "node",
      "--outDir",
      output,
      "src/components/form/datePickerDates.test.ts",
    ],
    { cwd: root, stdio: "inherit" },
  );
  execFileSync(process.execPath, ["--test", join(output, "datePickerDates.test.js")], {
    cwd: root,
    stdio: "inherit",
  });
} finally {
  rmSync(output, { recursive: true, force: true });
}

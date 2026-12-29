import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = mkdtempSync(join(tmpdir(), "starter-image-crop-"));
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
      "--outDir",
      output,
      "src/components/form/imageCrop.test.ts",
    ],
    { cwd: root, stdio: "inherit" },
  );
  execFileSync(process.execPath, ["--test", join(output, "imageCrop.test.js")], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, NODE_PATH: join(root, "node_modules") },
  });
} finally {
  rmSync(output, { recursive: true, force: true });
}

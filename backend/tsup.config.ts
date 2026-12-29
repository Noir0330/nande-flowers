import { defineConfig } from "tsup";

// Bundle the backend-owned contract package and resolve the src import alias.
export default defineConfig({
  entry: { index: "src/index.ts" },
  outDir: "dist",
  format: ["esm"],
  target: "node22",
  platform: "node",
  sourcemap: true,
  clean: true,
  noExternal: [/^@starter\//],
});

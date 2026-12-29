#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import pg from "pg";

const developmentUrl = process.env.DATABASE_URL;
const testUrl =
  process.env.TEST_DATABASE_URL ?? developmentUrl?.replace(/\/starter(?=\?|$)/, "/starter_test");
if (!developmentUrl || !testUrl || developmentUrl === testUrl) {
  throw new Error("TEST_DATABASE_URL must identify a database separate from DATABASE_URL");
}
const parsed = new URL(testUrl);
if (parsed.pathname !== "/starter_test")
  throw new Error("Only the starter_test database can be initialized by this script");
parsed.pathname = "/postgres";
parsed.search = "";
const client = new pg.Client({ connectionString: parsed.toString() });
await client.connect();
try {
  const result = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [
    "starter_test",
  ]);
  if (result.rowCount === 0) await client.query("CREATE DATABASE starter_test");
} finally {
  await client.end();
}
execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: testUrl },
});
console.log("The isolated Starter test database is ready.");

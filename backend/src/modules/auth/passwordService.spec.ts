import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./passwordService";

describe("passwordService", () => {
  it("accepts the correct password", async () => {
    const hash = await hashPassword("Password-123");
    expect(await verifyPassword("Password-123", hash)).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("Password-123");
    expect(await verifyPassword("Password-124", hash)).toBe(false);
  });

  it("uses a different salt for identical passwords", async () => {
    const a = await hashPassword("same-password");
    const b = await hashPassword("same-password");
    expect(a).not.toBe(b);
  });

  it("stores parameters in the hash", async () => {
    const hash = await hashPassword("test");
    expect(hash.split("$")).toHaveLength(6);
    expect(hash.startsWith("scrypt$")).toBe(true);
  });

  it("returns false for an invalid hash", async () => {
    expect(await verifyPassword("test", "invalid")).toBe(false);
    expect(await verifyPassword("test", "")).toBe(false);
  });

  it("normalizes Unicode with NFKC", async () => {
    const hash = await hashPassword("Café");
    expect(await verifyPassword("Café", hash)).toBe(true);
  });
});

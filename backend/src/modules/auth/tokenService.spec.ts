import { beforeEach, describe, expect, it } from "vitest";
import {
  hashToken,
  issueTokenPair,
  RefreshTokenError,
  type RefreshTokenStore,
  rotateRefreshToken,
  type StoredRefreshToken,
  verifyAccessToken,
} from "./tokenService";

function createFakeStore() {
  const rows = new Map<
    string,
    StoredRefreshToken & { tokenHash: string; replacedBy: string | null }
  >();
  let nextId = 1;

  const store: RefreshTokenStore = {
    async create({ tokenHash, userId, sessionKey, expiresAt }) {
      const row = {
        id: String(nextId++),
        tokenHash,
        userId,
        sessionKey,
        expiresAt,
        revokedAt: null,
        replacedBy: null,
      };
      rows.set(tokenHash, row);
      return row;
    },
    async findByHash(tokenHash) {
      return rows.get(tokenHash) ?? null;
    },
    async revoke(id, replacedBy) {
      for (const row of rows.values()) {
        if (row.id === id) {
          row.revokedAt = new Date();
          row.replacedBy = replacedBy;
        }
      }
    },
    async revokeSession(sessionKey) {
      for (const row of rows.values()) {
        if (row.sessionKey === sessionKey) row.revokedAt = new Date();
      }
    },
  };

  return { store, rows };
}

describe("tokenService", () => {
  let fake: ReturnType<typeof createFakeStore>;

  beforeEach(() => {
    fake = createFakeStore();
  });

  it("issues and verifies an access token", async () => {
    const pair = await issueTokenPair(fake.store, { userId: "u1", sessionKey: "s1" });
    const payload = verifyAccessToken(pair.accessToken);

    expect(payload?.sub).toBe("u1");
    expect(payload?.sessionKey).toBe("s1");
    expect(pair.tokenType).toBe("Bearer");
  });

  it("stores only a refresh token hash", async () => {
    const pair = await issueTokenPair(fake.store, { userId: "u1", sessionKey: "s1" });

    expect(fake.rows.has(pair.refreshToken)).toBe(false);
    expect(fake.rows.has(hashToken(pair.refreshToken))).toBe(true);
  });

  it("returns null for an invalid access token", () => {
    expect(verifyAccessToken("invalid.token.value")).toBeNull();
  });

  it("rotates a token pair and revokes the previous token", async () => {
    const first = await issueTokenPair(fake.store, { userId: "u1", sessionKey: "s1" });
    const second = await rotateRefreshToken(fake.store, first.refreshToken);

    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(fake.rows.get(hashToken(first.refreshToken))?.revokedAt).not.toBeNull();
    expect(fake.rows.get(hashToken(second.refreshToken))?.revokedAt).toBeNull();
  });

  it("revokes the session on refresh token reuse", async () => {
    const first = await issueTokenPair(fake.store, { userId: "u1", sessionKey: "s1" });
    const second = await rotateRefreshToken(fake.store, first.refreshToken);

    await expect(rotateRefreshToken(fake.store, first.refreshToken)).rejects.toThrow(
      RefreshTokenError,
    );

    expect(fake.rows.get(hashToken(second.refreshToken))?.revokedAt).not.toBeNull();
  });

  it("returns NOT_FOUND for an unknown token", async () => {
    await expect(rotateRefreshToken(fake.store, "missing")).rejects.toMatchObject({
      reason: "NOT_FOUND",
    });
  });

  it("returns EXPIRED for an expired token", async () => {
    const pair = await issueTokenPair(fake.store, { userId: "u1", sessionKey: "s1" });
    const row = fake.rows.get(hashToken(pair.refreshToken));
    if (row) row.expiresAt = new Date(Date.now() - 1000);

    await expect(rotateRefreshToken(fake.store, pair.refreshToken)).rejects.toMatchObject({
      reason: "EXPIRED",
    });
  });
});

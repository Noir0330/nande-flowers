import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => ({
  session: {
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  refreshToken: { updateMany: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: database }));

const NOW = new Date("2026-11-24T15:00:00.000Z");
let getSession: typeof import("./sessionService").getSession;

function session(key = "session-1") {
  return {
    key,
    userId: `user-${key}`,
    expiresAt: new Date(NOW.getTime() + 3_600_000),
    lastSeenAt: new Date(NOW.getTime() - 120_000),
  };
}

beforeEach(async () => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  database.session.findUnique.mockImplementation(async ({ where }: { where: { key: string } }) =>
    session(where.key),
  );
  database.session.update.mockResolvedValue({});
  database.session.updateMany.mockResolvedValue({ count: 1 });
  database.session.deleteMany.mockResolvedValue({ count: 1 });
  database.refreshToken.updateMany.mockResolvedValue({ count: 0 });
  ({ getSession } = await import("./sessionService"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("session validation", () => {
  it("checks every request against the DB without recording activity", async () => {
    const keys = Array.from({ length: 200 }, (_, index) => `session-${index % 50}`);
    const results = await Promise.all(keys.map((key) => getSession(key)));

    expect(results).toEqual(keys.map((key) => ({ key, userId: `user-${key}` })));
    expect(database.session.findUnique).toHaveBeenCalledTimes(200);
    expect(database.session.update).not.toHaveBeenCalled();
    expect(database.session.updateMany).not.toHaveBeenCalled();
    expect(database.session.deleteMany).not.toHaveBeenCalled();
    expect(database.refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it("rejects a session revoked after a successful request", async () => {
    await expect(getSession("session-1")).resolves.toMatchObject({ key: "session-1" });
    database.session.findUnique.mockResolvedValueOnce(null);
    await expect(getSession("session-1")).resolves.toBeNull();
  });

  it("expires sessions at expiresAt and revokes their refresh tokens", async () => {
    database.session.findUnique.mockResolvedValueOnce({ ...session(), expiresAt: NOW });

    await expect(getSession("session-1")).resolves.toBeNull();
    expect(database.session.deleteMany).toHaveBeenCalledWith({ where: { key: "session-1" } });
    expect(database.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { sessionKey: "session-1", revokedAt: null },
      data: { revokedAt: NOW },
    });
  });

  it("does not use cached authentication if the session lookup fails", async () => {
    database.session.findUnique.mockRejectedValue(new Error("database unavailable"));
    await expect(getSession("session-1")).rejects.toThrow("database unavailable");
  });
});

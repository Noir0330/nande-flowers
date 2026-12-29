import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { NODE_ENV: "production" } }));

import { passwordResetConfirmRateLimit, passwordResetRequestRateLimit } from "./rateLimit";

describe("Password recovery rate limits", () => {
  it("keeps confirmation available after the email request limit is exhausted", async () => {
    const app = express();
    app.post("/request", passwordResetRequestRateLimit, (_req, res) => res.sendStatus(202));
    app.post("/confirm", passwordResetConfirmRateLimit, (_req, res) => res.sendStatus(204));

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await request(app).post("/request").expect(202);
    }
    const limited = await request(app).post("/request").expect(429);
    expect(limited.body.code).toBe("TOO_MANY_REQUESTS");
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await request(app).post("/confirm").expect(204);
    }
    await request(app).post("/confirm").expect(429);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

const createConnection = vi.fn();
vi.mock("mongoose", () => ({ default: { createConnection } }));

describe("the app's database for the API", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

  it("opens another connection after one that failed, and keeps the one that opened", async () => {
    vi.stubEnv("APP_MONGO_URI", "mongodb://example.invalid/app");
    const destroy = vi.fn(async () => undefined), good = { asPromise: async () => good };
    createConnection.mockReturnValueOnce({ asPromise: () => Promise.reject(new Error("no server")), destroy }).mockReturnValue(good);
    const { apiAppConnection } = await import("../../classes/appdb");
    await expect(apiAppConnection()).rejects.toThrow("no server");
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(await apiAppConnection()).toBe(good);
    expect(await apiAppConnection()).toBe(good);
    expect(createConnection).toHaveBeenCalledTimes(2);
    expect(createConnection.mock.calls[0]![1]).toMatchObject({ serverSelectionTimeoutMS: 5_000, socketTimeoutMS: 30_000 });
  });
});

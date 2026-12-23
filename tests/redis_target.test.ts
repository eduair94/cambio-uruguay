import net from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { RedisCacheService } from "../classes/redis_cache";
import { LOCAL_REDIS_SOCKET, redisTarget } from "../classes/redis_target";

const REMOTE = "redis://otro-servidor:6379";

describe("a qué Redis se conecta la API", () => {
  it("al propio si su socket existe, y recuerda el anterior", () => {
    expect(redisTarget(REMOTE, (p) => p === LOCAL_REDIS_SOCKET)).toEqual({ url: LOCAL_REDIS_SOCKET, legacyUrl: REMOTE });
  });

  it("sin el socket, al de REDIS_URL, sin nada anterior que juntar", () => {
    expect(redisTarget(REMOTE, () => false)).toEqual({ url: REMOTE });
  });

  // Un socket Unix no existe en Windows; la CI y el servidor son Linux.
  it.skipIf(process.platform === "win32")("la caché habla por un socket", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const dir = mkdtempSync(path.join(tmpdir(), "redis-"));
    const socketPath = path.join(dir, "redis.sock");
    const server = net.createServer((s) => {
      s.on("error", () => {});
      s.on("data", (chunk) => {
        for (const command of chunk.toString().split(/(?=\*\d+\r\n\$)/)) {
          s.write(/\r\nget\r\n/i.test(command) ? '$7\r\n"valor"\r\n' : /\r\ninfo\r\n/i.test(command) ? "$15\r\nredis_version:8\r\n" : "+OK\r\n");
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(socketPath, resolve));
    const cache = new RedisCacheService(socketPath);
    try {
      expect(await cache.connect()).toBe(true);
      expect(await cache.get("k")).toBe("valor");
    } finally {
      cache.getClient()?.disconnect();
      await new Promise((resolve) => server.close(resolve));
      rmSync(dir, { recursive: true, force: true });
      vi.restoreAllMocks();
    }
  });
});

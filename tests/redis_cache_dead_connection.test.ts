import net from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMMAND_TIMEOUT_MS, RedisCacheService, SOCKET_TIMEOUT_MS } from "../classes/redis_cache";

// Una conexión que muere sin cerrarse: el socket sigue abierto y el servidor no contesta más. Es lo
// que tiró la API el 23/12/2026. Un Redis de mentira que contesta lo justo y se puede enmudecer.
class FakeRedis {
  connections = 0;
  private sockets = new Set<net.Socket>();
  private muted = new Set<net.Socket>();
  private slow = false;
  private server = net.createServer((socket) => {
    this.connections++;
    this.sockets.add(socket);
    socket.on("error", () => {});
    socket.on("close", () => this.sockets.delete(socket));
    socket.on("data", (chunk) => {
      if (this.muted.has(socket)) return;
      // RESP: cada comando es un arreglo "*N" seguido de "$largo" y su valor.
      for (const command of chunk.toString().split(/(?=\*\d+\r\n\$)/)) {
        const name = command.split("\r\n")[2]?.toLowerCase();
        if (this.slow && name === "get") continue;
        if (name === "get") socket.write('$7\r\n"valor"\r\n');
        else if (name === "info") socket.write("$17\r\nredis_version:7\r\n\r\n");
        else if (name) socket.write("+OK\r\n");
      }
    });
  });

  async listen(): Promise<string> {
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    return this.url();
  }

  url(): string {
    return `redis://127.0.0.1:${(this.server.address() as net.AddressInfo).port}`;
  }

  /** Enmudece las conexiones abiertas; una conexión nueva sí contesta. */
  muteCurrent(): void {
    this.sockets.forEach((s) => this.muted.add(s));
  }

  /** El lento es Redis y no el camino: cualquier conexión se abre bien y ninguna contesta un GET. */
  slowDown(): void {
    this.slow = true;
  }

  async close(): Promise<void> {
    this.sockets.forEach((s) => s.destroy());
    await new Promise((resolve) => this.server.close(resolve));
  }
}

describe("la caché con una conexión de Redis muerta", () => {
  let redis: FakeRedis;
  let cache: RedisCacheService;

  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    redis = new FakeRedis();
    cache = new RedisCacheService(await redis.listen(), { commandMs: 100, socketMs: 300 });
    expect(await cache.connect()).toBe(true);
    expect(await cache.get("k")).toBe("valor");
  });

  afterEach(async () => {
    cache.getClient()?.disconnect();
    await redis.close();
    vi.restoreAllMocks();
  });

  it("getOrSet calcula el valor en vez de esperar para siempre", async () => {
    redis.muteCurrent();
    expect(await cache.getOrSet("k", async () => "calculado")).toBe("calculado");
  }, 2_000);

  it("/health contesta y dice que Redis no responde", async () => {
    redis.muteCurrent();
    expect(await cache.getHealthStatus()).toMatchObject({ enabled: true, connected: false });
  }, 2_000);

  it("tira el socket mudo, se reconecta sola y vuelve a leer", async () => {
    redis.muteCurrent();
    await cache.get("k");
    await vi.waitFor(async () => expect(await cache.get("k")).toBe("valor"), { timeout: 3_000, interval: 50 });
    expect(redis.connections).toBe(2);
  }, 5_000);

  it("cambia de conexión al primer comando vencido, sin esperar el silencio del socket", async () => {
    const lossy = new RedisCacheService(redis.url(), { commandMs: 100, socketMs: 60_000 });
    await lossy.connect();
    const before = redis.connections;
    redis.muteCurrent();
    expect(await lossy.get("k")).toBeNull();
    await vi.waitFor(async () => expect(await lossy.get("k")).toBe("valor"), { timeout: 2_000, interval: 50 });
    expect(redis.connections).toBe(before + 1);
    lossy.getClient()?.disconnect();
  }, 5_000);

  it("si el lento es Redis, no reconecta con cada comando vencido", async () => {
    const slow = new RedisCacheService(redis.url(), { commandMs: 50, socketMs: 60_000 });
    await slow.connect();
    const before = redis.connections;
    redis.slowDown();
    for (let i = 0; i < 10; i++) {
      await slow.get("k");
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(redis.connections).toBe(before + 1);
    await slow.disconnect();
  }, 5_000);

  it("los topes de producción quedan por debajo de los 8 s que espera el sitio", () => {
    expect(COMMAND_TIMEOUT_MS).toBeLessThan(SOCKET_TIMEOUT_MS);
    expect(SOCKET_TIMEOUT_MS).toBeLessThan(8_000);
  });
});

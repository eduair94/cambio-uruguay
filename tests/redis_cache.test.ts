import { createServer, type Server, type Socket } from "net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RedisCacheService } from "../classes/redis_cache";

/**
 * Un Redis que se puede enmudecer: acepta la conexión y contesta el saludo, pero deja de responder
 * sin cerrar el socket. Es lo que se ve desde la API cuando la conexión queda medio abierta.
 */
async function fakeRedis() {
  const state = { mute: false, connections: 0 };
  const sockets = new Set<Socket>();
  const server: Server = createServer((socket) => {
    state.connections++;
    sockets.add(socket);
    socket.on("error", () => undefined);
    socket.on("close", () => sockets.delete(socket));
    socket.on("data", (chunk) => {
      if (state.mute) return;
      // RESP: cada comando empieza con "*<n>" y su nombre es la tercera línea; puede venir más de
      // uno por paquete.
      for (const command of chunk.toString().split(/(?=\*\d+\r\n)/)) {
        const name = command.split("\r\n")[2]?.toLowerCase();
        if (name === "info") {
          const info = "redis_version:7.0.0\r\nloading:0\r\n";
          socket.write(`$${info.length}\r\n${info}\r\n`);
        } else if (name === "get") {
          socket.write('$5\r\n"hoy"\r\n');
        } else if (name) {
          socket.write("+OK\r\n");
        }
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  return {
    state,
    url: `redis://127.0.0.1:${port}`,
    close: () => {
      sockets.forEach((socket) => socket.destroy());
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

describe("RedisCacheService con un Redis que deja de contestar", () => {
  const cleanups: Array<() => unknown> = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) await cleanup();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  async function start() {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const redis = await fakeRedis();
    vi.stubEnv("REDIS_URL", redis.url);
    const cache = new RedisCacheService();
    cleanups.push(() => cache.disconnect(), redis.close);
    await cache.connect();
    return { redis, cache };
  }

  it("sirve el dato recién calculado en vez de esperar a la caché", async () => {
    const { redis, cache } = await start();
    expect(await cache.get("saludo")).toBe("hoy");

    redis.state.mute = true;
    const startedAt = Date.now();
    expect(await cache.getOrSet("saludo", async () => "de la base")).toBe("de la base");
    expect(Date.now() - startedAt).toBeLessThan(2500);
  }, 10_000);

  it("cierra la conexión muda, no hace esperar a nadie más y vuelve sola", async () => {
    const { redis, cache } = await start();
    redis.state.mute = true;
    await cache.get("saludo");
    await vi.waitFor(() => expect(cache.isConnected()).toBe(false), { timeout: 5000, interval: 20 });

    redis.state.mute = false;
    await vi.waitFor(async () => expect(await cache.get("saludo")).toBe("hoy"), {
      timeout: 8000,
      interval: 50,
    });
    expect(redis.state.connections).toBeGreaterThan(1);
  }, 20_000);
});

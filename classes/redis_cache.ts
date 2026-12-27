import "dotenv/config";
import Redis from "ioredis";
import { redisTarget } from "./redis_target";

const DEFAULT_TTL = 300; // 5 minutes default
const KEY_PREFIX = "cambio:";

/**
 * Una conexión TCP puede morir sin avisar: el socket sigue "conectado", nadie contesta y el kernel
 * tarda ~15 minutos en darla por perdida. Sin estos topes cada pedido que pasa por la caché espera
 * todo ese rato (23/12/2026: 15 minutos de 502 en la API con Redis y Mongo sanos).
 *
 * `COMMAND_TIMEOUT_MS`: lo que espera UN comando; al vencer cuenta como "no está en caché".
 * `SOCKET_TIMEOUT_MS`: silencio con comandos pendientes tras el cual se tira el socket y se reconecta.
 * `MIN_ROTATION_GAP_MS`: lo mínimo entre dos cambios de conexión por comandos vencidos (`rotate`).
 */
export const COMMAND_TIMEOUT_MS = 1_500;
export const SOCKET_TIMEOUT_MS = 5_000;
export const MIN_ROTATION_GAP_MS = 5_000;
const MAX_RECONNECT_DELAY_MS = 5_000;

interface CacheOptions {
  ttl?: number; // TTL in seconds
  prefix?: string;
}

class RedisCacheService {
  private client: Redis | null = null;
  private connected = false;
  private enabled = false;
  private lastRotationAt = 0;

  constructor(
    redisUrl = redisTarget().url,
    timeouts: { commandMs?: number; socketMs?: number } = {}
  ) {
    if (!redisUrl) {
      console.warn("⚠️ Redis not configured. Set REDIS_URL in .env to enable caching.");
      return;
    }

    try {
      this.client = new Redis(redisUrl, {
        keyPrefix: KEY_PREFIX,
        maxRetriesPerRequest: 3,
        commandTimeout: timeouts.commandMs ?? COMMAND_TIMEOUT_MS,
        socketTimeout: timeouts.socketMs ?? SOCKET_TIMEOUT_MS,
        // Nunca se rinde: rendirse dejaba a la API sin caché ni medidor hasta el próximo reinicio.
        retryStrategy: (times: number) => Math.min(times * 200, MAX_RECONNECT_DELAY_MS),
        lazyConnect: true,
      });

      this.client.on("connect", () => {
        this.connected = true;
        console.log("✅ Redis cache connected");
      });

      this.client.on("ready", () => {
        this.connected = true;
      });

      this.client.on("error", (err: Error) => {
        console.error("❌ Redis cache error:", err.message);
        this.connected = false;
      });

      this.client.on("close", () => {
        this.connected = false;
      });

      this.client.on("end", () => {
        this.connected = false;
      });

      this.enabled = true;
    } catch (err: any) {
      console.error("❌ Redis initialization failed:", err.message);
    }
  }

  /**
   * Connect to Redis. Call this during app startup.
   */
  async connect(): Promise<boolean> {
    if (!this.client || !this.enabled) return false;
    try {
      await this.client.connect();
      this.connected = true;
      return true;
    } catch (err: any) {
      console.error("❌ Redis connection failed:", err.message);
      this.connected = false;
      return false;
    }
  }

  /**
   * Check if Redis is connected and operational.
   */
  isConnected(): boolean {
    return this.connected && this.client !== null;
  }

  /**
   * Check if caching is enabled (REDIS_URL was provided).
   */
  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Cliente crudo para los contadores de las claves de API (classes/apikeys/counters.ts). `null`
   * si Redis no está conectado: quien lo pide deja pasar el pedido sin límite y sin medir.
   */
  getClient(): Redis | null {
    return this.connected && this.client ? this.client : null;
  }

  /**
   * Cambia de conexión cuando un comando venció sin respuesta. El camino hasta Redis pierde paquetes
   * por CONEXIÓN y no parejo: el 23/12/2026, de 80 abiertas a la vez, 6 tuvieron pausas de hasta
   * 3,4 s y las otras 74 contestaban en 10 ms. Una conexión nueva sale por otro puerto y suele
   * esquivar el tramo malo. `SOCKET_TIMEOUT_MS` no alcanza: una conexión que pierde paquetes pero no
   * calla del todo nunca lo dispara, y ese día un proceso siguió media hora sobre una así.
   *
   * El tope entre cambios es para cuando el lento es Redis mismo: ahí reconectar no arregla nada.
   */
  private rotate(err: Error): void {
    if (err.message !== "Command timed out" || this.client?.status !== "ready") return;
    if (Date.now() - this.lastRotationAt < MIN_ROTATION_GAP_MS) return;
    this.lastRotationAt = Date.now();
    // `destroy` y no `disconnect(true)`: ese espera el cierre del otro lado, que por acá no llega.
    this.client.stream.destroy(new Error("comando sin respuesta, se cambia de conexión"));
  }

  /**
   * Get a cached value by key.
   * Returns null if not found or Redis is unavailable.
   */
  async get<T = any>(key: string): Promise<T | null> {
    if (!this.isConnected() || !this.client) return null;
    try {
      const data = await this.client.get(key);
      if (!data) return null;
      return JSON.parse(data) as T;
    } catch (err: any) {
      console.error("Redis GET error [%s]:", key, err.message);
      this.rotate(err);
      return null;
    }
  }

  /**
   * Set a value in cache with optional TTL (in seconds).
   */
  async set(key: string, value: any, ttl: number = DEFAULT_TTL): Promise<boolean> {
    if (!this.isConnected() || !this.client) return false;
    try {
      const serialized = JSON.stringify(value);
      if (ttl > 0) {
        await this.client.setex(key, ttl, serialized);
      } else {
        await this.client.set(key, serialized);
      }
      return true;
    } catch (err: any) {
      console.error("Redis SET error [%s]:", key, err.message);
      this.rotate(err);
      return false;
    }
  }

  /**
   * Delete a cached key.
   */
  async del(key: string): Promise<boolean> {
    if (!this.isConnected() || !this.client) return false;
    try {
      await this.client.del(key);
      return true;
    } catch (err: any) {
      console.error("Redis DEL error [%s]:", key, err.message);
      this.rotate(err);
      return false;
    }
  }

  /**
   * Delete all keys matching a pattern.
   * Uses SCAN to avoid blocking Redis.
   */
  async delPattern(pattern: string, keep: (fullKey: string) => boolean = () => false): Promise<number> {
    if (!this.isConnected() || !this.client) return 0;
    try {
      let deleted = 0;
      const stream = this.client.scanStream({ match: pattern, count: 100 });
      return new Promise((resolve, reject) => {
        stream.on("data", async (keys: string[]) => {
          const doomed = keys.filter((k) => !keep(k));
          if (doomed.length > 0) {
            // Strip the prefix since ioredis adds it automatically on del
            const cleanKeys = doomed.map((k) => k.replace(KEY_PREFIX, ""));
            const pipeline = this.client!.pipeline();
            cleanKeys.forEach((k) => pipeline.del(k));
            await pipeline.exec();
            deleted += doomed.length;
          }
        });
        stream.on("end", () => resolve(deleted));
        stream.on("error", (err: Error) => {
          console.error("Redis SCAN error:", err.message);
          reject(err);
        });
      });
    } catch (err: any) {
      console.error("Redis delPattern error:", err.message);
      return 0;
    }
  }

  /**
   * Cache-aside pattern: get from cache, or compute and store.
   */
  async getOrSet<T = any>(key: string, fetcher: () => Promise<T>, ttl: number = DEFAULT_TTL): Promise<T> {
    // Try cache first
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    // Compute fresh value
    const value = await fetcher();

    // Store in cache (non-blocking, don't await)
    this.set(key, value, ttl).catch(() => {});

    return value;
  }

  /**
   * Get Redis health status for the /health endpoint.
   */
  async getHealthStatus(): Promise<{
    enabled: boolean;
    connected: boolean;
    latencyMs?: number;
    info?: { usedMemory: string; connectedClients: string; uptimeSeconds: string };
    error?: string;
  }> {
    if (!this.enabled) {
      return { enabled: false, connected: false };
    }
    if (!this.isConnected() || !this.client) {
      return { enabled: true, connected: false, error: "Not connected" };
    }
    try {
      const start = Date.now();
      await this.client.ping();
      const latencyMs = Date.now() - start;

      // Get basic Redis info
      const infoStr = await this.client.info("server");
      const memoryStr = await this.client.info("memory");
      const clientsStr = await this.client.info("clients");

      const parseInfoField = (info: string, field: string): string => {
        const match = info.match(new RegExp(`${field}:(.+?)\\r?\\n`));
        return match ? match[1].trim() : "unknown";
      };

      return {
        enabled: true,
        connected: true,
        latencyMs,
        info: {
          usedMemory: parseInfoField(memoryStr, "used_memory_human"),
          connectedClients: parseInfoField(clientsStr, "connected_clients"),
          uptimeSeconds: parseInfoField(infoStr, "uptime_in_seconds"),
        },
      };
    } catch (err: any) {
      this.rotate(err);
      return { enabled: true, connected: false, error: err.message };
    }
  }

  /**
   * Flush all keys with our prefix.
   */
  async flushAll(): Promise<number> {
    return this.delPattern("*", survivesFlush);
  }

  /**
   * Gracefully close the Redis connection.
   */
  async disconnect(): Promise<void> {
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        // ignore
      }
      this.connected = false;
    }
  }
}

// Singleton instance
const redisCache = new RedisCacheService();

/**
 * Lo que NO es caché y vive en el mismo Redis: el medidor de uso de la API (`usage:<día>`, lo que
 * se mide y se factura), los contadores de límite (`rl:*`) y las preguntas en curso para la OMEN 15
 * (`claude-work:*`). Vaciar la caché no los toca.
 */
export function survivesFlush(fullKey: string): boolean {
  return ["usage:", "rl:", "claude-work:"].some((own) => fullKey.startsWith(KEY_PREFIX + own));
}

export { redisCache, RedisCacheService, CacheOptions };

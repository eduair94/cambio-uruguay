// Junta en el Redis propio lo que el medidor de uso contó en el anterior (`REDIS_URL`): lo de antes
// del cambio y lo que haya contado un proceso que arrancó con el contenedor propio caído. Lo corre
// `currency-api-usage` cada hora, antes de copiar a Mongo.
//
// Cada conteo se suma UNA vez aunque la corrida se corte en cualquier punto:
//   1. el hash del día se aparta con RENAMENX: lo que siga llegando al viejo empieza un hash nuevo y
//      lo junta la corrida siguiente;
//   2. el apartado recibe un id propio, que no cambia entre reintentos;
//   3. la suma y la marca con ese id van en la misma transacción del Redis propio;
//   4. recién entonces se borra el apartado. Si se cortó antes, la marca dice que ya está sumado.
import { randomUUID } from "node:crypto";
import type Redis from "ioredis";
import { USAGE_TTL, usageKey } from "./counters";
import { dayMinus, montevideoDay } from "./window";

const ID_FIELD = "#drain-id";
// Con el prefijo `usage:` porque vaciar la caché no toca esas claves (survivesFlush).
const parkedKey = (day: string): string => `usage:drain:${day}`;
const markKey = (day: string): string => `usage:drained:${day}`;

export type DrainSource = Pick<Redis, "exists" | "renamenx" | "hsetnx" | "hgetall" | "del">;
export type DrainTarget = Pick<Redis, "get" | "multi">;

async function settle(legacy: DrainSource, target: DrainTarget, day: string, ttl: number): Promise<number> {
  const parked = parkedKey(day);
  if (!(await legacy.exists(parked))) return 0;
  await legacy.hsetnx(parked, ID_FIELD, randomUUID());
  const { [ID_FIELD]: id, ...counts } = await legacy.hgetall(parked);
  if (!id) throw new Error(`${parked} sin id`);

  let added = 0;
  if ((await target.get(markKey(day))) !== id) {
    const tx = target.multi();
    for (const [field, value] of Object.entries(counts)) {
      const n = Number(value);
      if (!Number.isInteger(n) || n <= 0) continue;
      tx.hincrby(usageKey(day), field, n);
      added += n;
    }
    tx.expire(usageKey(day), ttl).set(markKey(day), id, "EX", USAGE_TTL);
    const results = await tx.exec();
    const failed = results ? results.find(([err]) => err)?.[0] : new Error("la transacción no se aplicó");
    if (failed) throw failed;
  }
  await legacy.del(parked);
  return added;
}

export async function drainLegacyUsage(deps: {
  legacy: DrainSource;
  target: DrainTarget;
  now: Date;
}): Promise<{ days: string[]; requests: number }> {
  const { legacy, target } = deps;
  const today = montevideoDay(deps.now);
  const span = Math.round(USAGE_TTL / 86_400);
  const days: string[] = [];
  let requests = 0;
  for (let back = span - 1; back >= 0; back--) {
    const day = dayMinus(today, back);
    const ttl = (span - back) * 86_400;
    // Primero lo que dejó apartado una corrida cortada: mientras exista, RENAMENX no pisa nada.
    let added = await settle(legacy, target, day, ttl);
    if ((await legacy.exists(usageKey(day))) && (await legacy.renamenx(usageKey(day), parkedKey(day)))) {
      added += await settle(legacy, target, day, ttl);
    }
    if (!added) continue;
    days.push(day);
    requests += added;
  }
  return { days, requests };
}

// Guarda el mapa de Bankos en la base del app y dice si cambió desde la última vez. La usan la
// corrida diaria (`sync_bankos.ts`) y la de cada dos horas (`classes/discountsync/`).
import { createHash } from "crypto";
import { BankosSnapshotModel } from "../models/BankosSnapshot";
import type { BankosSnapshot } from "./refresh";

/** El mismo contenido con las claves en otro orden es el mismo contenido. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  return Object.fromEntries(Object.keys(source).sort().map((name) => [name, canonical(source[name])]));
}

export function contentHash(data: unknown): string {
  return createHash("sha1").update(JSON.stringify(canonical(data))).digest("hex");
}

export async function storeBankosSnapshot(
  snapshot: BankosSnapshot,
  now = new Date(),
): Promise<{ changed: boolean; changedAt: Date }> {
  const hash = contentHash(snapshot.data);
  const before = (await BankosSnapshotModel.findOne(
    { key: "latest" },
    { contentHash: 1, changedAt: 1 },
  ).lean()) as { contentHash?: string; changedAt?: Date } | null;
  const changed = before?.contentHash !== hash;
  const changedAt = changed || !before?.changedAt ? now : new Date(before.changedAt);
  await BankosSnapshotModel.updateOne(
    { key: "latest" },
    {
      $set: {
        key: "latest",
        generatedAt: now,
        banks: snapshot.banks,
        counts: snapshot.counts,
        contentHash: hash,
        changedAt,
        // Sin cambios no se reescriben los varios MB del mapa.
        ...(changed ? { data: snapshot.data } : {}),
      },
    },
    { upsert: true },
  );
  return { changed, changedAt };
}

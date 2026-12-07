// Two upserts of the same new document can both miss the find and both insert; the unique index
// keeps one and the other fails with E11000 (duplicate key). By then the document exists, so the
// same update run again matches it and does what the caller asked. Sentry
// CAMBIO-URUGUAY-BACKEND-25 (2026-11-26): PUT /api/me/bankos-favorites answered 500 with
// mongo_code 11000. On login `stores/bankosFavorites.ts` PUTs the merged list right away, and the
// assignment that merged it schedules the same PUT 800 ms later: a first PUT slower than that, for an
// account with no document yet, overlaps the second. The other per-account stores do the same.

/** E11000 / E11001: the write lost a race on a unique index. */
export function isDuplicateKeyError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  return code === 11000 || code === 11001
}

/** Runs an upsert keyed on a unique field, once more if a concurrent insert won the race. */
export async function retryUpsertRace<T>(upsert: () => Promise<T>): Promise<T> {
  try {
    return await upsert()
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error
    return upsert()
  }
}

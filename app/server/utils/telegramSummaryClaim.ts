/**
 * El resumen diario de Telegram, una vez por persona y por día.
 *
 * La tarea `telegram:summary` corre en los dos workers que llevan las tareas del sitio
 * (server/utils/workerInstance.ts), a la misma hora, así que hasta el 21/12/2026 cada usuario con
 * Telegram vinculado recibía el resumen dos veces. Cada envío se reclama antes con una escritura
 * atómica sobre el usuario («este día ya es mío»): el otro worker encuentra el día tomado y lo
 * saltea. Si el envío falla, el reclamo se devuelve, para que una corrida posterior pueda mandarlo.
 */

/** Lo que usa el reclamo de UserModel: `updateOne` con su resultado. */
export interface SummaryClaimModel {
  updateOne(
    filter: Record<string, unknown>,
    update: Record<string, unknown>
  ): PromiseLike<{ modifiedCount: number }> | { exec(): Promise<{ modifiedCount: number }> }
}

async function run(
  q: PromiseLike<{ modifiedCount: number }> | { exec(): Promise<{ modifiedCount: number }> }
) {
  return 'exec' in q ? q.exec() : q
}

export function summaryDay(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** ¿Este worker se quedó con el envío del día? */
export async function claimSummary(
  model: SummaryClaimModel,
  uid: string,
  day: string
): Promise<boolean> {
  const result = await run(
    model.updateOne(
      { _id: uid, telegramSummaryDay: { $ne: day } },
      { $set: { telegramSummaryDay: day } }
    )
  )
  return result.modifiedCount === 1
}

/** El envío falló: el día vuelve a lo que era, sin pisar un reclamo de otro día. */
export async function releaseSummary(
  model: SummaryClaimModel,
  uid: string,
  day: string,
  previous: string | null
): Promise<void> {
  await run(
    model.updateOne(
      { _id: uid, telegramSummaryDay: day },
      { $set: { telegramSummaryDay: previous } }
    )
  )
}

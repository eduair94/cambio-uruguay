// Qué informe ya salió: colección `creator_reports` en la base del backend, un documento por
// creador y mes. pm2 lanza un job de cron apenas lo registra o lo resucita, a cualquier hora, así
// que esto es lo único que impide mandarle dos veces el mismo mes a alguien.
//
// El documento se RESERVA antes de mandar (índice único creador+mes) y se completa después. Si el
// envío falla la reserva se borra y la corrida siguiente reintenta; si el proceso muere en el medio,
// la reserva queda y ese mes no se reintenta solo: preferimos un informe perdido a uno duplicado.
import { Schema } from "mongoose";
import { MongooseServer } from "../database";

const schema = new Schema(
  {
    creatorId: { type: String, required: true },
    month: { type: String, required: true },
    claimedAt: { type: Date, required: true },
    sentAt: { type: Date, default: null },
  },
  { strict: false }
);
schema.index({ creatorId: 1, month: 1 }, { unique: true });

const model = () => MongooseServer.getInstance("creator_reports", schema).getModel();

/** `true` si el mes ya salió (o quedó reservado por una corrida anterior). */
export async function alreadySent(creatorId: string, month: string): Promise<boolean> {
  return !!(await model().exists({ creatorId, month }));
}

/** Reserva el mes. `false` si otra corrida ya lo tenía. */
export async function claimMonth(creatorId: string, month: string): Promise<boolean> {
  // Espera a que exista el índice único: es lo que vuelve atómica la reserva.
  await model().init();
  try {
    await model().create({ creatorId, month, claimedAt: new Date() });
    return true;
  } catch (e: any) {
    if (e?.code === 11000) return false;
    throw e;
  }
}

export async function markSent(creatorId: string, month: string): Promise<void> {
  await model().updateOne({ creatorId, month }, { $set: { sentAt: new Date() } });
}

export async function releaseClaim(creatorId: string, month: string): Promise<void> {
  await model().deleteOne({ creatorId, month, sentAt: null });
}

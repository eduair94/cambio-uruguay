// Un documento en la base del backend: la foto calculada que sirve GET /salario-real.
import { Schema } from "mongoose";
import { MongooseServer } from "../database";
import type { SalarioRealSnapshot } from "./build";

const KEY = "uy";
const schema = new Schema({ key: String, doc: Schema.Types.Mixed }, { strict: false });
const db = () => MongooseServer.getInstance("salario_real_snapshots", schema);

export async function loadSalarioReal(): Promise<SalarioRealSnapshot | null> {
  const rows = await db().aggregate([{ $match: { key: KEY } }, { $limit: 1 }]);
  return (rows[0]?.doc as SalarioRealSnapshot | undefined) ?? null;
}

export async function saveSalarioReal(doc: SalarioRealSnapshot): Promise<void> {
  await db().updateOne({ key: KEY }, { key: KEY, doc });
}

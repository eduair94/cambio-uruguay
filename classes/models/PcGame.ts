import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { PcGameDoc } from "../pcgames/types";

// PÚBLICA: los juegos de PC y sus requisitos, comparables con el directorio de computadoras. La escribe
// `sync_pc_games.ts` y la lee `/api/computadoras/juegos`. Una ficha de Steam que no es un juego publicable
// queda como `skipped`, para no volver a pedirla en cada corrida. Espejo: app/server/models/PcGame.ts.
const PcGameSchema = new Schema({ slug: { type: String, required: true }, steamId: Number, readAt: String }, { strict: false, id: false });
PcGameSchema.index({ slug: 1 }, { unique: true });

export const PcGameModel = appModel<PcGameDoc & { skipped?: true }>("PcGame", PcGameSchema, "pcgames");

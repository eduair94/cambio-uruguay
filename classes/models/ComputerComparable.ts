import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { ComparableGroup } from "../computadoras/types";

// PÚBLICA: los avisos con los que se calculó cada mediana del directorio de computadoras, un documento
// por grupo (la misma pieza usada, o las máquinas iguales). La escribe `sync_computadoras.ts` y la lee
// `/api/computadoras/comparables`. Espejo: app/server/models/ComputerComparable.ts.
const ComputerComparableSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
ComputerComparableSchema.index({ id: 1 }, { unique: true });

export const ComputerComparableModel = appModel<ComparableGroup>("ComputerComparable", ComputerComparableSchema, "computercomparables");

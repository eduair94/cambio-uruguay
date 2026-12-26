// Lo averiguado de cada residencial (Google Maps, punto y sitio web), un documento por ficha en la base
// del APP. Lo escribe `sync_residenciales.ts` a medida que llega cada respuesta; el app lee de acá las
// fotos y las frases del sitio web de una ficha (app/server/models/ResidencialProfile.ts).
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { ResidencialProfile } from "../residenciales/types";

const ResidencialProfileSchema = new Schema(
  {
    homeId: { type: String, required: true, unique: true },
    google: { type: Schema.Types.Mixed, default: null },
    googleDay: { type: String, default: null },
    point: { type: Schema.Types.Mixed, default: null },
    pointDay: { type: String, default: null },
    site: { type: Schema.Types.Mixed, default: null },
    siteDay: { type: String, default: null },
  },
  { timestamps: true }
);

export const ResidencialProfileModel = appModel<ResidencialProfile>("ResidencialProfile", ResidencialProfileSchema, "residencialprofiles");

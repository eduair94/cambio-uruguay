import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { PublicCarPartsReport } from "../autos/publicTypes";

// Pública: un documento por modelo con la calificación de repuestos de cada año que tiene avisos
// (classes/autos/repuestosGrade.ts). La lee la ficha y la vista rápida de /autos-usados-uruguay por
// /api/cars/repuestos/<marketSlug>. Sin títulos ni vendedores de Mercado Libre: sólo conteos y precios.
const CarPartsReportSchema = new Schema({
  marketSlug: { type: String, required: true },
  brand: { type: String, required: true },
  model: { type: String, required: true },
  readAt: { type: String, required: true },
  years: { type: Schema.Types.Mixed, default: [] },
}, { autoCreate: false, autoIndex: false });
CarPartsReportSchema.index({ marketSlug: 1 }, { unique: true });

export const CarPartsReportModel = appModel<PublicCarPartsReport>("CarPartsReport", CarPartsReportSchema, "carpartsreports");

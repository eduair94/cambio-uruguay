import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { PartOffer } from "../computadoras/types";

// PÚBLICA (menos `sellerId`, que la API no entrega): una fila por oferta vigente de una pieza de PC,
// nueva o usada, de una tienda, de Mercado Libre o de Marketplace. La leen `/componentes-pc-uruguay` y
// `/armar-pc-uruguay`. Espejo: app/server/models/ComputerPartOffer.ts.
// `minimize: false`: sin eso Mongoose no guarda `facts` cuando está vacío (un gabinete, una fuente que
// no dice los watts) y quien lee la fila encuentra `undefined`.
const ComputerPartOfferSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false, minimize: false });
ComputerPartOfferSchema.index({ id: 1 }, { unique: true });
ComputerPartOfferSchema.index({ role: 1, priceUsd: 1 });

export const ComputerPartOfferModel = appModel<PartOffer>("ComputerPartOffer", ComputerPartOfferSchema, "computerpartoffers");

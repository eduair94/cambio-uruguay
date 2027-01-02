import { Schema } from "mongoose";
import { appModel } from "../appdb";

// APP DB, PRIVADA: las semanas que se preguntaron y cuya respuesta no pasó los controles (`currency-video-pages`).
export interface VideoWeekTry {
  week: string;
  tries: number;
  lastAt: Date;
}

const VideoWeekTrySchema = new Schema({ week: { type: String, required: true, unique: true }, tries: { type: Number, default: 0 }, lastAt: { type: Date, required: true } }, { versionKey: false });

export const VideoWeekTryModel = appModel<VideoWeekTry>("VideoWeekTry", VideoWeekTrySchema, "videoweektries");

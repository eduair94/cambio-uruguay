// Un solo documento, pisado en cada lectura: la planilla del INE ya trae la serie entera.
import { IneRentSnapshotModel } from "../models/IneRentSnapshot";
import { INE_RENTS_KEY, type IneRentSnapshot } from "./types";

export async function saveIneRents(snapshot: IneRentSnapshot): Promise<void> {
  await IneRentSnapshotModel.updateOne({ key: INE_RENTS_KEY }, { $set: { ...snapshot, key: INE_RENTS_KEY } }, { upsert: true });
}

export async function loadIneRents(): Promise<IneRentSnapshot | null> {
  return IneRentSnapshotModel.findOne({ key: INE_RENTS_KEY }).lean<IneRentSnapshot>().exec();
}

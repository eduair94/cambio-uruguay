// Reads the shops for sale of InfoCasas, Casasweb and Mercado Libre, with the readers of the warehouse directory. It is
// the first step of `currency-negocios-nichos`: a portal that fails leaves what was read in the last days.
import { harvestCasaswebWarehouses } from "../depositos/sources/casasweb";
import { harvestInfoCasasWarehouses } from "../depositos/sources/infocasas";
import { harvestMlWarehouses } from "../depositos/sources/mercadolibre";
import { type DepositoHarvest, safely } from "../depositos/sources/shared";
import type { ShopSale } from "./types";
import { buildShopSales, SHOP_SALE_LISTS } from "./ventas";

/**
 * The Mercado Libre bridge is free from :13 to :22 of the hours this job may start at; every hourly job has its own minute.
 * pm2 also starts a job when it is registered, at any minute: then that portal waits for the next run.
 */
const ML_FROM = 13, ML_UNTIL = 22;
export function mlDeadline(now: Date): number | null {
  const minute = now.getUTCMinutes();
  return minute >= ML_FROM && minute < ML_UNTIL - 2 ? now.getTime() - (minute * 60 + now.getUTCSeconds()) * 1_000 + ML_UNTIL * 60_000 : null;
}

export interface ShopSaleHarvest {
  rows: ShopSale[];
  sources: { source: string; ok: boolean; listings: number; note: string }[];
}
export async function harvestShopSales(usdUyu: number, now = new Date()): Promise<ShopSaleHarvest> {
  const deadlineAt = mlDeadline(now);
  const skipped: DepositoHarvest = { readings: [], ok: false, complete: false, note: "fuera de su horario" };
  // Three different servers: none waits for another.
  const runs = await Promise.all([
    safely(harvestInfoCasasWarehouses({}, SHOP_SALE_LISTS)),
    safely(harvestCasaswebWarehouses({}, SHOP_SALE_LISTS)),
    deadlineAt === null ? skipped : safely(harvestMlWarehouses({ deadlineAt }, SHOP_SALE_LISTS)),
  ]);
  return {
    rows: buildShopSales(runs.flatMap(({ readings }) => readings), usdUyu),
    sources: ["infocasas", "casasweb", "mercadolibre"].map((source, i) => ({ source, ok: runs[i]!.ok, listings: runs[i]!.readings.length, note: runs[i]!.note })),
  };
}

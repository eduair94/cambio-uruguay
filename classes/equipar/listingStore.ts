// The store of a directory whose rows are the shared equipar row in a collection of its own
// (cortadoras, contenedores, equipos solares, tecnología). Each of them had copied the same four functions;
// "everything is rewritten except `firstSeen`, which only the insert writes" and the prune are one rule.
import type { Model } from "mongoose";
import { repairStoredFacebookTitles } from "../retail/fbTitleStore";
import type { EquiparListingRow } from "./listings";
import { equiparListingPruneCutoff, equiparListingUpsert } from "./store";

const LISTING_BATCH = 500;

/** `specs` is each directory's own: what a title says of a monitor is not the sheet of a scooter. */
type SharedListingRow = Omit<EquiparListingRow, "specs">;

export interface ListingStore<Row extends SharedListingRow> {
  /** How many rows the last good runs left fresh: the thin-run guard compares against this. */
  countFresh(today: string): Promise<number>;
  save(rows: readonly Row[], today: string): Promise<{ written: number; pruned: number }>;
  /** Stored Marketplace titles that still carry a contact (classes/retail/fbTitleStore.ts), cleaned in place. */
  repairTitles(today: string): Promise<number>;
}

/** `freshDays`: how long a row stays in the directory after the last run that saw it. */
export function listingStore<Row extends SharedListingRow>(model: Model<any>, freshDays: number): ListingStore<Row> {
  return {
    async countFresh(today) {
      const since = new Date(Date.parse(`${today}T12:00:00Z`) - freshDays * 86_400_000).toISOString().slice(0, 10);
      return model.countDocuments({ lastSeen: { $gte: since }, suspect: false });
    },
    async save(rows, today) {
      let written = 0;
      for (let at = 0; at < rows.length; at += LISTING_BATCH) {
        const batch = rows.slice(at, at + LISTING_BATCH).map(equiparListingUpsert);
        await model.bulkWrite(batch as any, { ordered: false });
        written += batch.length;
      }
      const pruned = await model.deleteMany({ lastSeen: { $lt: equiparListingPruneCutoff(today) } });
      return { written, pruned: pruned.deletedCount ?? 0 };
    },
    repairTitles: (today) => repairStoredFacebookTitles(model, equiparListingPruneCutoff(today)),
  };
}

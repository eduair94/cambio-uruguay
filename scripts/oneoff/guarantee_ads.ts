/**
 * How many live rental adverts name each guarantee: `adShare` and `GUARANTEE_ADS` of
 * app/utils/rentGuarantees.ts. Run it on the server (it needs APP_MONGO_URI):
 *
 *   npm run guarantee_ads
 *
 * NEVER WRITES: one `find` over the adverts that state a guarantee (26.263 rows in 15 s, 29/12/2026).
 */
import "dotenv/config";
import { appConnection, appDbConfigured } from "../../classes/appdb";
import { countGuaranteeAds, type GuaranteeAd } from "../../classes/rentals/guaranteeAds";

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI required");
  const connection = appConnection();
  await connection.asPromise();
  const texts: string[] = [];
  const cursor = connection.collection("rentallistings").find(
    { "guarantees.0": { $exists: true } },
    {
      projection: { _id: 0, "offers.identity.guaranteeText": 1, "offers.details.guaranteeText": 1, "offers.identity.description": 1, "offers.details.description": 1 },
      batchSize: 1000,
      maxTimeMS: 120_000,
    },
  );
  for await (const row of cursor) texts.push(((row as unknown as GuaranteeAd).offers ?? []).map(offerText).join("\n"));
  const { total, anyInsurerPct, shares } = countGuaranteeAds(texts);
  console.log(JSON.stringify({ total, anyInsurerPct, shares }, null, 2));
  await connection.close();
}

/** The dedicated field, labelled so the reader sees it, and the advert's own text. */
function offerText(offer: NonNullable<GuaranteeAd["offers"]>[number]): string {
  const field = offer.details?.guaranteeText || offer.identity?.guaranteeText;
  return `${field ? `Garantía: ${field}. ` : ""}${offer.details?.description || offer.identity?.description || ""}`;
}

main().catch(error => {
  console.error("[guarantee-ads]", error instanceof Error ? error.message : error);
  process.exit(1);
});

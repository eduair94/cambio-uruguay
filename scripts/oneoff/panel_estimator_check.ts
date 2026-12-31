// Read-only: builds the estimator from production, as the daily job would, and compares its answers with
// the whole model. Prints the size of what is stored and the milliseconds of an answer.
//   npm run panel_estimator_check
import "dotenv/config";
import { appConnection } from "../../classes/appdb";
import { answerWith, seasonOf, stepsOf, type EstimatorQuestion } from "../../classes/propertypanel/estimator";
import { buildPanel } from "../../classes/propertypanel/rows";
import { dayOf, rentalSpells } from "../../classes/propertypanel/spells";
import { loadPanelMarket, loadPanelMeta } from "../../classes/propertypanel/store";
import { buildTimeModel } from "../../classes/propertypanel/time";
import { bedroomsKey } from "../../classes/propertyyield/observations";
import { loadSeasonalListings } from "../../classes/propertyyield/store";

async function main(): Promise<void> {
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  await appConnection().asPromise();
  const now = new Date();
  const [market, spells, seasonal, previous] = await Promise.all([loadPanelMarket(now), rentalSpells(now), loadSeasonalListings(now.toISOString()), loadPanelMeta()]);
  const time = { ...buildTimeModel(spells.spells, spells.range, previous?.timeCheck), live: spells.live, spells: spells.spells, range: spells.range, today: dayOf(now.toISOString()), departures: 0 };
  const started = Date.now(), { estimator: { homes, model } } = buildPanel({ now: now.toISOString(), usdUyu: previous!.usdUyu, ...market, seasonal, time });
  console.log(JSON.stringify({ buildSeconds: Math.round((Date.now() - started) / 1_000), homes: homes.length, modelKb: Math.round(JSON.stringify(model).length / 1_024), zones: model.zones.length, zonesWith10: model.zones.filter(zone => zone.rent >= 10).length }));

  console.log(model.zones.filter(zone => zone.department !== "Montevideo" && zone.department !== "Canelones").map(zone => `${zone.department}/${zone.name} ${zone.rent}/${zone.sale}`).join("; "));
  const ask = (operation: "rent" | "sale", department: string, zone: string, type: string, bedrooms: number, areaM2: number | null, over: Partial<EstimatorQuestion> = {}) => {
    const question = { operation, department, zone, propertyType: type, bedrooms, bathrooms: 1, areaM2, garage: false, furnished: false, brandNew: false, asking: null, ...over } as EstimatorQuestion & { operation: "rent" | "sale" };
    const place = model.zones.find(row => row.department === department && row.name === zone);
    if (!place) return console.log(operation, zone, "unknown zone");
    for (const step of stepsOf(place)) {
      const here = homes.filter(row => row.operation === operation && row.home.scopes[step[0]] === step[1] && row.home.propertyType === type && Math.abs(row.home.bedrooms - bedroomsKey(bedrooms)!) <= 1);
      const from = performance.now(), answer = answerWith(model, question, place, step, here), ms = Math.round(performance.now() - from);
      if (!answer) continue;
      const { comparables, time: weeks, ...rest } = answer;
      return console.log(operation, zone, type, bedrooms, areaM2, JSON.stringify({ read: here.length, ms, ...rest, uyu: Math.round(answer.usd * model.usdUyu), weeks: weeks.map(row => `${row.source} ${row.at.map(at => `${at.gapPct}%:${at.fromWeeks}-${at.halfWeeks}-${at.toWeeks}`).join(" ")}`) }));
    }
    console.log(operation, zone, type, bedrooms, "too few");
  };
  for (const operation of ["rent", "sale"] as const) {
    ask(operation, "Montevideo", "Pocitos", "apartamento", 2, 65, { garage: true });
    ask(operation, "Montevideo", "Cordón", "apartamento", 1, 42);
    ask(operation, "Montevideo", "Carrasco", "casa", 4, 250, { garage: true, bathrooms: 3 });
    ask(operation, "Maldonado", "Punta del Este", "apartamento", 2, 80);
    ask(operation, "Canelones", "Solymar", "casa", 3, 120);
    ask(operation, "Salto", "Salto", "casa", 2, null);
  }
  for (const [zone, type, bedrooms] of [["Punta del Este", "apartamento", 2], ["Punta del Este", "casa", 3], ["Piriápolis", "casa", 2], ["La Barra", "casa", 4]] as const) {
    const place = model.zones.find(row => row.department === "Maldonado" && row.name === zone);
    console.log("season", zone, type, bedrooms, place ? JSON.stringify(seasonOf({ propertyType: type, bedrooms } as EstimatorQuestion, place, seasonal, now.toISOString().slice(0, 10))) : "unknown zone");
  }
}
main().then(() => process.exit(0), error => { console.error(error); process.exit(1); });

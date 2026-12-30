// Sólo lee. Mide el modelo de tiempo (classes/propertypanel/time.ts) con las bajas y los avisos reales de alquiler.
//   npm run panel_time_check
import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: "app/.env", quiet: true });
import { appConnection } from "../../classes/appdb";
import { rentalSpells } from "../../classes/propertypanel/spells";
import { buildTimeModel } from "../../classes/propertypanel/time";

async function main(): Promise<void> {
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  await appConnection().asPromise();
  const { spells, range } = await rentalSpells(new Date());
  const started = Date.now(), { model, check } = buildTimeModel(spells, range);
  console.log(`avisos ${spells.length}, bajas ${Math.round(spells.reduce((sum, row) => sum + (row.end <= range.to ? row.gone : 0), 0))}, días ${range.to - range.from + 1}, ${Date.now() - started} ms`);
  for (const portal of check.portals) console.log(JSON.stringify(portal));
  const home = { source: "infocasas", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2, gapPct: 0 };
  const show = (label: string, over: object) => {
    const e = model.of({ ...home, ...over });
    console.log(`  ${label}: ${e ? `1 de 4 en ${e.fromWeeks ?? "26+"}, la mitad en ${e.halfWeeks ?? "26+"}, 3 de 4 en ${e.toWeeks ?? "26+"} semanas, ${e.tier}, n=${e.n} ${e.scope}` : "sin datos"}`);
  };
  for (const source of ["infocasas", "elpais", "mercadolibre", "casasweb", "facebook"]) show(`Pocitos 2 dorm, ${source}`, { source });
  for (const gapPct of [-20, -10, 0, 10, 25]) show(`Pocitos 2 dorm, precio ${gapPct} %`, { gapPct });
  for (const neighborhood of ["Cordón", "Centro", "Carrasco", "Sayago", "Malvín"]) show(neighborhood, { neighborhood });
  for (const department of ["Maldonado", "Canelones", "Rivera"]) show(department, { department, neighborhood: "" });
  show("Carrasco, casa 4 dorm", { neighborhood: "Carrasco", propertyType: "casa", bedrooms: 4 });
}

main().then(() => process.exit(0)).catch(error => {
  console.error(error instanceof Error ? `${error.name} ${error.message.slice(0, 120)}` : "Error");
  process.exit(1);
});

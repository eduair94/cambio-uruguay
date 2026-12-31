// Prueba manual del lector de fichas por Chrome (classes/rentals/mlBrowser.ts): pasa el muro y lee
// una ficha real. Uso: RENTALS_ML_CDP=http://127.0.0.1:9333 npx ts-node scripts/oneoff/ml_browser_probe.ts [URL]
// Sin URL usa una búsqueda y toma el primer aviso. No escribe en la base.
import { closeMlBrowser, readMlPage } from "../../classes/rentals/mlBrowser";

const LISTING = "https://listado.mercadolibre.com.uy/alquileres";

async function main(): Promise<void> {
  const listing = await readMlPage(LISTING);
  if (!listing) throw new Error("no se pasó el muro en la búsqueda");
  const links = [...listing.matchAll(/https:\/\/[^"' ]*MLU-\d+/g)].map((match) => match[0]);
  const url = process.argv[2] || links[0];
  if (!url) throw new Error("la búsqueda no trajo avisos");
  const started = Date.now();
  const html = await readMlPage(url);
  console.log(
    JSON.stringify({
      url,
      ok: Boolean(html),
      ms: Date.now() - started,
      length: html?.length ?? 0,
      expenses: Boolean(html && /Gastos comunes/i.test(html)),
    }),
  );
}

main()
  .then(() => closeMlBrowser())
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error("fallo", error instanceof Error ? error.message : error);
    await closeMlBrowser();
    process.exit(1);
  });

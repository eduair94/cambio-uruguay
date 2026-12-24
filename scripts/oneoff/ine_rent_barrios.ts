// La foto de respaldo de los alquileres firmados por barrio → app/utils/ineBarrioRentsData.json.
//
//   npm run ine_rent_barrios            escribe la foto
//   npm run ine_rent_barrios -- --dry   sólo la muestra
//
// El dato vivo lo escribe el job diario `currency-ine-rents`; esto sólo renueva lo que la página
// muestra si la base no contesta.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fetchIneRents } from "../../classes/inerents/refresh";

const OUT = join(__dirname, "..", "..", "app", "utils", "ineBarrioRentsData.json");

async function main(): Promise<void> {
  const snapshot = await fetchIneRents();
  console.log(snapshot.period, snapshot.montevideo, `${snapshot.barrios.length} barrios`);
  if (process.argv.includes("--dry")) return;
  await writeFile(OUT, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log("escrito", OUT);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

// npm run parts_grade_report [-- --from-file=<registros.json>[,<más.json>]] [--years=2008-2024]
//
// Calibra los cortes de la calificación de repuestos (classes/autos/repuestosGrade.ts). SÓLO LEE:
//   - sin --from-file, los relevamientos v2 de producción (APP DB `carpartsprices`, el `.env` local
//     apunta a producción: por eso este script nunca escribe);
//   - con --from-file, registros v2 guardados de una muestra (la salida de un relevamiento de prueba).
// Califica cada modelo en los años pedidos e imprime, por grupo, la distribución de easeScore y
// costIndex, cuántos modelo-año quedan «difícil» y qué piezas los llevan ahí: lo que hay que revisar
// a mano en Mercado Libre antes de mover un corte (una pieza que existe con otro nombre se arregla en
// su regla de título, no en el corte).
import "dotenv/config";
import fs from "fs";
import type { CarPartsRecord } from "../../classes/autos/repuestos";
import { gradeModelYears, PARTS_GRADE_POLICY } from "../../classes/autos/repuestosGrade";
import { quantile } from "../../classes/autos/stats";

const argument = (name: string): string | undefined =>
  process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

async function loadRecords(): Promise<CarPartsRecord[]> {
  const files = argument("from-file");
  if (files) return files.split(",").flatMap(file => JSON.parse(fs.readFileSync(file, "utf8")) as CarPartsRecord[]);
  const { loadCarPartsRecords } = await import("../../classes/autos/store");
  return loadCarPartsRecords();
}

const pct = (values: number[]): string => values.length
  ? [0.1, 0.33, 0.5, 0.67, 0.9].map(p => quantile(values, p).toFixed(2)).join(" / ")
  : "sin datos";

async function main(): Promise<void> {
  const records = (await loadRecords()).filter(record => record.version === 2);
  const [from, to] = (argument("years") ?? "2008-2024").split("-").map(Number) as [number, number];
  const years = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  const reports = gradeModelYears(records, new Map(records.map(record => [record.marketSlug, years])), new Map());
  console.log(`${records.length} modelos v2, años ${from}–${to}; política ${JSON.stringify(PARTS_GRADE_POLICY)}`);

  const all = [...reports.values()].flatMap(report => report.years.map(year => ({ slug: report.marketSlug, ...year })));
  for (const group of ["choque", "mecanica"] as const) {
    const scores = all.flatMap(entry => entry.groups[group].easeScore ?? []);
    const costs = all.flatMap(entry => entry.groups[group].costIndex ?? []);
    const labels = all.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.groups[group].ease ?? "sin calificar";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});
    console.log(`\n${group}: easeScore p10/p33/p50/p67/p90 ${pct(scores)} · costIndex ${pct(costs)}`);
    console.log(`  ${JSON.stringify(labels)}`);
  }
  const total = all.flatMap(entry => entry.grade.costIndex ?? []);
  console.log(`\ntotal costIndex p10/p33/p50/p67/p90 ${pct(total)} (los terciles fijan cheapBelow / pricyFrom)`);
  const totals = all.reduce<Record<string, number>>((acc, entry) => {
    acc[`${entry.grade.ease ?? "-"}/${entry.grade.cost ?? "-"}`] = (acc[`${entry.grade.ease ?? "-"}/${entry.grade.cost ?? "-"}`] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`total ease/cost ${JSON.stringify(totals)}`);

  // Los «difícil», con las piezas que no se encontraron: la lista para revisar a mano.
  const hard = all.filter(entry => entry.grade.ease === "dificil");
  console.log(`\n${hard.length} modelo-año difíciles:`);
  const missing = new Map<string, number>();
  for (const entry of hard) {
    const gone = entry.parts.filter(part => part.state === "sin_oferta").map(part => part.key);
    const scarce = entry.parts.filter(part => part.state === "escasa").map(part => part.key);
    for (const key of gone) missing.set(key, (missing.get(key) ?? 0) + 1);
    console.log(`  ${entry.slug} ${entry.year}: sin oferta [${gone.join(", ")}] escasas [${scarce.join(", ")}]`);
  }
  console.log(`\npiezas sin oferta entre los difíciles: ${JSON.stringify(Object.fromEntries([...missing].sort((a, b) => b[1] - a[1])))}`);
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error(error);
    process.exit(1);
  });

// Fichas de /apps-hechas-en-uruguay versionadas en el repo (`classes/apps-uy/fichas/<slug>.json`).
// La base (`hechasenuyapps`) sigue siendo lo que lee el app; esto es otra forma de cargarla: un commit que
// pasa la CI y el deploy (`sync_apps_uy.js --seed-only`) la escribe, sin abrir la base a mano. Así suma
// una app el ejecutor diario cuando alguien la propone por el buzón. Un archivo manda sobre su ficha: si
// se la edita con `apps_uy_upsert`, el próximo deploy la vuelve al archivo, salvo si está oculta.
import fs from "fs";
import path from "path";
import type { AppUy, AppUyInput } from "./types";
import { planUpsert } from "./upsert";
import { validateAppUy } from "./validate";

export const APPS_UY_SEED_REL = path.join("classes", "apps-uy", "fichas");

/** La carpeta de fichas: desde la raíz del repo (pm2, deploy) o relativa a este archivo (ts-node, dist). */
export function seedDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), APPS_UY_SEED_REL),
    path.resolve(__dirname, "fichas"),
    path.resolve(__dirname, "..", "..", "..", APPS_UY_SEED_REL),
  ];
  return candidates.find(dir => fs.existsSync(dir)) ?? null;
}

export interface SeedFile {
  file: string;
  input: AppUyInput | null;
  errors: string[];
}

/** Cada `<slug>.json` de la carpeta, parseado y validado; el nombre del archivo tiene que ser el slug. */
export function readSeedFichas(dir: string | null = seedDir()): SeedFile[] {
  if (!dir) return [];
  return fs
    .readdirSync(dir)
    .filter(file => file.endsWith(".json"))
    .sort()
    .map(file => {
      let input: AppUyInput;
      try {
        input = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as AppUyInput;
      } catch (error) {
        return { file, input: null, errors: [`JSON inválido: ${(error as Error).message}`] };
      }
      const errors = validateAppUy(input);
      if (`${input.slug}.json` !== file) errors.push(`el archivo tiene que llamarse ${input.slug}.json`);
      return { file, input, errors };
    });
}

/** Una baja es deliberada: la carga automática no puede revertirla. */
export function planSeedWrite(existing: AppUy | null, input: AppUyInput, now: string) {
  if (existing?.status === "hidden") return null;

  const { doc, changed } = planUpsert(existing, input, now, "repo");
  if (!changed.length) return null;

  // Si la ficha se ocultó después de leerla, el reemplazo no debe encontrarla.
  // El alta también es sólo inserción: no pisa una ficha creada entre lectura y escritura.
  return existing
    ? { kind: "replace" as const, filter: { slug: input.slug, status: existing.status }, doc, changed }
    : { kind: "insert" as const, filter: { slug: input.slug }, doc, changed };
}

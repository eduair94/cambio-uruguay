// Carga o edita fichas de /apps-hechas-en-uruguay en la base del APP (`hechasenuyapps`).
//
//   npm run apps_uy_upsert -- fichas.json            # valida y muestra qué cambiaría (no escribe)
//   npm run apps_uy_upsert -- fichas.json --write    # escribe
//   npm run apps_uy_upsert -- --hide <slug> --write  # baja (deja de servirse, no se borra)
//
// El JSON es una ficha (AppUyInput) o un array. Si UNA no pasa classes/apps-uy/validate.ts, no se
// escribe ninguna. Dry-run por defecto: el .env local apunta a la base de PRODUCCIÓN.
import "dotenv/config";
import fs from "fs";
import { appConnection, appDbConfigured } from "../../classes/appdb";
import { AppUyModel } from "../../classes/models/AppUy";
import type { AppUy, AppUyInput } from "../../classes/apps-uy/types";
import { planUpsert } from "../../classes/apps-uy/upsert";
import { validateAppUy } from "../../classes/apps-uy/validate";

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const hideAt = args.indexOf("--hide");
  const by = process.env.APPS_UY_BY || "script";
  if (!appDbConfigured()) {
    console.error("APP_MONGO_URI no está: las fichas viven en la base del app.");
    return 1;
  }
  const now = new Date().toISOString();

  if (hideAt >= 0) {
    const slug = args[hideAt + 1];
    const existing = slug ? await AppUyModel.findOne({ slug }).lean<AppUy>() : null;
    if (!existing) {
      console.error(`No existe la ficha «${slug}».`);
      return 1;
    }
    const { _id, ...rest } = existing as AppUy & { _id?: unknown };
    void _id;
    const { doc, changed } = planUpsert(rest, { ...rest, status: "hidden" }, now, by);
    console.log(`${slug}: ${changed.length ? changed.join(", ") : "ya estaba oculta"}`);
    if (write && changed.length) await AppUyModel.replaceOne({ slug }, doc);
    return 0;
  }

  const file = args.find(a => !a.startsWith("--"));
  if (!file) {
    console.error("Falta el archivo JSON.");
    return 1;
  }
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as AppUyInput | AppUyInput[];
  const inputs = Array.isArray(raw) ? raw : [raw];

  let bad = 0;
  const slugs = new Set<string>();
  for (const input of inputs) {
    const errors = validateAppUy(input);
    if (slugs.has(input.slug)) errors.push("slug repetido en el archivo");
    slugs.add(input.slug);
    if (errors.length) {
      bad++;
      console.error(`✗ ${input.slug}\n  - ${errors.join("\n  - ")}`);
    }
  }
  if (bad) {
    console.error(`\n${bad} ficha(s) con errores: no se escribe nada.`);
    return 1;
  }

  let writes = 0;
  for (const input of inputs) {
    const existing = await AppUyModel.findOne({ slug: input.slug }).lean<AppUy>();
    const prev = existing ? (({ _id, ...rest }) => (void _id, rest))(existing as AppUy & { _id?: unknown }) : null;
    const { doc, changed } = planUpsert(prev as AppUy | null, input, now, by);
    console.log(`${changed.length ? "•" : "="} ${input.slug}: ${changed.length ? changed.join(", ") : "sin cambios"}`);
    if (!changed.length) continue;
    writes++;
    if (write) await AppUyModel.replaceOne({ slug: input.slug }, doc, { upsert: true });
  }
  console.log(write ? `\n${writes} ficha(s) escritas.` : `\n${writes} ficha(s) cambiarían. Agregá --write para escribir.`);
  return 0;
}

main()
  .then(async code => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(code);
  })
  .catch(async error => {
    console.error(error);
    process.exit(1);
  });

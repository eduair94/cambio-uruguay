// Residenciales y hogares para personas mayores (pm2 `currency-residenciales`, los lunes) para
// /residenciales-para-adultos-mayores-uruguay: las tres listas oficiales del MSP y el MIDES unidas en una
// ficha por establecimiento (classes/residenciales/), en UN documento de la base del APP
// (`residencialessnapshots`).
//
// No pisa lo publicado si una lista no se pudo leer o vino corta (sale con 1): una lista cortada haría
// decir a la página que residenciales habilitados dejaron de estarlo.
//
// Además pone al día lo que se sabe de cada uno fuera de las listas (`residencialprofiles`,
// classes/residenciales/profiles.ts): ficha de Google Maps, punto en el mapa y sitio web. Se guarda por
// ficha apenas llega, así una corrida cortada no vuelve a pagar nada, y si falla se publican igual las
// listas con lo que ya se sabía.
// `--dry-run` lee y muestra sin escribir; `--json=<archivo>` guarda además el documento.
import "./sentry_job";
import "dotenv/config";

import { appConnection, appDbConfigured } from "./classes/appdb";
import { uyDay } from "./classes/armadores/build";
import { ResidencialProfileModel } from "./classes/models/ResidencialProfile";
import { geocodeBranch } from "./classes/bcuregistry/geocode";
import { askGeocoder } from "./classes/rentals/facebookGeocode";
import { ResidencialesSnapshotModel } from "./classes/models/ResidencialesSnapshot";
import { barrioOf, lookUpBarrios } from "./classes/residenciales/barrio";
import { RESIDENCIAL_OPT_OUT, STATUS_ORDER, buildEntries, keepIds, listsAreThin } from "./classes/residenciales/build";
import { placesGateway } from "./classes/residenciales/places";
import { GEOCODER, publishEntries, refreshProfiles, republishEntries } from "./classes/residenciales/profiles";
import { OPEN_DATA_MONTH, readOfficialLists } from "./classes/residenciales/sources";
import { RESIDENCIALES_KEY, type ResidencialEntry, type ResidencialesSnapshot, type ResidencialProfile } from "./classes/residenciales/types";
import { surveySite } from "./classes/residenciales/website";

const GOOGLE_BASE = process.env.ARMADORES_GMAPS_URL || process.env.STORES_GMAPS_URL || "http://127.0.0.1:2221";
/** La primera corrida pide unas 370 fichas; después, las que vencen. El tope es por si algo las vence a todas. */
const GOOGLE_PER_RUN = 500;
const SITES_MINUTES = 25;

const storedProfiles = async (): Promise<ResidencialProfile[]> =>
  appDbConfigured() ? ResidencialProfileModel.find().select({ _id: 0 }).lean<ResidencialProfile[]>().exec() : [];

/** Con `--dry-run` no se guarda nada y tampoco se pregunta: Google cobra cada pedido (`--refresh` lo pide igual). */
async function profilesOf(entries: ResidencialEntry[], day: string, dryRun: boolean): Promise<{ profiles: Map<string, ResidencialProfile>; down: string[] }> {
  const stored = await storedProfiles();
  if (dryRun && !process.argv.includes("--refresh")) return { profiles: new Map(stored.map(profile => [profile.homeId, profile])), down: [] };
  const { profiles, done, down } = await refreshProfiles(
    entries, stored, day,
    {
      google: placesGateway(GOOGLE_BASE),
      locate: async ({ address, area, locality, department }) => {
        const { point } = await geocodeBranch(address!, department === "Montevideo" ? department : (area ?? locality ?? department), department, askGeocoder);
        return point && { lat: point.latitude, lng: point.longitude };
      },
      survey: website => surveySite(website, day),
      save: async profile => {
        if (!dryRun) await ResidencialProfileModel.updateOne({ homeId: profile.homeId }, { $set: profile }, { upsert: true });
      },
    },
    { google: GOOGLE_PER_RUN, sitesUntil: Date.now() + SITES_MINUTES * 60_000 }
  );
  console.log(`[residenciales] hoy: ${done.google} fichas de Google, ${done.points} direcciones ubicadas, ${done.sites} sitios web leídos`);
  return { profiles, down };
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured() && !dryRun) {
    console.error("[residenciales] APP_MONGO_URI no está definida: el directorio vive en la base del app. No se corre.");
    process.exit(1);
  }
  const previous = appDbConfigured()
    ? await appConnection().asPromise().then(() => ResidencialesSnapshotModel.findOne({ key: RESIDENCIALES_KEY }).lean<ResidencialesSnapshot>().exec())
    : null;

  let failed = false;
  const now = new Date();
  const day = uyDay(now);
  const lists = await readOfficialLists();
  console.log(
    `[residenciales] habilitados ${lists.licensed.map(edition => `${edition.month}: ${edition.homes.length}`).join(", ")}; ` +
      `certificado social ${lists.social.length} (${lists.socialDate}); registro ${lists.registry.length}`
  );
  const thin = listsAreThin(lists, previous);
  if (thin) {
    console.error(`[residenciales] ${thin}; no se pisa lo publicado.`);
    process.exit(1);
  }

  const optedOut = buildEntries(lists, [], []).length - buildEntries(lists, []).length;
  if (optedOut < RESIDENCIAL_OPT_OUT.length) console.warn(`[residenciales] ${RESIDENCIAL_OPT_OUT.length} bajas anotadas y ${optedOut} fichas afuera: revisar RESIDENCIAL_OPT_OUT.`);

  const inMontevideo = buildEntries(lists, []).filter(entry => entry.department === "Montevideo" && entry.address);
  const { barrios, asked, answered } = await lookUpBarrios(inMontevideo.map(entry => entry.address!), previous?.barrios ?? [], day, barrioOf());
  const listed = keepIds(buildEntries(lists, barrios), previous?.entries ?? []);
  // Lo que se averigua de cada uno es un agregado: si falla, las listas oficiales se publican igual.
  const looked = await profilesOf(listed, day, dryRun).catch(error => {
    console.error("[residenciales] no se pudieron poner al día los perfiles:", error instanceof Error ? error.message : error);
    failed = true;
    return null;
  });
  for (const service of new Set([...(looked?.down ?? []), ...(answered ? [] : [GEOCODER])])) {
    console.error(`[residenciales] ${service} no contesta: queda lo anterior, con su fecha.`);
    failed = true;
  }
  const before = previous?.entries ?? [];
  const retired = previous?.retired ?? [];
  const entries = looked ? publishEntries(listed, looked.profiles, [...before, ...retired]) : republishEntries(listed, before, retired);
  const current = new Set(entries.map(entry => entry.id));
  const count = (status: string): number => entries.filter(entry => entry.status === status).length;
  console.log(`[residenciales] ${entries.length} fichas: ${STATUS_ORDER.map(status => `${status} ${count(status)}`).join(", ")}`);
  console.log(`[residenciales] barrio en ${barrios.filter(lookup => lookup.barrio).length} de ${barrios.length} direcciones de Montevideo (${asked} preguntadas hoy)`);

  const having = (what: "google" | "lat" | "website"): number => entries.filter(entry => entry[what] !== null).length;
  console.log(
    `[residenciales] en Google ${having("google")}, con punto ${having("lat")}, con sitio web ${having("website")}, ` +
      `con fotos ${entries.filter(entry => entry.photos.length).length}`
  );

  const snapshot: ResidencialesSnapshot = {
    key: RESIDENCIALES_KEY,
    generatedAt: now.toISOString(),
    readAt: day,
    editions: { licensed: lists.licensed[0].month, licensedUrl: lists.licensedUrl, social: lists.socialDate, registry: OPEN_DATA_MONTH },
    entries,
    barrios,
    retired: [...before.map(({ id, slug }) => ({ id, slug })), ...retired].filter(({ id, slug }) => slug && !current.has(id)),
  };
  if (dryRun) {
    const jsonOut = process.argv.find(arg => arg.startsWith("--json="))?.slice("--json=".length);
    if (jsonOut) (await import("fs")).writeFileSync(jsonOut, JSON.stringify(snapshot, null, 2));
    process.exit(0);
  }
  await ResidencialesSnapshotModel.updateOne({ key: RESIDENCIALES_KEY }, { $set: snapshot }, { upsert: true });
  console.log(`[residenciales] guardado ${snapshot.generatedAt}`);
  process.exit(failed ? 1 : 0);
}

main().catch(error => {
  console.error("[residenciales] falló:", error instanceof Error ? error.message : error);
  process.exit(1);
});

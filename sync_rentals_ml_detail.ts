// Lee la ficha propia de los avisos de Mercado Libre del directorio de alquileres para traer sus
// gastos comunes, el pin de su mapa, los dormitorios, las fotos, la descripción, el día en que se
// publicó y la tienda oficial que lo publica, que la tarjeta de búsqueda no trae
// (classes/rentals/mlDetail.ts). Con presupuesto: primero los avisos nunca leídos, después las
// viviendas de Montevideo, cada aviso una vez por mes.
//
// Escribe la colección privada `rentalmldetails` y completa en `rentallistings` sólo el
// `commonExpenses` VACÍO del mismo aviso, la coordenada VACÍA de su propiedad, una galería más
// larga que la que el aviso ya tiene, su `publishedAt` vacío y su vendedor si era el genérico
// "Mercado Libre"; la descripción, sólo con `RENTALS_ML_DETAIL_TEXT=1` y sólo si el aviso no tiene.
// La cosecha los reaplica al volver a ver el aviso.
//
// Con el `publishedAt` mueve también el `freshAt` de una propiedad de un solo aviso, como lo
// calcularía la cosecha, y antes de leer repara hasta 1.000 que quedaron con el día en que la vimos
// primero (`repairMlFreshAt`, `freshAtRepaired` en el resumen, y `freshAtError` si falló sin cortar
// la corrida): el filtro "publicado en los últimos N días" lee el `freshAt` guardado.
//
// Las fichas se piden directo a mercadolibre.com.uy desde el VPS, con la UA del bot y 2 s entre
// pedidos —como currency-autos-detail (:11), que lee de la misma IP—; por eso esta corre a los :35.
// Cinco fallas seguidas cortan la corrida: un portal que empieza a negarse no se insiste.
//
// Y una corrida cuyas relecturas pierden lo que las lecturas anteriores decían (la mitad de 20 o más
// sin el pin, las fotos, los dormitorios o los gastos comunes que tenían guardados) NO se guarda y sale
// con 1: es la página de ML la que cambió, no los avisos, y guardarla borraría esos campos
// (`mlRereadRefusal`). Lo que ya escribió en `rentallistings` sólo completó campos vacíos.
//
// --dry-run lee y muestra, sin escribir.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import {
  ML_DETAIL_COLLECTION,
  ML_DETAIL_STALL,
  mlDetailExpenses,
  mlDetailStalled,
  mlDetailTargets,
  mlDetailTextEnabled,
  mlPhotoCount,
  mlPhotosToKeep,
  mlRereadRefusal,
  parseMlOfficialStore,
  parseMlRentalBedrooms,
  parseMlRentalDescription,
  parseMlRentalExpenses,
  parseMlRentalGallery,
  parseMlRentalImages,
  parseMlRentalPin,
  parseMlRentalPublishedAgo,
  runMlFreshAtRepair,
  saveMlDetails,
  writeMlDetailBedrooms,
  writeMlDetailDescription,
  writeMlDetailExpenses,
  writeMlDetailImages,
  writeMlDetailPublishedAt,
  writeMlDetailSeller,
  type MlDetailStated,
  type MlRentalDetail,
} from "./classes/rentals/mlDetail";
import { writeDetailPin } from "./classes/rentals/detailPins";
import { closeMlBrowser, mlBrowserConfigured, readMlGallery, readMlPage } from "./classes/rentals/mlBrowser";
import { fetchText, sleep } from "./classes/rentals/net";
import { RENTAL_META_KEY } from "./classes/rentals/types";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  await appConnection().asPromise();
  const now = new Date();
  const meta = await appConnection().collection("rentalmetas").findOne({ key: RENTAL_META_KEY }, { projection: { usdUyu: 1 } });
  const usdUyu = Number(meta?.usdUyu) || 0;
  // First, up to 1.000 one-advert properties whose freshAt kept the day we first saw them after the
  // page gave the publication day (`repairMlFreshAt`). Its failure fails nothing: the reads go on,
  // and the error goes in the summary line (`freshAtError`), where a repair failing every hour shows.
  const { repaired: freshAtRepaired, error: freshAtError } = await runMlFreshAtRepair(1_000, dryRun);
  // 240 since 2026-10-08: 120 read in ~4 min with zero failures run after run (autos-detail reads
  // ML from this same IP at up to 400 an hour), and at 120 the ~29.000 adverts took ten days.
  const targets = await mlDetailTargets(now, number("RENTALS_ML_DETAIL_MAX", 240));
  // The description is always stored; this decides whether it goes on the advert.
  const publishText = mlDetailTextEnabled();
  const summary = {
    targets: targets.length, rereads: targets.filter(target => target.reread).length, read: 0, stated: 0, zeroOrAbsent: 0,
    unreadable: 0, failed: 0, implausible: 0, written: 0, pinned: 0, located: 0, bedrooms: 0, bedroomsWritten: 0,
    withImages: 0, wholeGalleries: 0, galleriesKept: 0, photos: 0, galleriesWritten: 0, withDescription: 0, descriptionsWritten: 0, publishedAt: 0,
    publishedAtWritten: 0, officialStores: 0, sellersWritten: 0, freshAtRepaired, freshAtError, publishText, note: "",
  };
  if (!targets.length) {
    console.log(`[rentals-ml-detail] sin fichas pendientes ${JSON.stringify({ freshAtRepaired, freshAtError, dryRun })}`);
    return;
  }
  const gapMs = number("RENTALS_ML_DETAIL_GAP_MS", 2_000);
  const deadline = Date.now() + number("RENTALS_ML_DETAIL_MINUTES", 10) * 60_000;
  const rows: MlRentalDetail[] = [];
  // Each read beside what its stored row stated, for the reread guard after the loop.
  const reads: Array<{ before?: MlDetailStated; after: MlRentalDetail }> = [];
  let consecutiveFailures = 0;
  for (const target of targets) {
    if (Date.now() >= deadline) { summary.note = "presupuesto de tiempo agotado"; break; }
    if (consecutiveFailures >= 5) { summary.note = "cinco fallas seguidas: Mercado Libre no está contestando"; break; }
    let failure = "";
    // Con `RENTALS_ML_CDP` la ficha se lee por el Chrome de la casa (`mlBrowser.ts`): pedirla con
    // fetch desde el box, aunque lleve las cookies del pase, vuelve al muro de captcha.
    let html: string | null;
    if (mlBrowserConfigured()) {
      html = await readMlPage(target.url);
      if (!html) failure = "muro de captcha sin pasar";
    } else {
      html = await fetchText(target.url, { retries: 1, timeoutMs: 20_000, onFailure: reason => { failure = reason; } });
    }
    const readAt = new Date().toISOString();
    const stated = html ? parseMlRentalExpenses(html) : undefined;
    if (!html || stated === undefined) {
      // Not saved: a failed read must not blank what an earlier one stated. Without a fresh
      // successful row the advert is simply a target again next run.
      consecutiveFailures++;
      if (html) summary.unreadable++; else summary.failed++;
      if (failure) summary.note = failure;
    } else {
      consecutiveFailures = 0;
      summary.read++;
      const pin = parseMlRentalPin(html);
      const bedrooms = parseMlRentalBedrooms(html);
      let images = parseMlRentalImages(html);
      if (images && mlBrowserConfigured() && mlPhotoCount(html) > images.length) {
        const gallery = await readMlGallery(target.listingId.replace(/^mercadolibre:/, ""));
        const every = gallery ? parseMlRentalGallery(gallery, images) : null;
        if (every) { images = every; summary.wholeGalleries++; }
      }
      const kept = mlPhotosToKeep(images ?? [], mlPhotoCount(html), target.storedImages);
      if (kept === target.storedImages) summary.galleriesKept++;
      const description = parseMlRentalDescription(html);
      const publishedAt = parseMlRentalPublishedAgo(html, readAt);
      const officialStore = parseMlOfficialStore(html);
      const row: MlRentalDetail = {
        listingId: target.listingId,
        readAt,
        amount: stated?.amount ?? null,
        currency: stated?.currency ?? null,
        latitude: pin?.latitude ?? null,
        longitude: pin?.longitude ?? null,
        bedrooms,
        images: [...kept],
        // Written together, nulls included: `mlDetailIsCurrent` reads them as one field.
        description,
        publishedAt,
        officialStore,
        ok: true,
      };
      rows.push(row);
      // The guard judges what the page gave, not what was kept from before.
      reads.push({ before: target.stated, after: { ...row, images: images ?? [] } });
      if (publishedAt) {
        summary.publishedAt++;
        if (!dryRun && (await writeMlDetailPublishedAt(target, publishedAt))) summary.publishedAtWritten++;
      }
      if (officialStore) {
        summary.officialStores++;
        if (!dryRun && (await writeMlDetailSeller(target, officialStore))) summary.sellersWritten++;
      }
      if (description) {
        summary.withDescription++;
        if (publishText && !dryRun && (await writeMlDetailDescription(target, description))) summary.descriptionsWritten++;
      }
      if (images) {
        summary.withImages++;
        summary.photos += images.length;
        if (!dryRun && (await writeMlDetailImages(target, images))) summary.galleriesWritten++;
      }
      if (bedrooms !== null) {
        summary.bedrooms++;
        if (!dryRun && (await writeMlDetailBedrooms(target, bedrooms))) summary.bedroomsWritten++;
      }
      if (pin) {
        summary.pinned++;
        if (!dryRun && (await writeDetailPin(target, pin))) summary.located++;
      }
      if (!stated) summary.zeroOrAbsent++;
      else {
        summary.stated++;
        const offer = await appConnection()
          .collection("rentallistings")
          .findOne({ key: target.key }, { projection: { offers: 1 } });
        const own = (offer?.offers ?? []).find((row: { listingId?: string }) => row.listingId === target.listingId);
        const expenses = own ? mlDetailExpenses(stated, { price: Number(own.price), currency: own.currency }, usdUyu) : null;
        if (!expenses) summary.implausible++;
        else if (!dryRun && (await writeMlDetailExpenses(target, expenses))) summary.written++;
      }
    }
    await sleep(gapMs);
  }
  // Nothing of this run is saved when its rereads blank what earlier reads stated: the first reads
  // of the same run come from the same changed page, and unsaved they are simply read again.
  const refusal = mlRereadRefusal(reads);
  if (refusal) summary.note = [`nada guardado, la ficha de Mercado Libre cambió: ${refusal}`, summary.note].filter(Boolean).join("; ");
  if (!dryRun && !refusal) await saveMlDetails(rows);
  await closeMlBrowser();
  const stored = dryRun ? 0 : await appConnection().collection(ML_DETAIL_COLLECTION).countDocuments({ amount: { $gt: 0 } });
  const pins = dryRun ? 0 : await appConnection().collection(ML_DETAIL_COLLECTION).countDocuments({ latitude: { $type: "number" } });
  const photos = dryRun ? 0 : await appConnection().collection(ML_DETAIL_COLLECTION).countDocuments({ "images.0": { $exists: true } });
  // How far the one reread of every page for its text has gone (~240 more an hour).
  const texts = dryRun ? 0 : await appConnection().collection(ML_DETAIL_COLLECTION).countDocuments({ description: { $exists: true } });
  console.log(`[rentals-ml-detail] ${JSON.stringify({ ...summary, dryRun, withExpensesStored: stored, withPinStored: pins, withImagesStored: photos, withTextReadStored: texts })}`);
  // Exit 1, so the failed run shows in pm2 and the next one reads the same pages again.
  if (refusal && !dryRun) throw new Error(`relecturas sin guardar: ${refusal}`);
  // A blocked reader used to end well every hour (`mlDetailStalled`).
  const since = new Date(now.getTime() - ML_DETAIL_STALL.days * 86_400_000).toISOString();
  const recent = dryRun ? Infinity : await appConnection().collection(ML_DETAIL_COLLECTION).countDocuments({ readAt: { $gte: since } });
  if (mlDetailStalled(targets.length, recent)) throw new Error(`Mercado Libre no deja leer las fichas: ${recent} en ${ML_DETAIL_STALL.days} días`);
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("[rentals-ml-detail] fallo", error instanceof Error ? error.message : error);
    process.exit(1);
  });

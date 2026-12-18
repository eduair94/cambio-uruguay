// Qué avisos se miran y en qué orden. Sin red ni base: lo arma `sync_computadoras_photos.ts` con lo
// que cargó.
//
// Se mira una MÁQUINA de Facebook que el directorio publica y a la que el texto (título + ficha) le
// dejó algo sin decir. Primero las que no tienen ni procesador ni placa: son las que hoy no tienen
// índice de rendimiento y quedan al fondo de «de mejor a peor». Después las que tienen el procesador
// a medias («i5» sin modelo) o les falta la memoria o el disco.
//
// Mercado Libre queda afuera: de un usado sólo se tiene la foto de portada (la ficha no se puede
// leer, docs/app/COMPUTADORAS.md), y la portada es el equipo, no su ficha.
import { createHash } from "crypto";
import { isMachineKind, type ComputerPhotoRead, type ComputerSpecs, type MachineKind, type RawComputerListing } from "../types";
import { COMPUTER_PHOTOS_VERSION } from "./schema";

/**
 * Todas las que copia `currency-fb-photos` (`FB_PHOTOS_MAX_PER_ITEM`): la captura de la ficha suele
 * ser la ÚLTIMA foto del aviso, después de las del equipo.
 */
export const PHOTOS_PER_LISTING = 12;

/** 0: el texto ya lo dice todo. 1: sin procesador ni placa (sin índice). 2: le falta algo. */
export type PhotoNeed = 0 | 1 | 2;

export function photoNeed(specs: ComputerSpecs): PhotoNeed {
  if (!isMachineKind(specs.kind)) return 0;
  const dedicated = !!specs.gpu && !specs.gpu.integrated;
  if (!specs.cpu && !dedicated) return 1;
  return !specs.cpu?.slug || !specs.ramGb || !specs.storage.length ? 2 : 0;
}

/** La huella de una galería: si el vendedor cambia las fotos, el aviso se vuelve a mirar. */
export function photoSig(names: readonly string[]): string {
  return createHash("sha1").update([...names].sort().join("\n")).digest("hex").slice(0, 16);
}

export interface PhotoQueueSubject {
  slug: string;
  itemId: string;
  kind: MachineKind;
  need: 1 | 2;
  /** Nombres en el bucket, en el orden de la galería. */
  photos: string[];
  photoSig: string;
  firstSeen: string;
  /** Fallas seguidas que ya lleva (0 si nunca se miró). */
  failures: number;
}

export interface PhotoQueueInput {
  /** Los avisos leídos SÓLO con su texto: lo que una foto ya aportó no cuenta como dicho. */
  listings: ReadonlyArray<{ raw: Pick<RawComputerListing, "slug" | "source" | "sourceId" | "firstSeen" | "lastSeen">; specs: ComputerSpecs }>;
  /** Las fotos copiadas de cada aviso de Facebook a la venta, por id (`loadItemPhotos`). */
  galleries: ReadonlyMap<string, readonly string[]>;
  reads: ReadonlyMap<string, Pick<ComputerPhotoRead, "version" | "found" | "photoSig" | "nextTryAt" | "failures">>;
  /** `AAAA-MM-DD`: sólo lo visto desde ese día (lo que el directorio publica). */
  freshCut: string;
  now: Date;
}

export function buildPhotoQueue(input: PhotoQueueInput): PhotoQueueSubject[] {
  const nowIso = input.now.toISOString();
  const queue: Array<PhotoQueueSubject & { seen: boolean }> = [];
  for (const { raw, specs } of input.listings) {
    if (raw.source !== "facebook" || raw.lastSeen < input.freshCut) continue;
    const need = photoNeed(specs);
    if (!need) continue;
    const photos = (input.galleries.get(raw.sourceId) ?? []).slice(0, PHOTOS_PER_LISTING);
    if (!photos.length) continue;
    const sig = photoSig(photos);
    const previous = input.reads.get(raw.slug);
    // Una falla espera su turno aunque la galería haya cambiado: sin esto, los mismos avisos rotos
    // encabezan la cola cada hora (la lección de la cola de Casasweb).
    if (previous?.nextTryAt && previous.nextTryAt > nowIso) continue;
    if (previous?.found && previous.version === COMPUTER_PHOTOS_VERSION && previous.photoSig === sig) continue;
    queue.push({ slug: raw.slug, itemId: raw.sourceId, kind: specs.kind as MachineKind, need, photos, photoSig: sig, firstSeen: raw.firstSeen, failures: previous?.failures ?? 0, seen: !!previous });
  }
  queue.sort((a, b) => a.need - b.need || Number(a.seen) - Number(b.seen) || (a.firstSeen < b.firstSeen ? 1 : a.firstSeen > b.firstSeen ? -1 : 0) || (a.slug < b.slug ? -1 : 1));
  return queue.map(({ seen: _seen, ...subject }) => subject);
}

const DAY = 86_400_000;
/** Espera después de la falla N (1, 2, 3, ≥ 4). */
const RETRY_DAYS = [1, 3, 7, 30];
/** Fotos que no se pudieron usar no cambian mañana; el aviso sale del directorio antes. */
const NO_PHOTOS_DAYS = 30;

export function nextPhotoTry(reason: "no_photos" | "no_answer" | "unreadable_answer", failures: number, now: Date): string {
  const days = reason === "no_photos" ? NO_PHOTOS_DAYS : RETRY_DAYS[Math.min(Math.max(failures, 1), RETRY_DAYS.length) - 1]!;
  return new Date(now.getTime() + days * DAY).toISOString();
}

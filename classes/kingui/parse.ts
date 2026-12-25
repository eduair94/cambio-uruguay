import { createHash } from "crypto";
import { formatKinguiHours } from "./hours";
import type {
  KinguiBrand,
  KinguiCatalog,
  KinguiOffer,
  KinguiPoint,
  KinguiProduct,
} from "./types";

const BANK_IDS: Record<string, string> = {
  oca: "oca",
  bro: "brou",
  brou: "brou",
  bbva: "bbva",
  santander: "santander",
  scotia: "scotiabank",
  scotiabank: "scotiabank",
  itau: "itau",
  elpais: "elpais",
  clubelpais: "elpais",
  mercadopago: "mercadopago",
  anda: "anda",
  ANDA: "anda",
  BBVA: "bbva",
  Itaú: "itau",
  Santander: "santander",
  "Scotia AMEX": "scotiabank",
  "Club El País": "elpais",
};

export function normalizeBrandName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeBrandIdentity(value: string): string {
  return normalizeBrandName(value.replace(/&/g, " y ")).replace(/\s+/g, "");
}

function object(value: unknown, label: string): any {
  if (typeof value === "string") {
    if (!value.trim()) return {};
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`${label} no es JSON válido`);
    }
  }
  if (!value || typeof value !== "object")
    throw new Error(`${label} está ausente`);
  return value;
}

function jsonConstant(html: string, name: string): unknown {
  const marker = `const ${name} =`;
  const startMarker = html.indexOf(marker);
  if (startMarker < 0)
    throw new Error(`No se encontró const ${name} en el HTML de Kingui`);
  const start = startMarker + marker.length;
  const end = html.indexOf("\nconst ", start);
  if (end < 0) throw new Error(`No se encontró el final de const ${name}`);
  const raw = html.slice(start, end).trim().replace(/;$/, "");
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`const ${name} no contiene JSON válido`);
  }
}

function stringConstant(html: string, name: string): string | null {
  const match = html.match(new RegExp(`const ${name} = "([^"]+)"`));
  return match?.[1] || null;
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

/**
 * El enlace a la ficha de Google Maps del local, sólo si es de Google (`maps.google.com/?cid=…` en
 * los 1.380 medidos el 21/12/2026). Cualquier otra cosa se descarta: la página lo publica como botón.
 */
export function googleMapsUrl(value: unknown): string | null {
  const url = text(value)?.trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    if (!/^(maps\.google\.com|www\.google\.com|google\.com|maps\.app\.goo\.gl)$/i.test(parsed.hostname))
      return null;
    if (/^(www\.)?google\.com$/i.test(parsed.hostname) && !parsed.pathname.startsWith("/maps"))
      return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function brandId(name: string): string {
  return `kingui-${createHash("sha1").update(normalizeBrandIdentity(name)).digest("hex").slice(0, 20)}`;
}

function emptyBrand(name: string, category: string): KinguiBrand {
  return {
    id: brandId(name),
    name,
    category: category || "Otros",
    subcategory: null,
    logoUrl: null,
    rating: null,
    reviewCount: null,
    priceLevel: null,
    address: null,
    location: null,
    points: [],
    mapsUrl: null,
    googleMapsUrl: null,
    website: null,
    instagram: null,
    locationCount: null,
    needsReview: false,
    firstSeenAt: null,
    offers: [],
    sources: [],
  };
}

// Un emisor que Tengui agrega de un día para el otro (el 25/12/2026 fue "anda") no puede tumbar
// la corrida entera: sus ofertas se dejan afuera, sin inventarle un banco, y la corrida avisa.
let unknownIssuers: Set<string> = new Set();

function canonicalBank(sourceBank: string): string | null {
  const bank = BANK_IDS[sourceBank];
  if (!bank) {
    unknownIssuers.add(sourceBank);
    return null;
  }
  return bank;
}

function offerKey(offer: KinguiOffer): string {
  return [
    offer.sourceId || "",
    offer.bankId,
    offer.percentage ?? "",
    offer.extra ?? "",
    normalizeBrandName(offer.cardLabel),
  ].join("|");
}

function addOffer(brand: KinguiBrand, offer: KinguiOffer): void {
  let existing = brand.offers.find(
    (candidate) => offerKey(candidate) === offerKey(offer),
  );
  if (!existing) {
    const candidates = brand.offers.filter(
      (candidate) =>
        candidate.bankId === offer.bankId &&
        candidate.percentage === offer.percentage &&
        candidate.extra === offer.extra &&
        (!candidate.cardLabel || !offer.cardLabel) &&
        (!candidate.sourceId || candidate.sourceId === offer.sourceId),
    );
    if (candidates.length === 1) existing = candidates[0];
  }
  if (!existing) {
    brand.offers.push(offer);
    return;
  }
  existing.sourceId = existing.sourceId || offer.sourceId;
  existing.cardLabel = existing.cardLabel || offer.cardLabel;
  if (offer.text) existing.sourceBank = offer.sourceBank;
  existing.text = offer.text || existing.text;
  existing.days = offer.days?.length ? offer.days : existing.days;
  existing.startsAt = offer.startsAt || existing.startsAt;
  existing.branchScope = offer.branchScope || existing.branchScope;
  existing.termsUrl = offer.termsUrl || existing.termsUrl;
  existing.endsAt = offer.endsAt || existing.endsAt;
  existing.conditions = offer.conditions.length
    ? offer.conditions
    : existing.conditions;
  existing.levels = offer.levels?.length ? offer.levels : existing.levels;
  existing.history = offer.history?.length ? offer.history : existing.history;
}

function addSource(
  brand: KinguiBrand,
  source: "compact" | "worker" | "native",
): void {
  if (!brand.sources.includes(source)) brand.sources.push(source);
}

function parseCompact(
  compactValue: unknown,
  brands: Map<string, KinguiBrand>,
): void {
  const compact = object(compactValue, "buscar.json");
  if (!Array.isArray(compact.ids) || !Array.isArray(compact.c))
    throw new Error("buscar.json no tiene el formato esperado");
  for (const row of compact.c) {
    if (
      !Array.isArray(row) ||
      typeof row[0] !== "string" ||
      !Array.isArray(row[3])
    ) {
      throw new Error("Fila compacta Kingui inválida");
    }
    const key = normalizeBrandIdentity(row[0]);
    const brand =
      brands.get(key) ||
      emptyBrand(row[0], typeof row[1] === "string" ? row[1] : "Otros");
    brands.set(key, brand);
    addSource(brand, "compact");
    brand.logoUrl = text(row[2]) || brand.logoUrl;
    brand.rating = finite(row[4]) ?? brand.rating;
    brand.reviewCount = finite(row[5]) ?? brand.reviewCount;
    for (const rawOffer of row[3]) {
      if (!Array.isArray(rawOffer))
        throw new Error(`Oferta compacta inválida en ${row[0]}`);
      const sourceBank = compact.ids[rawOffer[0]];
      if (typeof sourceBank !== "string")
        throw new Error(`Emisor compacto desconocido en ${row[0]}`);
      const bankId = canonicalBank(sourceBank);
      if (!bankId) continue;
      addOffer(brand, {
        bankId,
        sourceBank,
        percentage: finite(rawOffer[1]),
        extra: null,
        cardLabel: text(rawOffer[2]) || "",
        text: "",
        termsUrl: null,
        endsAt: null,
        conditions: [],
      });
    }
  }
}

function parseWorker(
  workerHtml: string,
  basesValue: unknown,
  brands: Map<string, KinguiBrand>,
): void {
  if (!workerHtml.trim()) return;
  const rows = jsonConstant(workerHtml, "DATA");
  if (!Array.isArray(rows))
    throw new Error("const DATA de Kingui no es una lista");
  const bases = object(basesValue, "bases.json");
  for (const row of rows) {
    if (!row || typeof row.n !== "string" || !Array.isArray(row.o))
      throw new Error("Fila detallada Kingui inválida");
    const key = normalizeBrandIdentity(row.n);
    const brand =
      brands.get(key) ||
      emptyBrand(row.n, typeof row.c === "string" ? row.c : "Otros");
    brands.set(key, brand);
    addSource(brand, "worker");
    brand.name = row.n;
    brand.category = text(row.c) || brand.category;
    brand.subcategory = text(row.s);
    brand.address = text(row.a);
    brand.rating = finite(row.r) ?? brand.rating;
    brand.reviewCount = finite(row.v) ?? brand.reviewCount;
    brand.priceLevel = finite(row.pr) ?? brand.priceLevel;
    brand.mapsUrl = text(row.g);
    brand.googleMapsUrl = text(row.m);
    brand.website = text(row.w);
    brand.instagram = text(row.ig);
    brand.locationCount = finite(row.nl);
    brand.needsReview = row.q === true || row.z === true;
    brand.firstSeenAt = text(row.f);
    brand.logoUrl =
      brand.logoUrl ||
      (text(row.lg)
        ? `https://descuentos-tarjetas.fab-kremer.workers.dev/${row.lg}`
        : null);
    const points: KinguiPoint[] = [];
    if (finite(row.y) !== null && finite(row.x) !== null) {
      points.push({
        address: brand.address,
        longitude: row.x,
        latitude: row.y,
      });
      brand.location = { type: "Point", coordinates: [row.x, row.y] };
    }
    for (const point of Array.isArray(row.pt) ? row.pt : []) {
      if (finite(point?.y) !== null && finite(point?.x) !== null) {
        points.push({
          address: text(point.a),
          longitude: point.x,
          latitude: point.y,
        });
      }
    }
    brand.points = points;
    for (const rawOffer of row.o) {
      const sourceBank = text(rawOffer?.t);
      if (!sourceBank)
        throw new Error(`Oferta detallada sin emisor en ${row.n}`);
      const bankId = canonicalBank(sourceBank);
      if (!bankId) continue;
      const base = text(rawOffer.i) ? bases[rawOffer.i] : null;
      addOffer(brand, {
        bankId,
        sourceBank,
        percentage: finite(rawOffer.p),
        extra: text(rawOffer.e),
        cardLabel: "",
        text: text(rawOffer.x) || "",
        termsUrl: text(base?.u),
        endsAt: text(rawOffer.h),
        conditions: Array.isArray(base?.l)
          ? base.l.filter(
              (line: unknown): line is string => typeof line === "string",
            )
          : [],
      });
    }
  }
}

function parseNative(
  nativeValue: unknown,
  brands: Map<string, KinguiBrand>,
): {
  generatedAt: string | null;
  products: KinguiProduct[];
  foreignProducts: unknown;
  endedOffers: unknown[];
} {
  const native = object(nativeValue, "catalogo.json");
  if (!Array.isArray(native.comercios))
    throw new Error("catalogo.json no tiene comercios");
  const products: KinguiProduct[] = [];
  for (const raw of Array.isArray(native.productos) ? native.productos : []) {
    const sourceBank = text(raw?.banco);
    if (!sourceBank || !text(raw?.id))
      throw new Error("Producto Kingui inválido");
    const bankId = canonicalBank(sourceBank);
    if (!bankId) continue;
    products.push({
      id: raw.id,
      bankId,
      name: text(raw.nombre) || raw.id,
      network: text(raw.red),
      level: text(raw.nivel),
      kind: text(raw.tipo),
      program: text(raw.programa),
    });
  }
  for (const row of native.comercios) {
    if (!row || typeof row.nombre !== "string" || !Array.isArray(row.ofertas))
      throw new Error("Comercio nativo Kingui inválido");
    const key = normalizeBrandIdentity(row.nombre);
    const brand =
      brands.get(key) ||
      emptyBrand(
        row.nombre,
        typeof row.rubro === "string" ? row.rubro : "Otros",
      );
    brands.set(key, brand);
    addSource(brand, "native");
    brand.nativeId = brand.nativeId || text(row.id);
    if (brand.raw)
      brand.raw = Array.isArray(brand.raw)
        ? [...brand.raw, row]
        : [brand.raw, row];
    else brand.raw = row;
    brand.name = row.nombre;
    brand.description = text(row.descripcion) || brand.description;
    brand.category = text(row.rubro) || brand.category;
    brand.subcategory = text(row.subrubro) || brand.subcategory;
    brand.subcategories = Array.isArray(row.subrubros)
      ? row.subrubros.filter(
          (value: unknown): value is string => typeof value === "string",
        )
      : brand.subcategories;
    brand.website = text(row.web) || brand.website;
    brand.instagram = text(row.instagram) || brand.instagram;
    brand.priceLevel = finite(row.precio) ?? brand.priceLevel;
    brand.logoUrl = text(row.logo)
      ? `https://descuentos-tarjetas.fab-kremer.workers.dev/${row.logo}`
      : brand.logoUrl;
    const points: KinguiPoint[] = [];
    for (const point of Array.isArray(row.sucursales) ? row.sucursales : []) {
      if (finite(point?.lat) === null || finite(point?.lng) === null) continue;
      const rating = finite(point.rating);
      const opinions = finite(point.opiniones);
      points.push({
        address: text(point.direccion),
        longitude: point.lng,
        latitude: point.lat,
        rating,
        reviewCount: opinions,
        mapsUrl: googleMapsUrl(point.maps),
        hours: formatKinguiHours(point.horario),
      });
    }
    const pointKeys = new Set(
      brand.points.map(
        (point) =>
          `${point.longitude},${point.latitude},${point.address || ""}`,
      ),
    );
    for (const point of points) {
      const key = `${point.longitude},${point.latitude},${point.address || ""}`;
      if (!pointKeys.has(key)) {
        pointKeys.add(key);
        brand.points.push(point);
      }
    }
    brand.locationCount = brand.points.length;
    if (!brand.location && brand.points[0]) {
      brand.location = {
        type: "Point",
        coordinates: [brand.points[0].longitude, brand.points[0].latitude],
      };
    }
    let ratingTotal = 0;
    let ratingWeight = 0;
    let reviewCount = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    for (const point of brand.points) {
      if (point.rating !== null && point.rating !== undefined) {
        ratingSum += point.rating;
        ratingCount++;
        if (point.reviewCount) {
          ratingTotal += point.rating * point.reviewCount;
          ratingWeight += point.reviewCount;
        }
      }
      if (point.reviewCount) reviewCount += point.reviewCount;
    }
    brand.rating =
      ratingWeight > 0
        ? ratingTotal / ratingWeight
        : ratingCount > 0
          ? ratingSum / ratingCount
          : brand.rating;
    brand.reviewCount = reviewCount || brand.reviewCount;
    const startDates: string[] = [];
    for (const rawOffer of row.ofertas) {
      const sourceBank = text(rawOffer?.banco);
      if (!sourceBank)
        throw new Error(`Oferta nativa sin emisor en ${row.nombre}`);
      const bankId = canonicalBank(sourceBank);
      if (!bankId) continue;
      const startsAt = text(rawOffer.desde);
      if (startsAt) startDates.push(startsAt);
      addOffer(brand, {
        sourceId: text(rawOffer.id),
        bankId,
        sourceBank,
        percentage: finite(rawOffer.pct),
        extra: text(rawOffer.etiqueta),
        cardLabel: "",
        text: text(rawOffer.titular) || "",
        days: Array.isArray(rawOffer.dias)
          ? rawOffer.dias.filter(
              (day: unknown): day is string => typeof day === "string",
            )
          : [],
        startsAt,
        branchScope: text(rawOffer.sucursal),
        termsUrl: text(rawOffer.link),
        endsAt: text(rawOffer.hasta),
        conditions: Array.isArray(rawOffer.condiciones)
          ? rawOffer.condiciones.filter(
              (line: unknown): line is string => typeof line === "string",
            )
          : [],
        levels: Array.isArray(rawOffer.niveles)
          ? rawOffer.niveles.map((level: any) => ({
              ...level,
              products: level?.productos || level?.products || [],
            }))
          : [],
        history: Array.isArray(rawOffer.historia) ? rawOffer.historia : [],
      });
    }
    brand.firstSeenAt =
      [brand.firstSeenAt, ...startDates]
        .filter((value): value is string => !!value)
        .sort()[0] || null;
  }
  return {
    generatedAt: text(native.generado),
    products,
    foreignProducts: native.extranjeras || [],
    endedOffers: Array.isArray(native.terminados) ? native.terminados : [],
  };
}

export function parseKinguiCatalog(input: {
  compact: unknown;
  workerHtml: string;
  bases: unknown;
  native?: unknown;
}): KinguiCatalog {
  const brands = new Map<string, KinguiBrand>();
  unknownIssuers = new Set();
  parseCompact(input.compact, brands);
  const native =
    input.native === undefined ? null : parseNative(input.native, brands);
  if (!native) parseWorker(input.workerHtml, input.bases, brands);
  if (unknownIssuers.size)
    console.warn(
      `[kingui] emisores desconocidos, sus ofertas quedan afuera: ${[...unknownIssuers].sort().join(", ")}`,
    );
  return {
    generatedAt:
      native?.generatedAt ||
      (input.workerHtml ? stringConstant(input.workerHtml, "GENERADO") : null),
    brands: [...brands.values()],
    products: native?.products || [],
    foreignProducts: native?.foreignProducts || [],
    endedOffers: native?.endedOffers || [],
  };
}

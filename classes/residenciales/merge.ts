// Une las tres listas en una ficha por establecimiento.
//
// Las listas no comparten ningún identificador, y un cruce mal hecho dice algo falso de un negocio real:
// que ya no está habilitado, o que lo está. Por eso «es el mismo» pide la dirección Y el nombre, o el
// nombre con algo más que lo confirme, y ante la duda la ficha no afirma nada.
import { addressKey, fold, lookAlike, nameKey, nearlySame, placeOf, tidyAddress, type AddressKey } from "./text";
import type { LicensedEdition, ListedHome, ResidencialEntry } from "./types";
import type { OfficialLists } from "./sources";

export type Draft = Omit<ResidencialEntry, "id" | "status"> & {
  licensed: boolean;
  key: string;
  spot: AddressKey;
};

const overlaps = (a: Set<string>, b: Set<string>): boolean => [...a].some(value => b.has(value));
const sharesStreet = (a: AddressKey, b: AddressKey): boolean =>
  [...a.words].some(word => [...b.words].some(other => nearlySame(word, other)));

/** Una lista pone la capital («Canelones») donde otra pone la localidad: sólo dos nombres propios distintos separan. */
function localitiesClash(a: { department: string; locality: string | null }, b: { locality: string | null }): boolean {
  const generic = fold(a.department);
  const [x, y] = [a, b].map(home => fold(home.locality ?? ""));
  return !!x && !!y && x !== y && x !== generic && y !== generic;
}

function sameName(a: string, b: string): boolean {
  if (nearlySame(a, b)) return true;
  // «palas atenea pocitos» y «palas atenea»; un nombre de una sola palabra corta no alcanza.
  const [short, long] = [a.split(" "), b.split(" ")].sort((x, y) => x.length - y.length);
  return short.join("").length >= 5 && short.every(word => long.some(other => nearlySame(word, other)));
}

/** En la misma puerta una palabra propia en común alcanza: «Valle Vilcabamba» y «Vilcabamba Harwood». */
const sharesOwnWord = (a: string, b: string): boolean =>
  a.split(" ").some(word => word.length >= 5 && b.split(" ").some(other => nearlySame(word, other)));

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi"];
/** «Amanda I» y «Amanda II» son dos casas de una cadena, aunque estén en la misma cuadra. */
function chainClash(a: string, b: string): boolean {
  const [x, y] = [a, b].map(key => {
    const last = key.split(" ").at(-1)!;
    return ROMAN.includes(last) ? ROMAN.indexOf(last) + 1 : /^\d$/.test(last) ? Number(last) : 0;
  });
  return x > 0 && y > 0 && x !== y;
}

/** 2516 y 2520 son la misma cuadra y vereda, 157 y 517 una errata: con el mismo nombre es la misma casa. En una ruta, el km 90 y el 91,500. */
function numbersAlmost(a: AddressKey, b: AddressKey): boolean {
  const km = (value: string): number => (value.startsWith("km") ? Number(value.slice(2)) : NaN);
  return [...a.numbers].some(x =>
    [...b.numbers].some(y => Math.abs(km(x) - km(y)) <= 2 || Math.abs(Number(x) - Number(y)) <= 10 || (x.length > 2 && [...x].sort().join("") === [...y].sort().join("")))
  );
}

/** `same`: la misma casa. `same-place`: la misma puerta con otro nombre, sin nada que diga que es el mismo negocio. */
export type Match = "same" | "same-place" | null;

export function matchHomes(a: Draft, b: Draft): Match {
  if (a.department !== b.department || chainClash(a.key, b.key)) return null;
  const phone = a.phones.some(value => b.phones.includes(value));
  const street = sharesStreet(a.spot, b.spot);
  const number = overlaps(a.spot.numbers, b.spot.numbers);
  const unnumbered = !a.spot.numbers.size || !b.spot.numbers.size;
  const doorFits = number || (street && (unnumbered || numbersAlmost(a.spot, b.spot)));
  // El teléfono confirma una puerta que no se contradice, y nada más: las listas repiten el mismo en casas
  // sin relación, y «Bv. Artigas 1308» y «Bvar. Artigas 3999» son dos aunque lo compartan.
  if (phone && doorFits) return "same";
  // El mismo kilómetro de la misma ruta es un solo lugar aunque cada lista nombre otro pueblo.
  const milestone = street && [...a.spot.numbers].some(value => value.startsWith("km") && b.spot.numbers.has(value));
  if (localitiesClash(a, b) && !milestone) return null;
  const named = sameName(a.key, b.key);
  // Un kilómetro o una manzana son un tramo y no una puerta: «Alma» y «Alba» de la ruta 8 km 30 pueden ser dos.
  const door = ![a, b].some(home => /\b(km|kil[oó]metro|ruta|manzana|mz|solar)\b/i.test(home.address ?? ""));
  if (street && number) return named || sharesOwnWord(a.key, b.key) || (door && lookAlike(a.key, b.key)) ? "same" : "same-place";
  if (!named) return null;
  if (street && doorFits) return "same";
  if (number && nearlySame(a.key, b.key)) return "same";
  // Sin una puerta que lo confirme el nombre tiene que ser igual: «El Naranjo» y «La Casa Naranja» son dos.
  if (a.key !== b.key) return null;
  // Talabi, «Bilbao N° 15» en una lista y «Bilbao 1570» en otra: el mismo nombre en la misma calle.
  // O el único de ese nombre en un pueblo.
  const town = a.department !== "Montevideo" && !!a.locality && a.locality === b.locality;
  return street || (unnumbered && (phone || town)) ? "same" : null;
}

export const draftOf = (home: ListedHome): Draft => ({
  name: home.name, department: home.department, ...placeOf(home.locality, home.department), address: tidyAddress(home.address), phones: home.phones,
  places: home.places, registeredIn: null, socialCertificate: false, lastLicensed: null, licensed: false,
  key: nameKey(home.name), spot: addressKey(home.address),
});

export type Listed = Pick<ResidencialEntry, "name" | "department" | "locality" | "area" | "address" | "phones">;
/** Una ficha ya armada, de vuelta como la fila que la originó, para cruzarla con `matchHomes`. */
export const listedOf = ({ name, department, locality, area, address, phones }: Listed): ListedHome => ({
  name, department, address, phones, locality: area && department !== "Montevideo" ? area : locality, places: null, year: null,
});

/** ¿Hay en la lista vigente algo que se le parezca aunque no alcance para decir que es el mismo? */
function hasLicensedLookalike(home: Draft, licensed: readonly Draft[]): boolean {
  return licensed.some(
    other =>
      other.department === home.department &&
      (sameName(other.key, home.key) ||
        other.phones.some(phone => home.phones.includes(phone)) ||
        (sharesStreet(other.spot, home.spot) &&
          !localitiesClash(other, home) &&
          (overlaps(other.spot.numbers, home.spot.numbers) || !other.spot.numbers.size || !home.spot.numbers.size)))
  );
}

function absorb(target: Draft, home: ListedHome): void {
  target.phones = target.phones.length ? target.phones : home.phones;
  target.places ??= home.places;
  target.address ??= tidyAddress(home.address);
  const place = placeOf(home.locality, home.department);
  target.locality ??= place.locality;
  target.area ??= place.locality === target.locality ? place.area : null;
}

/**
 * Suma a las fichas una lista en la que cada fila es un establecimiento: dos filas no caen en la misma
 * ficha (Valle Vilcabamba tiene dos habilitaciones en puertas vecinas), salvo que sean la misma fila
 * repetida, que al MIDES le pasa.
 */
function join(drafts: Draft[], homes: readonly ListedHome[], onSame: (draft: Draft, home: ListedHome) => void, fresh: (home: ListedHome) => Draft | null): void {
  const taken = new Set<Draft>();
  let pending = homes.map(home => ({ home, draft: draftOf(home) }));
  const sameDoor = (a: Draft, b: Draft): boolean => overlaps(a.spot.numbers, b.spot.numbers);
  // Primero los que coinciden en la puerta: así un parecido flojo no le quita la ficha a uno exacto.
  for (const strict of [true, false]) {
    pending = pending.filter(({ home, draft }) => {
      const fits = (other: Draft): boolean => matchHomes(other, draft) === "same" && (!strict || sameDoor(other, draft));
      const found = drafts.find(other => !taken.has(other) && fits(other)) ?? (strict ? drafts.find(fits) : undefined);
      if (!found) return true;
      taken.add(found);
      onSame(found, home);
      absorb(found, home);
      return false;
    });
  }
  const added: Draft[] = [];
  for (const { home, draft } of pending) {
    const twin = added.find(other => matchHomes(other, draft) === "same" && sameDoor(other, draft));
    if (twin) {
      absorb(twin, home);
      continue;
    }
    // En esa puerta una lista más nueva nombra otra casa: la fila vieja no se publica como si siguiera ahí.
    if (drafts.some(other => matchHomes(other, draft) === "same-place")) continue;
    const entry = fresh(home);
    if (entry) added.push(entry);
  }
  drafts.push(...added);
}

export function mergeLists(lists: Pick<OfficialLists, "licensed" | "social" | "socialDate" | "registry">): Draft[] {
  const [current, ...previous] = lists.licensed;
  const licensed = current.homes.map(home => ({ ...draftOf(home), licensed: true }));
  const drafts: Draft[] = [...licensed];
  // Estuvieron habilitados y la lista vigente nombra algo parecido: pueden ser el mismo, mudado o renombrado.
  // No se publican, tampoco por el registro, que los mostraría como si nunca hubieran pasado de ahí.
  const unsure: Draft[] = [];

  const joinEdition = (edition: LicensedEdition): void =>
    join(
      drafts, edition.homes,
      (draft, home) => {
        if (!draft.licensed && !hasLicensedLookalike(draftOf(home), licensed)) draft.lastLicensed ??= edition.month;
      },
      home => {
        const draft = draftOf(home);
        if (!hasLicensedLookalike(draft, licensed)) return { ...draft, lastLicensed: edition.month };
        unsure.push(draft);
        return null;
      }
    );
  const joinSocial = (): void =>
    join(
      drafts, lists.social,
      draft => {
        draft.socialCertificate = true;
      },
      home => ({ ...draftOf(home), socialCertificate: true })
    );

  // De la lista más nueva a la más vieja: el nombre y la dirección que quedan son los más recientes.
  const socialMonth = lists.socialDate.slice(0, 7);
  for (const edition of previous.filter(item => item.month >= socialMonth)) joinEdition(edition);
  joinSocial();
  for (const edition of previous.filter(item => item.month < socialMonth)) joinEdition(edition);
  // El registro es de varios años y repite: un residencial renovó el certificado. De a una fila, de la más
  // nueva a la más vieja, para que las renovaciones caigan en la ficha que abrió la última.
  for (const home of [...lists.registry].sort((a, b) => (b.year ?? 0) - (a.year ?? 0))) {
    join(
      drafts, [home],
      draft => {
        draft.registeredIn = Math.max(draft.registeredIn ?? 0, home.year ?? 0) || null;
      },
      () => {
        const draft = draftOf(home);
        return unsure.some(other => matchHomes(other, draft) === "same") ? null : { ...draft, registeredIn: home.year };
      }
    );
  }
  return drafts;
}

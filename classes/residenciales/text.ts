// Nombres, calles y teléfonos como los escriben las tres listas, reducidos a algo que se pueda comparar.

const DEPARTMENTS = [
  "Artigas", "Canelones", "Cerro Largo", "Colonia", "Durazno", "Flores", "Florida", "Lavalleja", "Maldonado", "Montevideo",
  "Paysandú", "Río Negro", "Rivera", "Rocha", "Salto", "San José", "Soriano", "Tacuarembó", "Treinta y Tres",
] as const;

export const fold = (text: string): string =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export const departmentNamed = (text: string): string | null => DEPARTMENTS.find(name => fold(name) === fold(text)) ?? null;

const LINKS = new Set(["de", "del", "y", "e", "en", "da", "do"]);
const ARTICLES = new Set(["la", "las", "los", "el"]);
const INITIALS = /^(ASSE|SRL|SAS|SA|[IVX]+)$/;
/**
 * Una lista vieja escribe todo en mayúsculas, o sólo el nombre propio, y el MIDES pone «De» en mayúscula.
 * «RESIDENCIAL LA CASONA DE LOS ABUELOS II» queda «Residencial La Casona de los Abuelos II».
 */
export function tidyName(raw: string): string {
  const text = raw.replace(/\(modificaci[oó]n[^)]*\)/i, "").replace(/\s+/g, " ").replace(/\s+([.,])/g, "$1").trim();
  const shouting = text === text.toUpperCase() && /\p{Lu}{4}/u.test(text);
  const calm = text.replace(/(?<!\p{L})\p{Lu}{2,}(?!\p{L})/gu, run =>
    INITIALS.test(run) || (!shouting && run.length < 4) ? run : run.charAt(0) + run.slice(1).toLowerCase()
  );
  const words = calm.split(" ");
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      const linked = index > 0 && (LINKS.has(lower) || (ARTICLES.has(lower) && LINKS.has(words[index - 1].toLowerCase())));
      return linked ? lower : word;
    })
    .join(" ");
}
/** La dirección con la misma regla; de lo que ya viene bien escrito no se toca nada. */
export const tidyAddress = (raw: string | null): string | null => (raw && /\p{Lu}{4}/u.test(raw) ? tidyName(raw) : raw);

// Los balnearios que forman Ciudad de la Costa: las listas ponen a veces la ciudad y a veces el balneario.
const COSTA = ["Barra de Carrasco", "San José de Carrasco", "Shangrilá", "Lagomar", "Solymar", "El Pinar", "El Bosque"];
const LOCALITY_ALIASES: Record<string, string> = {
  pinar: "El Pinar", "pan de aucar": "Pan de Azúcar", "ombues de la valle": "Ombúes de Lavalle", "colonia valdense": "Colonia Valdense",
  valdense: "Colonia Valdense", "col miguelete": "Colonia Miguelete", miguelete: "Colonia Miguelete", "sarandi gde": "Sarandí Grande",
  "pueblo egana": "Egaña", "colonia delta la boyada": "Colonia Delta", "km 24 giannatasio sur": "El Pinar",
  "salinas pinamar sur": "Salinas", "canelones neptunia": "Neptunia", "santa lucia": "Santa Lucía", "sarandi grande": "Sarandí Grande",
  "sarandi del yi": "Sarandí del Yi", piriapolis: "Piriápolis", atlantida: "Atlántida", "rio branco": "Río Branco",
  "nuevo berlin": "Nuevo Berlín", "san ramon": "San Ramón", "pan de azucar": "Pan de Azúcar", "ombues de lavalle": "Ombúes de Lavalle",
};
/** La localidad y, si la fila dijo uno, el balneario: «Solymar Sur» es Ciudad de la Costa, Solymar. */
export function placeOf(raw: string | null, department: string): { locality: string | null; area: string | null } {
  if (department === "Montevideo") return { locality: "Montevideo", area: null };
  const key = fold(raw ?? "").replace(/^ciudad de (?!la costa)/, "");
  // «Montevideo» en una fila de otro departamento es la oficina de quien hizo el trámite, no el lugar.
  if (!key || key === "montevideo") return { locality: null, area: null };
  if (department === "Colonia" && key === "colonia") return { locality: "Colonia del Sacramento", area: null };
  if (department === "San José" && key === "san jose") return { locality: "San José de Mayo", area: null };
  const named = LOCALITY_ALIASES[key];
  const area = department === "Canelones" ? COSTA.find(name => name === named || ` ${key} `.includes(` ${fold(name)} `)) : undefined;
  if (area || key.startsWith("ciudad de la costa")) return { locality: "Ciudad de la Costa", area: area ?? null };
  return { locality: named ?? tidyName(raw!.replace(/^ciudad de /i, "").replace(/\S+/g, word => word.charAt(0).toUpperCase() + word.slice(1))), area: null };
}

const MISSING = /^(sin dato|s\/d|-|#+)?$/i;
export const orNull = (raw: string | undefined): string | null => {
  const text = (raw ?? "").replace(/\s+/g, " ").trim();
  return MISSING.test(text) ? null : text;
};

/**
 * Los teléfonos uruguayos de una celda: fijos de 8 dígitos (2… o 4…) y celulares 09…. Lo demás que la
 * lista anota al lado (un interno, «esposa Marina») no se copia: es de una persona, no del negocio.
 */
export function phonesOf(raw: string | null): string[] {
  const found: string[] = [];
  for (const part of (raw ?? "").split(/[/–—;,|]|\s-\s|\s-|-\s|\(|\)/)) {
    const digits = part.replace(/\D/g, "").replace(/^598(?=\d{8}$)/, "");
    // Una planilla que guardó el celular como número perdió el cero de adelante.
    const phone = /^9\d{7}$/.test(digits) ? `0${digits}` : digits;
    if (/^(09\d{7}|[24]\d{7})$/.test(phone)) found.push(phone);
  }
  return [...new Set(found)];
}

// Palabras que muchas filas comparten y no distinguen a una casa de otra.
const NAME_NOISE = new Set([
  "residencial", "residenciales", "residencia", "residencias", "hogar", "hogares", "casa", "centro", "de", "del", "la", "las", "los", "el", "y",
  "ancianos", "anciano", "srl", "sas", "s", "r", "l", "sa", "a", "elepem", "para", "adultos", "mayores", "salud", "en", "dr", "dra", "asse", "hostal",
]);
/** El nombre sin el rubro: «Residencial Gerardo» y «Gerardo S.R.L.» son «gerardo». */
export function nameKey(name: string): string {
  const words = fold(name).split(" ");
  const own = words.filter(word => !NAME_NOISE.has(word));
  return (own.length ? own : words).join(" ");
}

const STREET_NOISE = new Set([
  "av", "avda", "avenida", "bv", "bvar", "blvr", "bulevar", "boulevard", "calle", "cno", "camino", "dr", "dra", "doctor", "gral",
  "general", "pte", "presidente", "cnel", "coronel", "ing", "ingeniero", "prof", "de", "del", "la", "las", "los", "el", "y", "e", "esq",
  "esquina", "entre", "casi", "sn", "s", "n", "nro", "no", "bis", "apto", "solar", "manzana", "m", "mz", "km", "ruta", "san", "santa",
]);
export interface AddressKey {
  words: Set<string>;
  numbers: Set<string>;
}
export function addressKey(address: string | null): AddressKey {
  // «Ruta 3» y «18 de Julio» llevan un número que es de la calle: sin sacarlo, dos casas de 18 de Julio
  // tendrían la misma «puerta».
  const text = fold(address ?? "")
    .replace(/\bruta (?:n |nro |numero )?(\d+)/g, "ruta$1")
    .replace(/\b\d{1,2} de (?=(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre)\b)/g, "")
    // «Km 173.500» y «Km 121,500» no comparten el 500; «Km 37000» es el 37.
    .replace(/\bkm ?(\d+)(?: \d{3}\b)?/g, (_, km: string) => `km${km.length > 3 ? km.slice(0, -3) : km}`);
  const tokens = text.split(" ").filter(Boolean);
  return {
    words: new Set(tokens.filter(token => /^([a-z]{3,}|ruta\d+)$/.test(token) && !STREET_NOISE.has(token))),
    numbers: new Set(tokens.filter(token => /^([1-9]\d{1,4}|km\d+)$/.test(token))),
  };
}

/** Distancia de edición hasta 1: «Zabala» y «Zavala», «Giro» y «Giró» ya plegado. */
export function nearlySame(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}

/** Hasta dos letras de diferencia: «Kalas» y «Kala», «Biltmore» y «Baltimore». Sólo alcanza en la misma puerta. */
export function lookAlike(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 2) return false;
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= 2;
}

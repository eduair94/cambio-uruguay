// Los departamentos que nombran las páginas de los emisores, y la prueba de «este local queda en
// otro departamento».
//
// La prueba usa CAJAS y no polígonos: un local queda fuera de un departamento sólo si cae fuera de
// su caja (con ~2 km de aire). Las cajas de vecinos se pisan, así que en el borde la respuesta es
// «no sé» y el local se queda: Las Piedras cae en la caja de Montevideo y nunca se descarta por
// «la página dice Montevideo». Santa Rosa (Canelones) sí queda fuera de ella, a 20 km.

/** La caja (sur, oeste, norte, este) de cada departamento. Copia de `app/utils/uruguayBounds.ts`
 * (`DEPARTMENT_BOXES`); la paridad la vigila `app/tests/unit/officialDepartmentsParity.test.ts`. */
export const DEPARTMENT_BOXES: Readonly<Record<string, readonly [number, number, number, number]>> = Object.freeze({
  Artigas: [-31.083, -57.891, -30.085, -55.989],
  Canelones: [-34.88, -56.494, -34.207, -55.393],
  "Cerro Largo": [-33.03, -55.356, -31.651, -53.182],
  Colonia: [-34.477, -58.433, -33.764, -56.982],
  Durazno: [-33.508, -57.201, -32.408, -55.005],
  Flores: [-33.986, -57.362, -33.119, -56.396],
  Florida: [-34.427, -56.537, -33.101, -55.098],
  Lavalleja: [-34.636, -55.625, -33.318, -54.128],
  Maldonado: [-35.032, -55.485, -33.928, -54.463],
  Montevideo: [-34.939, -56.432, -34.701, -56.017],
  Paysandú: [-32.596, -58.207, -31.452, -56.238],
  "Río Negro": [-33.441, -58.442, -32.342, -56.546],
  Rivera: [-32.111, -56.186, -30.832, -54.451],
  Rocha: [-34.802, -54.58, -33.15, -53.369],
  Salto: [-31.872, -58.084, -30.741, -56.009],
  "San José": [-34.785, -57.153, -33.832, -56.341],
  Soriano: [-33.956, -58.495, -33, -57.089],
  Tacuarembó: [-32.867, -56.684, -31.23, -54.667],
  "Treinta y Tres": [-33.461, -55.159, -32.697, -53.292],
});

/** El aire alrededor de cada caja, en grados (~2 km), el mismo del app. */
const BOX_MARGIN = 0.02;

export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const BY_NORMALIZED = new Map(Object.keys(DEPARTMENT_BOXES).map((name) => [normalize(name), name]));

/** El nombre canónico de un departamento escrito de cualquier forma («rio negro» → «Río Negro»). */
export function canonicalDepartment(value: string | null | undefined): string | null {
  if (!value) return null;
  return BY_NORMALIZED.get(normalize(value)) ?? null;
}

/**
 * Localidades y barrios que una página puede nombrar, con su departamento. Sólo nombres que no son
 * también calles de Montevideo: «Florida 1460», «Rivera 2696», «Paysandú 1100», «Maldonado 1200» o
 * «Canelones 900» son direcciones montevideanas, y leerlos como departamento descartaría locales
 * buenos. Por eso un nombre de departamento suelto NO cuenta acá (sí en `canonicalDepartment`,
 * que se usa sobre un encabezado o un campo que sólo dice el departamento).
 */
const LOCALITIES: Array<[RegExp, string]> = [
  [/\b(montevideo|pocitos|punta carretas|carrasco|malvin|buceo|cordon|ciudad vieja|parque rodo|la blanqueada|punta gorda|prado|reducto)\b/, "Montevideo"],
  [/\b(punta del este|la barra|jose ignacio|piriapolis|manantiales|punta ballena|portezuelo|punta colorada|san carlos)\b/, "Maldonado"],
  [/\b(ciudad de la costa|atlantida|santa rosa|solymar|lagomar|shangrila|el pinar|parque del plata|la floresta|las piedras|pando)\b/, "Canelones"],
  [/\b(colonia del sacramento|carmelo|nueva helvecia|nueva palmira|juan lacaze|rosario)\b/, "Colonia"],
  [/\b(la paloma|la pedrera|punta del diablo|cabo polonio|aguas dulces|chuy)\b/, "Rocha"],
  [/\bfray bentos\b/, "Río Negro"],
  [/\bmercedes\b/, "Soriano"],
];

/** El departamento que nombra un texto de dirección por su localidad («…, Punta del Este»), o null. */
export function departmentOfPlace(text: string): string | null {
  const value = normalize(text);
  for (const [pattern, department] of LOCALITIES) if (pattern.test(value)) return department;
  return null;
}

/**
 * Una lista de departamentos como la escribe un emisor («maldonado, rocha», «punta del este,
 * maldonado»). null si algún nombre no se reconoce o si son todos (un beneficio nacional no
 * restringe nada): ante la duda, no se descarta ningún local.
 */
export function departmentList(value: string | null | undefined): string[] | null {
  const parts = String(value || "")
    // Sólo comas y barras: « y » no separa nada en «Treinta y Tres».
    .split(/[,;/]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts.length) return null;
  const out = new Set<string>();
  for (const part of parts) {
    const department = canonicalDepartment(part) ?? departmentOfPlace(part);
    if (!department) return null;
    out.add(department);
  }
  if (out.size >= Object.keys(DEPARTMENT_BOXES).length) return null;
  return [...out];
}

/** ¿El punto puede estar en ese departamento? true también en el borde con un vecino. */
export function insideDepartment(lat: number, lng: number, department: string): boolean {
  const box = DEPARTMENT_BOXES[department];
  if (!box) return true;
  const [south, west, north, east] = box;
  return (
    lat >= south - BOX_MARGIN && lat <= north + BOX_MARGIN && lng >= west - BOX_MARGIN && lng <= east + BOX_MARGIN
  );
}

// Arma app/server/data/bpsPaymentPlaces.json con las dos listas oficiales de locales de pago descentralizado
// del BPS (https://www.bps.gub.uy/9542/locales-de-pago.html). No es un job: el BPS las cambia cada varios meses.
//
//   node scripts/oneoff/bps_payment_places.mjs <montevideo.pdf> <interior.pdf> <AAAA-MM-DD de la lista>
//
// Las páginas están giradas: cada columna del cuadro es una franja de `y` y cada local una de `x`. Una celda
// de varios renglones termina en la `x` de su local, así que un texto es del primer local que tiene adelante.
import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { getDocumentProxy } from "unpdf";

const [montevideo, interior, listedOn] = process.argv.slice(2);
if (extname(montevideo ?? "") !== ".pdf" || extname(interior ?? "") !== ".pdf" || !/^\d{4}-\d{2}-\d{2}$/.test(listedOn ?? "")) {
  throw new Error("uso: bps_payment_places.mjs <montevideo.pdf> <interior.pdf> <AAAA-MM-DD>");
}

const FILES = [
  { file: montevideo, bands: { network: [50, 56], code: [167, 171], name: [243, 256], department: [363, 367], area: [424, 428], address: [520, 524] } },
  { file: interior, bands: { network: [50, 56], code: [138, 142], name: [205, 225], department: [325, 329], area: [417, 421], address: [503, 507] } },
];
/** La empresa contratista del cuadro y el nombre con que la conoce la gente. */
const NETWORKS = { "ABITAB S A": "Abitab", "NUMMI SA": "Redpagos", "ASOCIACION NACIONAL DE AFILIADOS (ANDA)": "Anda", "POLAKOF Y CIA SA": "El Dorado" };
const DEPARTMENTS = ["Artigas", "Canelones", "Cerro Largo", "Colonia", "Durazno", "Flores", "Florida", "Lavalleja", "Maldonado", "Montevideo", "Paysandú", "Río Negro", "Rivera", "Rocha", "Salto", "San José", "Soriano", "Tacuarembó", "Treinta y Tres"];
/** La misma localidad escrita de otra forma en el cuadro, o sin sus tildes. */
const AREAS = {
  "Aerop. Nacional de Carrasco": "Aeropuerto de Carrasco",
  Acegua: "Aceguá", "Bella Union": "Bella Unión", Aigua: "Aiguá", Atlantida: "Atlántida", Casupa: "Casupá", Cebollati: "Cebollatí", Constitucion: "Constitución",
  "Dr. Francisco Soca": "Soca", "Estacion Jose Ignacio": "José Ignacio", "Florencio Sanchez": "Florencio Sánchez", "Frayle Muerto": "Fraile Muerto",
  "Gregorio Aznarez": "Gregorio Aznárez", Guichon: "Guichón", "Joaquin Suarez": "Joaquín Suárez", "Jose Batlle y Ordoñez": "José Batlle y Ordóñez",
  "Jose Enrique Rodo": "José Enrique Rodó", "Jose Pedro Varela": "José Pedro Varela", "Nuevo Berlin": "Nuevo Berlín", "Ombues de Lavalle": "Ombúes de Lavalle",
  "Pan de Azucar": "Pan de Azúcar", "Paso Carrasco": "Paso de Carrasco", Paysandu: "Paysandú", "Perez Castellano": "Pérez Castellano", "Pinamar-Pinepark": "Pinamar",
  Piriapolis: "Piriápolis", "Rio Branco": "Río Branco", Rodriguez: "Rodríguez", "San Jose de Carrasco": "San José de Carrasco", "San Jose de Mayo": "San José de Mayo",
  "San Ramon": "San Ramón", "Santa Lucia": "Santa Lucía", "Sarandi del Yi": "Sarandí del Yí", "Sarandi Grande": "Sarandí Grande", Shangrila: "Shangrilá",
  "Solis de Mataojo": "Solís de Mataojo", Tacuarembo: "Tacuarembó", "Tomas Gomensoro": "Tomás Gomensoro", Velazquez: "Velázquez",
};
const LOWER = new Set(["de", "del", "la", "las", "los", "y", "e", "entre", "esq", "esq.", "esquina", "a", "al", "casi", "con", "en", "s/n", "km", "km.", "bis"]);

const plain = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
/** «AVDA. ARTIGAS 813 ESQ. FERREIRA» → «Avda. Artigas 813 esq. Ferreira». Lo que ya trae minúsculas queda como está. */
const readable = text => {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if ([...letters].filter(one => one === one.toUpperCase()).length < letters.length * 0.7) return text;
  return text
    .toLowerCase()
    .split(" ")
    .map((word, index) => (index && LOWER.has(word) ? word : word.replace(/\p{L}/u, first => first.toUpperCase())))
    .join(" ");
};
/** Los barrios de Montevideo vienen «Paso de la arena»: el sitio los escribe con mayúscula en cada palabra. */
const areaName = text => {
  const name = text
    .toLowerCase()
    .split(" ")
    .map((word, index) => (index && ["de", "del", "la", "las", "los", "y"].includes(word) ? word : word.replace(/\p{L}/u, first => first.toUpperCase())))
    .join(" ")
    .replace(/-(\p{L})/gu, (_, letter) => `-${letter.toUpperCase()}`);
  return AREAS[name] ?? name;
};

const places = [];
for (const { file, bands } of FILES) {
  const document = await getDocumentProxy(new Uint8Array(readFileSync(file)));
  let department = null;
  for (let number = 1; number <= document.numPages; number++) {
    const { items } = await (await document.getPage(number)).getTextContent();
    const texts = items.filter(item => item.str.trim()).map(item => ({ x: Math.round(item.transform[4]), y: Math.round(item.transform[5]), text: item.str.trim() }));
    const header = Math.max(...texts.filter(({ text }) => text === "Empresa Contratista").map(({ x }) => x), 0);
    const inBand = ([low, high]) => texts.filter(({ x, y }) => x > header + 4 && x < 560 && y >= low && y <= high);
    const rows = [...new Set([...inBand(bands.department), ...inBand(bands.code)].map(({ x }) => x))].sort((a, b) => a - b);
    rows.forEach((row, index) => {
      const cell = band =>
        inBand(bands[band])
          .filter(({ x }) => x <= row + 1 && x > (rows[index - 1] ?? header) + 1)
          .sort((a, b) => a.x - b.x || a.y - b.y)
          .map(({ text }) => text)
          .join(" ")
          .replace(/\s+/g, " ");
      // Un nombre de local muy largo pisa la columna del departamento y el cuadro lo trae pegado a él.
      const named = DEPARTMENTS.find(one => plain(one) === plain(cell("department"))) ?? DEPARTMENTS.find(one => plain(cell("name")).endsWith(plain(one)));
      department = named ?? department;
      const network = NETWORKS[cell("network")];
      // Algunas direcciones traen pegado el teléfono del local («…esq Chimborazo 355 1696»).
      const address = readable(cell("address").replaceAll("¿", "-")).replace(/ (?:\d{9}|\d{3,4}[ .-]\d{2}[ .-]?\d{2}|\d{4}[.]\d{4})$/, "");
      if (!network || !address || !department) throw new Error(`${file} p. ${number}, x ${row}: ${JSON.stringify([cell("network"), cell("area"), cell("address")])}`);
      const area = cell("area") ? areaName(cell("area")) : "Sin barrio en la lista";
      places.push({ department, area, network, address });
    });
  }
}
const order = new Intl.Collator("es").compare;
places.sort((a, b) => order(a.department, b.department) || order(a.area, b.area) || order(a.network, b.network) || order(a.address, b.address));
const target = new URL("../../app/server/data/bpsPaymentPlaces.json", import.meta.url);
writeFileSync(target, `{\n"listedOn": "${listedOn}",\n"places": [\n${places.map(({ department, area, network, address }) => JSON.stringify([department, area, network, address])).join(",\n")}\n]\n}\n`);
console.log(places.length, "locales");

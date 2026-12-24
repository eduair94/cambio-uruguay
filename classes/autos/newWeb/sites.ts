// Los sitios uruguayos que publican el precio de sus 0 km: importadores y marcas («marca»), y
// concesionarias («concesionaria»). Relevados el 2026-12-24 uno por uno: sólo están los que muestran un
// precio al público en su propia página y cuyo robots.txt lo permite (además se vuelve a mirar en cada
// corrida). Los que piden dejar los datos, publican precio de leasing, sin IVA o para empresas, o
// rechazan a un lector identificado, no están; la lista y los motivos, en docs/app/AUTOS.md.
//
// Cada sitio se describe con patrones sobre la tira de textos de la página (./pattern.ts):
// - `cards`: la lista de modelos, con enlace, foto y, si lo tiene, precio;
// - `versions`: lo que dice la página de cada modelo. Si nombra versiones con precio, valen ésas; si
//   no, queda el «desde» de la tarjeta.
// Los servidores de enlaces y fotos que puede publicar cada uno están en ./hosts.ts.
import type { CarFuel } from "../types";
import type { NewCarOffer } from "./types";
import { readAutostore, readHyundaiModel, readShoppingDeAutos, readWooProducts } from "./readers";

export type NewCarSiteKind = "marca" | "concesionaria";

export interface NewCarSite {
  id: string;
  kind: NewCarSiteKind;
  /** Lo que se muestra como vendedor. */
  name: string;
  origin: string;
  /** La marca que vende, cuando es una sola y la página no la repite en cada nombre. */
  brand?: string;
  department?: string;
  /** Lo que usan todos sus autos, cuando la marca vende uno solo. */
  fuel?: CarFuel;
  /** El modelo, cuando la lista nombra sólo sus versiones. */
  modelPrefix?: string;
  /** Páginas de lista, desde la raíz del sitio. */
  pages?: readonly string[];
  /** Lista partida en páginas: se piden hasta la primera que no agrega nada. */
  paged?: { path: (page: number) => string; last: number };
  cards?: readonly string[];
  /** Modelos que el sitio no lista en ningún lado con un patrón legible. */
  models?: readonly { path: string; name: string }[];
  versions?: readonly string[];
  /** Abre la ficha de cada modelo sólo para tomar su foto. */
  openForPicture?: boolean;
  /** La foto del modelo en su ficha, cuando la página no la declara: la dirección es el primer grupo. */
  photo?: RegExp;
  /** Lector propio para los sitios que publican datos y no texto. */
  read?: { list?: (body: string, url: string) => NewCarOffer[]; model?: (body: string, url: string) => NewCarOffer[] };
}

const pages = (names: Readonly<Record<string, string>>): { path: string; name: string }[] =>
  Object.entries(names).map(([path, name]) => ({ path, name }));

export const NEW_CAR_SITES: readonly NewCarSite[] = [
  // ── Marcas e importadores ────────────────────────────────────────────────────────────────────
  {
    id: "volkswagen", kind: "marca", name: "Volkswagen Uruguay", origin: "https://www.volkswagen.com.uy", brand: "Volkswagen",
    pages: ["/es/modelos.html"], cards: ["{pic}|{name}|{from}{price}|{6}{url:/es/modelos/}"],
    versions: ["{version} {price}(?=|)"],
  },
  {
    id: "kia", kind: "marca", name: "Kia Uruguay", origin: "https://www.kia.com.uy", brand: "Kia",
    pages: ["/"], cards: ["{from}{price}|{url:/modelo/}"], openForPicture: true,
  },
  {
    id: "mini", kind: "marca", name: "MINI Uruguay", origin: "https://mini.com.uy", brand: "MINI",
    pages: ["/"], cards: ["{url:/mini-}|{pic}|{name}|{from}{price}"],
  },
  {
    id: "geely", kind: "marca", name: "Geely Uruguay", origin: "https://geely.com.uy", brand: "Geely",
    pages: ["/"], cards: ["{url}|{pic}|{link}|{name}|{from}{price}"],
  },
  {
    id: "gac", kind: "marca", name: "GAC Motor Uruguay", origin: "https://www.gacmotor.uy", brand: "GAC",
    pages: ["/"], cards: ["{url:/modelos/}|{name}(?=|)"], versions: ["{version} {price}(?=|)"],
    photo: /["'](?:https:\/\/www\.gacmotor\.uy)?(\/admin\/imagenes\/vehiculos\/\d+\/optimizadas\/[^"']+)/,
  },
  {
    id: "omoda-jaecoo", kind: "marca", name: "Omoda & Jaecoo Uruguay", origin: "https://omodajaecoo.com.uy",
    pages: ["/modelos"], cards: ["{url:/modelos/}|{pic}|{name}|{3}{from}{price}"],
    versions: ["{version}|{price}(?=|)"],
  },
  {
    id: "renault", kind: "marca", name: "Renault Uruguay", origin: "https://www.renault.com.uy", brand: "Renault",
    pages: ["/gama.html"], cards: ["{name}|{from}{price}|{pic}|{2}{url:\\.html}"],
  },
  {
    id: "riddara", kind: "marca", name: "Riddara Uruguay", origin: "https://riddara.com.uy", brand: "Riddara", fuel: "electrico",
    // El precio de la lista es de leasing; el final está en la ficha.
    pages: ["/catalogo"], cards: ["{url:/vehiculos/}|{pic}|{name}(?=|)"], modelPrefix: "RD6", versions: ["Precio Final:|{price}"],
  },
  {
    id: "chery", kind: "marca", name: "Chery Uruguay", origin: "https://chery.com.uy", brand: "Chery",
    pages: ["/"], cards: ["{url:/modelos/}|{pic}|{name}|{from}{price}"],
  },
  {
    id: "byd", kind: "marca", name: "BYD Uruguay", origin: "https://byd.com.uy", brand: "BYD",
    pages: ["/autos/"], cards: ["{pic}|{name}|{2}{from}{price}|{url:/autos/}"],
  },
  {
    id: "honda", kind: "marca", name: "Honda Uruguay", origin: "https://hondauruguay.com", brand: "Honda",
    pages: ["/"], cards: ["{url:/modelos/}|{pic}|{name}(?=|)"], versions: ["{version}|{price}|PV p"],
  },
  {
    id: "mazda", kind: "marca", name: "Mazda Uruguay", origin: "https://mazda.com.uy", brand: "Mazda",
    pages: ["/"], cards: ["{url:/mazda-}|{name}|{2}{from}{price}"], openForPicture: true,
  },
  {
    id: "nevo", kind: "marca", name: "Nevo Uruguay", origin: "https://nevo.com.uy", brand: "Nevo", fuel: "electrico",
    models: pages({ "/": "Q05" }), versions: ["{version}|{price}(?=|)"],
  },
  {
    id: "seat", kind: "marca", name: "SEAT Uruguay", origin: "https://seat.uy", brand: "SEAT",
    pages: ["/"], cards: ["{url:-vehiculos-}|{name}|{from}{price}"], openForPicture: true,
  },
  {
    id: "gwm", kind: "marca", name: "GWM Uruguay", origin: "https://gwm.com.uy", brand: "GWM",
    pages: ["/"], cards: ["{url:/modelos/}|{name}|{from}{price}|{pic}", "{url:/modelos/}|{name}|{from}{price}"],
  },
  {
    id: "changan", kind: "marca", name: "Changan Uruguay", origin: "https://changan.uy", brand: "Changan",
    pages: ["/"], cards: ["{url:/modelos/}|{name}(?=|)"], versions: ["Precio|{price}|{version}|{pic}"],
  },
  {
    id: "leapmotor", kind: "marca", name: "Leapmotor Uruguay", origin: "https://www.leapmotor.com.uy", brand: "Leapmotor",
    pages: ["/"], cards: ["{url:/(?:modelos/)?[bct]\\d+}|{name}(?=|)"], versions: ["Precio IVA incluido|{price}"],
  },
  {
    id: "hyundai", kind: "marca", name: "Hyundai Uruguay", origin: "https://www.hyundai.com.uy", brand: "Hyundai",
    pages: ["/"], cards: ["{url:/modelos/}|{name}(?=|)", "{url:/modelos/}(?=|)"], read: { model: readHyundaiModel },
  },
  {
    id: "nissan", kind: "marca", name: "Nissan Uruguay", origin: "https://store.nissan.com.uy", brand: "Nissan",
    // Sólo la primera página: su robots.txt excluye toda dirección con parámetros.
    pages: ["/modelos"], cards: ["{url:/modelos/}|{pic}|0 Km|{link}|{name}|{version}|{link}|A[^|]*|{year}|{4}{from}{price}"],
  },
  {
    id: "mg", kind: "marca", name: "MG Uruguay", origin: "https://mguruguay.com.uy", brand: "MG",
    // Escribe «Desde : $21.490»; sus datos estructurados dicen que son dólares.
    pages: ["/"], cards: ["{url}|{pic}|{3}{name}|(?<from>Desde)[\\s:|]*\\$\\s*{amount}"],
  },
  {
    id: "mitsubishi", kind: "marca", name: "Mitsubishi Uruguay", origin: "https://mitsubishi-motors.com.uy", brand: "Mitsubishi",
    models: pages({ "/outlander": "Outlander", "/destinator": "Destinator", "/eclipse-cross": "Eclipse Cross", "/l200": "L200" }),
    versions: ["{version} {from}{price}(?=|)", "{version}|{from}{price}(?=|)"],
    photo: /["'](\S+Eclipse-360-0\.png)/,
  },
  {
    id: "jmev", kind: "marca", name: "JMEV Uruguay", origin: "https://jmev.com.uy", brand: "JMEV", fuel: "electrico",
    models: pages({ "/jmev-2": "JMEV 2", "/jmev-3": "JMEV 3", "/ewind": "Ewind" }), versions: ["{version}|{price}(?=|)"],
  },
  {
    id: "jetour", kind: "marca", name: "Jetour Uruguay", origin: "https://jetour.com.uy", brand: "Jetour",
    models: pages({ "/x50/": "X50", "/x70-fl/": "X70", "/dashing/": "Dashing", "/t1-phev/": "T1 PHEV", "/t2-phev/": "T2 PHEV", "/f700/": "F700" }),
    versions: ["{version}|{pic}|{1}Precio {price}"],
  },
  {
    id: "wuling", kind: "marca", name: "Wuling Uruguay", origin: "https://www.wuling.uy", brand: "Wuling", fuel: "electrico",
    models: pages({ "/macaron": "Macaron", "/bingos": "Bingo S", "/binguoev": "Binguo EV", "/miniev": "Mini EV" }),
    versions: ["PRECIO|{price}"],
  },
  {
    id: "karry", kind: "marca", name: "Karry Uruguay", origin: "https://karry.com.uy", brand: "Karry",
    pages: ["/"], cards: ["{url:karry.com.uy/k?q\\d+}"], versions: ["Precio|{price}"], photo: /["'](\S+\/thumb-k?q\d+[^"'\s]*\.png)/,
  },
  {
    id: "soueast", kind: "marca", name: "Soueast Uruguay", origin: "https://soueast.com.uy", brand: "Soueast",
    models: pages({ "/s06": "S06", "/s07": "S07", "/s09": "S09" }), versions: ["{version}|{price}(?=|)"],
    photo: /["'](\.\.\/img-page\/car\/s\d+\/kv\.jpg)/,
  },
  {
    id: "dongfeng", kind: "marca", name: "Dongfeng Uruguay", origin: "https://www.dongfengmotors.uy", brand: "Dongfeng",
    pages: ["/"], cards: ["{url:/models/}|{name}(?=|)"], versions: ["{price}(?=|)"],
  },
  {
    id: "lynk-co", kind: "marca", name: "Lynk & Co Uruguay", origin: "https://lynkco.uy", brand: "Lynk & Co",
    pages: ["/"], cards: ["{url:/modelo/}|{name}(?=|)"], versions: ["{from}{price}"],
  },
  {
    id: "toyota", kind: "marca", name: "Toyota Uruguay", origin: "https://www.toyota.com.uy", brand: "Toyota",
    pages: ["/"], cards: ["{url:/modelo/}|{name}(?=|)"], versions: ["Precio de lista|{price}"], photo: /["'](\/modelo\/[\w-]+\/assets\/gallery\/ext\/01-s\.webp)/,
  },

  // ── Concesionarias ───────────────────────────────────────────────────────────────────────────
  {
    id: "multimarca", kind: "concesionaria", name: "Multimarca Automóviles", origin: "https://multimarca.com.uy", department: "Canelones",
    pages: ["/"], cards: ["{pic}|0 km[^|]*|{name}|{from}{price}"],
  },
  {
    id: "marinio-sport", kind: "concesionaria", name: "Marinio Sport", origin: "https://mariniosport.com",
    pages: ["/venta/0km"], cards: ["{url:/venta/0km/}|{pic}|{3}{brand}|{name}|Caja|{6}{from}{price}"],
    versions: ["{version}|{price}|Potencia"],
  },
  {
    id: "vipercar", kind: "concesionaria", name: "Vipercar", origin: "https://www.vipercar.com.uy",
    paged: { path: page => (page === 1 ? "/autos/0km/" : `/autos/0km/page/${page}/`), last: 12 },
    cards: ["{url:/producto/}|{pic}|(?:(?:seguro¦bono¦oferta¦promo)[^|]*|)?{name}|{1}{from}{price}"],
  },
  {
    id: "werner-bernheim", kind: "concesionaria", name: "Werner Bernheim", origin: "https://wernerbernheim.com.uy", brand: "Volkswagen",
    pages: ["/catalogo"], cards: ["{url}|{pic}|{name}|{price}"],
  },
  {
    id: "mas-autos", kind: "concesionaria", name: "Mas Autos", origin: "https://www.masautos.com.uy",
    pages: ["/vehiculos"], cards: ["{url:/vehiculos/}|{pic}|{1}0 KM|{name}|{version}|{year} · 0 km[^|]*|{price}"],
  },
  {
    id: "boulevard", kind: "concesionaria", name: "Boulevard Automóviles", origin: "https://www.boulevardautomoviles.uy",
    paged: { path: page => (page === 1 ? "/autos" : `/autos?page=${page}`), last: 10 },
    cards: ["{pic}|{3}0 KM|{url:/autos/}|{name}|{version}|0 km|{1}{price}"],
  },
  {
    id: "shopping-de-autos", kind: "concesionaria", name: "Shopping de Autos", origin: "https://shoppingdeautos.uy", department: "Montevideo",
    pages: ["/0km/0km-geely/", "/0km/0km-jac-auto/", "/0km/0km-lynk-co/"], read: { list: readShoppingDeAutos },
  },
  {
    id: "julio", kind: "concesionaria", name: "Julio Automóviles", origin: "https://julioautomoviles.com.uy", department: "Montevideo",
    paged: { path: page => (page === 1 ? "/busqueda/?estado=autos-0km" : `/busqueda/page/${page}/?estado=autos-0km`), last: 8 },
    cards: ["{url:/vehiculo/}|{3}{name}|{price}"], openForPicture: true,
  },
  {
    id: "motorlider", kind: "concesionaria", name: "Motorlider", origin: "https://www.motorlider.com.uy", department: "Montevideo",
    pages: ["/vehiculos-nuevos"], cards: ["{url:/catalogo/}|{pic}|{price}|Año|{year}|{link}|{name}(?=|)"],
  },
  {
    id: "car-one", kind: "concesionaria", name: "Car One", origin: "https://carone.com.uy", department: "Montevideo",
    paged: { path: page => `/autos-usados-y-0km?carone_estado=93${page > 1 ? `&p=${page}` : ""}`, last: 15 },
    cards: ["{pic}|{link}|0 KM|{name}|{version}|{url}|{from}{price}|{year}"],
  },
  {
    id: "fontes", kind: "concesionaria", name: "Fontes", origin: "https://www.fontes.uy", brand: "Chevrolet",
    pages: ["/wp-json/wc/store/v1/products?per_page=100"], read: { list: readWooProducts },
  },
  {
    id: "chevrolet-florida", kind: "concesionaria", name: "Chevrolet Florida", origin: "https://www.chevroletflorida.com.uy", brand: "Chevrolet",
    department: "Florida", pages: ["/vehiculos"], cards: ["{url:/vehiculos/}|{pic}|{1}{name}|{year}|{1}{from}{price}"],
  },
  {
    id: "silca", kind: "concesionaria", name: "Silca", origin: "https://silca.uy", brand: "Chevrolet",
    pages: ["/0km"], cards: ["{pic}|{name}|{from}{price}|{url:/0km/}"],
  },
  {
    id: "cristofano", kind: "concesionaria", name: "R. Cristófano", origin: "https://rcristofano.com", brand: "Chevrolet",
    pages: ["/nuevos/"], cards: ["{url}|{link}|{pic}|{name}(?=|)"], versions: ["{year}|{1}{info}|{from}{price}"],
  },
  {
    id: "chevrolet-montevideo", kind: "concesionaria", name: "Chevrolet Montevideo", origin: "https://chevroletmontevideo.com.uy", brand: "Chevrolet",
    department: "Montevideo", pages: ["/"], cards: ["{url}|{link}|{pic}|{name}(?=|)"], versions: ["{year}|{1}{info}|{from}{price}"],
  },
  {
    id: "gonzalo-ruiz", kind: "concesionaria", name: "Gonzalo Ruiz Automóviles", origin: "https://gonzaloruiz.com.uy", department: "Soriano",
    // La tarjeta no escribe la moneda; el sitio entero publica en dólares.
    paged: { path: page => `/vehiculos/filtro/condicion:0-km/${page > 1 ? `page/${page}/` : ""}`, last: 6 },
    cards: ["{url:/vehiculos/}|{pic}|{link}|0 km|{3}{name}|Modelo {year}|{1}{amount}(?=|)"],
  },
  {
    id: "autostore", kind: "concesionaria", name: "AutoStore", origin: "https://autostore.com.uy", department: "Colonia",
    pages: ["/assets/data.js"], read: { list: readAutostore },
  },
  {
    id: "autoplaza", kind: "concesionaria", name: "AutoPlaza", origin: "https://autoplaza.com.uy", brand: "Volkswagen", department: "Florida",
    pages: ["/modelos/todos-los-modelos.html"], cards: ["{url:/modelos/}|{pic}|{name}(?=|)"], versions: ["{version}|{price}(?=|)"],
  },
  {
    id: "alpina", kind: "concesionaria", name: "Alpina", origin: "https://alpina.com.uy", brand: "Volkswagen",
    pages: ["/"], cards: ["{url:/volkswagen-}|{name}(?=|)"], versions: ["{version}|{price}(?=|imp)"],
  },
  {
    id: "autoland", kind: "concesionaria", name: "Autoland", origin: "https://www.autoland.com.uy", brand: "Volkswagen",
    pages: ["/"], cards: ["0 km|{url:/portfolio/}|{name}(?=|)"], versions: ["{version} {price}(?=|)"],
  },
  {
    id: "vladimir", kind: "concesionaria", name: "Vladimir Automóviles", origin: "https://vladimir.com.uy", brand: "Volkswagen",
    pages: ["/modelos-0km-vladimir-automoviles"], cards: ["{url:-modelo-0km-}|{from}{price}"],
    openForPicture: true, photo: /url\((\/usr\/data\/secciones_mas_info\/image\/normal\/[^)]+)\)/,
  },
];

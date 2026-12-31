import { describe, expect, it, vi } from "vitest";
import { buildSnapshot, daysBetween, entryOf, PUBLISH_DAYS } from "../../classes/negocios/build";
import { acceptReading } from "../../classes/negocios/accept";
import { checkDentalPrices, parseSources, writesAmount, type DentalSources } from "../../classes/negocios/dentalCheck";
import { departmentAt } from "../../classes/negocios/geo";
import { nearbyAsker, ownPhoto, readDetails } from "../../classes/negocios/google";
import { countOpinions, opinionTexts, type RawMention } from "../../classes/negocios/opinions";
import { belongsTo, hoursOf, placeFacts, placeName, slugFor } from "../../classes/negocios/place";
import { readingHash } from "../../classes/negocios/reading";
import { RUBROS, rubroOf } from "../../classes/negocios/rubros";
import { refreshed, runNegocios, type RunOptions } from "../../classes/negocios/run";
import { ownWebsite, pageText, readableLines, readSite, siteKey } from "../../classes/negocios/site";
import { crawlSite, decodePage, readPage, whatsappNumber } from "../../classes/residenciales/website";
import { isInternalAddress, publicOnly } from "../../classes/publicNet";
import { memoryStore } from "../../classes/negocios/store";
import { newSweep, rootCells, runSweep, splitCell, touchesUruguay, type AskNearby, type SweepState } from "../../classes/negocios/sweep";
import type { BusinessPlace, SiteReading } from "../../classes/negocios/types";
import { phoneHash, whatsappReader, type WhatsappReader } from "../../classes/negocios/whatsapp";

const DAY = "2026-12-27";
const DENTISTAS = rubroOf("dentistas")!;
/** Cede el turno: una espera que no lo hace gira para siempre mientras otro cuadrado se guarda. */
const noWait = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

const raw = (id: string, over: Record<string, unknown> = {}) => ({
  place_id: id,
  name: `Clínica Dental ${id}`,
  business_status: "OPERATIONAL",
  rating: 4.5,
  user_ratings_total: 12,
  vicinity: "Avenida Brasil 2500, Montevideo",
  geometry: { location: { lat: -34.91, lng: -56.15 } },
  plus_code: { compound_code: "3RQ2+22 Montevideo, Departamento de Montevideo, Uruguay" },
  ...over,
});
const facts = (over: Record<string, unknown> = {}, rubro = DENTISTAS) => placeFacts(raw("a", over), rubro, () => "Pocitos", DAY);

describe("una ficha de Google", () => {
  it("toma departamento, localidad, barrio y calle de donde Google los escribe", () => {
    expect(facts()).toMatchObject({
      department: "Montevideo",
      locality: "Montevideo",
      barrio: "Pocitos",
      address: "Avenida Brasil 2500",
      rating: 4.5,
      reviews: 12,
      status: "abierto",
    });
    expect(facts({ plus_code: { compound_code: "HH77+GF Juan L. Lacaze, Colonia Department, Uruguay" }, vicinity: "Juan L. Lacaze" })).toMatchObject({
      department: "Colonia",
      locality: "Juan L. Lacaze",
      barrio: null,
      address: null,
    });
  });
  it.each([
    ["Entre Ríos nombra a Uruguay y no es Uruguay", { plus_code: { compound_code: "GQ8J+22 Concepción del Uruguay, Entre Ríos, Argentina" } }],
    ["la vereda brasileña de Rivera, sin código ni teléfono uruguayo", { plus_code: undefined, geometry: { location: { lat: -30.897, lng: -55.54 } } }],
    ["un nombre que no es un nombre", { name: "." }],
    ["una peluquería archivada como dentista", { name: "Beauty Point" }],
    ["un laboratorio", { name: "Laboratorio Dental Jaca" }],
  ])("deja afuera %s", (_, over) => expect(facts(over)).toBeNull());
  it("no confunde un consultorio con lo que dice su eslogan, y acepta una ficha sin código lejos de la frontera", () => {
    expect(facts({ name: "Clínica Odontología Cavalleri - Dental, Health & Beauty" })).not.toBeNull();
    expect(facts({ plus_code: undefined, vicinity: "FPG5+Q4H, Eudoro Melo, Canelones", geometry: { location: { lat: -34.52, lng: -56.28 } } })).toMatchObject({
      department: "Canelones",
      locality: "Canelones",
    });
  });
  it.each([
    ["ferreterias", ["Ferreira Propiedades", "Ferrere Abogados", "Clínica Ferrés"], ["Ferremax", "Ferretería Ferreira", "Barraca Sur"]],
    ["opticas", ["Iglesia Visión de Futuro"], ["Visión Center", "Óptica Iglesias"]],
    ["gimnasios", ["Lava Box"], ["Box 24"]],
    ["cerrajerias", ["Bar Las Llaves"], ["Llaves Ya", "Cerrajería Barrios"]],
  ])("%s: una palabra suelta de otro negocio no alcanza", (rubro, others, own) => {
    const enters = (name: string) => belongsTo(rubroOf(rubro)!, name, []);
    expect(others.filter(enters)).toEqual([]);
    expect(own.filter(name => !enters(name))).toEqual([]);
  });
  it("en un rubro que se busca por palabra, el nombre tiene que decirlo", () => {
    expect(facts({ name: "Estación Ancap" }, rubroOf("gomerias")!)).toBeNull();
    expect(facts({ name: "Gomería El Rápido 24 hs" }, rubroOf("gomerias")!)).not.toBeNull();
  });
  it.each([
    [
      "dentistas",
      [
        "ODONTO MONTEVIDEO",
        "Clinident",
        "NovaDent",
        "Dental-Key",
        "dentalhub",
        "Virtus Dental",
        "BracketsUp! Punta del Este",
        "Sorrifácil Maldonado",
        "Smile & Care",
        "Odontología_a.g",
      ],
      [
        "Universidad de la Empresa | Sede Pocitos",
        "Consultorio Médico del Deportista",
        "Occidente Seguros",
        "Farmacia Presidente Batlle",
        "Asociación Odontológica Uruguaya",
      ],
    ],
    [
      "ferreterias",
      ["Ferretería Araca's", "FERRESTEEL", "Tornillería Unión", "Barraca Durazno"],
      ["China store", "Almacén Kamila", "Barraca de lanas Trinidad"],
    ],
    ["farmacias", ["Farmacia San Roque"], ["Natal 16", "ANCAP"]],
    ["veterinarias", ["Veterinaria El Estribo", "Urgencia Animal Durazno", "Vet Sur"], ["Almacén Rural Durazno", "Animal Shop Unión"]],
    [
      "gimnasios",
      ["Osadía Gym", "Mudraz Gym", "GIMFEMENINO EQUILIBRIO", "Boxing Club Durazno", "La Jungla Fitness Box"],
      ["Casa de los Deportes", "Chacra Santa Rita"],
    ],
    [
      "peluquerias",
      [
        "Peluquería Nelson",
        "Salón de Belleza Ana",
        "Marcelo Estilista",
        "Urban Hair",
        "Peluquería y Barbería Centro",
        "Peluquería unisex Barber",
        "Perfumería y Peluquería Eva",
        "Peter Peluquería",
        "Petrona Coiffeur",
      ],
      [
        "Peluquería Canina Pelusa",
        "Petshop y Peluquería Rex",
        "Peluquería PetShop Luna",
        "Dog Style Peluquería",
        "Doggy Peluquería",
        "Peluquería perruna Toby",
        "Peluquería felina",
        "Peluquería Mascotitas",
        "Peluquería Huellitas",
        "Vete Pocitos Peluquería",
        "Barbería El Tano",
        "The Barber Shop",
        "Academia de Peluquería Sur",
        "Veterinaria y Peluquería Sol",
        "Almacén Rosita",
        "Mobiliario para Peluquerías",
        "Productos para Peluquería Gabi",
        "Hair and Beauty Supply",
      ],
    ],
    [
      "barberias",
      ["Barbería El Tano", "The Barber Shop", "BarberKing", "Peluquería y Barbería Centro", "Black Barber", "El Barbero de Salto", "Barberos Unidos"],
      ["Peluquería Nelson", "Academia Barber Pro", "Barbero Automotores", "Barberán Repuestos", "Barberá Neumáticos", "Barber Supply", "Barber School UY"],
    ],
    [
      "carnicerias",
      [
        "Carnicería La Ternera",
        "Carniceria & Açougue Don Renato",
        "CARINICERIA CATALINA",
        "Canicería El Repecho",
        "Mercado de Carnes Nico",
        "Frigocarnes",
        "La Esquina de la Carne",
        "Cárnicos Solymar",
        "Abasto Santa Clara",
        "MEAT BOSS",
        "Provaca Prado",
        "Supermercado y Carnicería El Cruce",
        "Carnicería La Unión",
      ],
      [
        "Carné de Salud Express",
        "Clínica Carné Básico",
        "Beef Burger House",
        "Parrilla Las Carnes",
        "Frigorífico Carlos Schneck",
        "Unión de Vendedores de Carne",
        "Sin Carne",
        "Supermercado Tico 2",
        "Pollería del Valle",
        "Balanzas para Carnes Sur",
      ],
    ],
    [
      "restaurantes",
      ["Restaurante El Cuartito", "La Cantina del Social", "Bodegón Sur", "Restaurante y Parrillada Lo de Juan", "Johnnie's Bar y Restaurante"],
      ["Pizzería Toscana", "Parrillada Cabrera", "Comedor Universitario Nº 1", "Plaza de Comidas", "Distribuidora para Restaurantes", "Hotel y Restaurante Sol"],
    ],
    [
      "parrilladas",
      ["Parrillada Cabrera", "Parrilla Don Cholo", "La Casona - Parrillada y Pizzería", "Grill San Cono"],
      ["Fábrica de Parrillas Sur", "Carnicería y Parrilla El Toro", "Estufas y Parrilleros del Este", "Pizzería Toscana"],
    ],
    [
      "pizzerias",
      ["Pizzería Toscana", "La Esquina de la Pizza", "Verona Pizzeria & Cafetería", "Bar y Pizzería Las Acacias"],
      ["Insumos para Pizzerías", "Heladería del Abuelo"],
    ],
    [
      "hamburgueserias",
      ["Lady Burger", "POPI'S BURGUER", "Parador Chivitos", "Carrito del Paseo", "La Pancheria Paysandú", "McDonald's", "Mostaza 8 de Octubre"],
      ["Carnicería Hamburguesas y Más", "Parrillada Zorrilla"],
    ],
    [
      "cafeterias",
      ["Café Haus", "Cafetería Josefina", "NSCOFFEE Coffee Shop", "DOLCE VITA Casa de Té"],
      ["Ciber Café Centro", "Repuestos de Cafeteras y Café", "Peluquería Canela"],
    ],
    [
      "panaderias",
      ["Panadería Los 33", "PANIFICADORA EL TÍO ALE", "Opa! Panadería y Cafetería", "Amo Comer Repostería"],
      ["Merendero Pan de Vida", "Escuela de Repostería", "Supermercado y Panadería El Sol"],
    ],
    [
      "heladerias",
      ["Heladería del Abuelo", "Gelato Factory", "GRIDO LAGOMAR"],
      ["Service de Heladeras", "Refrigeración y Heladeras Sur"],
    ],
    [
      "fabricas-de-pastas",
      ["Fábrica de Pastas Milano", "Pastas Mi Plato", "Pastería La Italiana", "La Barca Empanadas y Pastas"],
      ["Pastelería La Dulce", "Pasta Dental Uruguay"],
    ],
    [
      "rotiserias",
      ["Rotisería La Cacerola", "Lokotas Empanadas Pocitos", "Pin & Verde Comidas Caseras"],
      ["McDonald's", "Pollería Granja Celina", "Avícola Pollos del Sur", "Viandas para Perros"],
    ],
    [
      "sushi",
      ["Domburi Sushi", "IKIGAI Nikkei", "BBC - Burger & Sushi Pocitos"],
      ["Embajada de Japón", "Karate Do Japonés"],
    ],
    [
      "bares",
      ["Bar Dublin", "Cervecería Mescolanza", "Bruma Beer House", "Resto Bar Sipán"],
      ["Brow Bar Pocitos", "Nail Bar", "Whiskería La Chacra Bar"],
    ],
  ])("sin el tipo de Google, a %s los reconoce por el nombre", (key, yes, no) => {
    const taken = (name: string) => !!facts({ name, types: ["establishment", "health"] }, rubroOf(key)!);
    expect(yes.filter(name => !taken(name))).toEqual([]);
    expect(no.filter(taken)).toEqual([]);
  });
  it("con el tipo de Google entra aunque el nombre no lo diga", () => {
    expect(facts({ name: "Dra. Karina Grauer", types: ["dentist"] })).not.toBeNull();
    expect(facts({ name: "Dra. Karina Grauer", types: ["health"] })).toBeNull();
  });
  it("con un tipo de mascotas no es una peluquería, y un instituto de belleza sí", () => {
    const peluquerias = rubroOf("peluquerias")!;
    expect(facts({ name: "Peluquería Rex", types: ["pet_store"] }, peluquerias)).toBeNull();
    expect(facts({ name: "Peluquería Luna", types: ["veterinary_care"] }, peluquerias)).toBeNull();
    for (const name of ["Instituto de Belleza Marta", "Instituto Capilar Uruguay"]) expect(facts({ name, types: ["hair_care"] }, peluquerias)).not.toBeNull();
    expect(facts({ name: "Instituto Sur", types: ["hair_care"] }, peluquerias)).toBeNull();
  });
  it("sin opiniones no hay calificación", () => expect(facts({ user_ratings_total: 0, rating: 0 })).toMatchObject({ rating: null, reviews: 0 }));
  it("corta el nombre lleno de palabras y no repite una dirección", () => {
    expect(placeName("🦷 Clínica Sol | Implantes, ortodoncia, blanqueamiento, carillas y prótesis en Pocitos")).toBe("Clínica Sol");
    const place = { name: "Farmacia Central", barrio: null, locality: "Salto", department: "Salto" };
    expect(slugFor(place, new Set())).toBe("farmacia-central");
    expect(slugFor(place, new Set(["farmacia-central"]))).toBe("farmacia-central-salto");
    expect(slugFor(place, new Set(["farmacia-central", "farmacia-central-salto"]))).toBe("farmacia-central-salto-2");
  });
  it("resume el horario", () => {
    const period = (day: number, open: string, close: string, closeDay = day) => ({ open: { day, time: open }, close: { day: closeDay, time: close } });
    expect(hoursOf({ periods: [{ open: { day: 0, time: "0000" } }] }, DAY)).toMatchObject({ open24: true, saturday: true, sunday: true, late: true });
    expect(hoursOf({ periods: [period(1, "0900", "1900"), period(6, "0900", "1300")] }, DAY)).toMatchObject({
      open24: false,
      saturday: true,
      sunday: false,
      late: false,
    });
    expect(hoursOf({ periods: [period(5, "1800", "0100", 6)] }, DAY)).toMatchObject({ late: true, saturday: false });
    expect(hoursOf({ weekday_text: [] }, DAY)).toBeNull();
  });
});

describe("el sitio propio", () => {
  it("una red, una guía o un perfil no son su sitio", () => {
    for (const url of [
      "https://www.instagram.com/clinica",
      "https://linktr.ee/x",
      "https://wa.me/598",
      "ftp://x.uy",
      "roto",
      "http://127.0.0.1:2221/x",
      "http://10.0.0.5:9656/",
      "http://localhost/",
      "http://db.internal/",
      null,
    ])
      expect(ownWebsite(url)).toBeNull();
    expect(ownWebsite("https://clinica.uy/?utm_source=google&p=2#a")).toBe("https://clinica.uy/?p=2");
    expect(siteKey("http://www.Clinica.uy/")).toBe(siteKey("https://clinica.uy"));
  });
  it("de una página larga guarda el comienzo y lo que rodea a los precios", () => {
    const text = pageText(["Clínica Sol", ...Array.from({ length: 400 }, (_, i) => `Un párrafo de relleno número ${i}`), "Limpieza", "$ 1.700"]);
    expect(text.length).toBeLessThanOrEqual(6_000);
    expect(text).toMatch(/^Clínica Sol[\s\S]*Limpieza\n\$ 1\.700$/);
  });
  it("lee primero las páginas de precios, también si terminan en .html, y conserva los renglones repetidos", async () => {
    const pages: Record<string, string> = {
      "https://sol.uy/": `<html><body><p>Clínica Sol</p><a href="/servicios">a</a><a href="/precios.html">b</a></body></html>`,
      "https://sol.uy/precios.html":
        "<html><body><table><tr><td>Limpieza</td><td>$ 1.500</td></tr><tr><td>Consulta</td><td>$ 1.500</td></tr></table></body></html>",
      "https://sol.uy/servicios": "<html><body><p>Implantes</p></body></html>",
    };
    const asked: string[] = [];
    const fetchPage = async (url: string) => {
      asked.push(url);
      return { status: pages[url] ? 200 : 404, body: pages[url] ?? "", finalUrl: url };
    };
    const site = await readSite("https://sol.uy/", DAY, fetchPage, 0);
    expect(asked).toEqual(["https://sol.uy/robots.txt", "https://sol.uy/", "https://sol.uy/precios.html", "https://sol.uy/servicios"]);
    expect(site!.pages[1]).toEqual({ url: "https://sol.uy/precios.html", text: "Limpieza\n$ 1.500\nConsulta\n$ 1.500" });
  });
});

const TEXT = [
  "Limpieza dental $ 1.700",
  "Blanqueamiento U$S 150 por sesión",
  "Implantes desde $48.000",
  "Limpieza (por maxilar): $U 1.500 en efectivo; $U 1.650 con tarjeta",
  "Brackets metálicos Consultar",
  "Extracción $ 2.500 Corona $ 15.000",
  "Primera consulta sin costo",
  "Con tu cobertura, consultas sin cargo",
  "Promo blanqueamiento $ 4.400 hasta diciembre 2024",
  "Plan Black Hasta 50% menos en implantes y ortodoncia. $ 4.900 por mes",
  "No realizamos ortodoncia",
  "¿Hacen endodoncia?",
  "Carillas $ 1",
  "Trabajamos con prótesis",
  "Conducto\n$ 6.600",
].join("\n");
const PAGES = [{ url: "https://sol.uy/", text: TEXT }];
const price = (service: string, amount: number, quote: string, over = {}) => ({ service, label: "x", amount, currency: "UYU", kind: "precio", quote, ...over });
const reading = (raw: unknown): SiteReading => ({ hash: readingHash("dentistas", PAGES), readAt: DAY, model: "m", raw });
const prices = (...items: unknown[]) => acceptReading(reading({ services: [], prices: items }), DENTISTAS, PAGES, DAY).prices;

describe("lo que se le cree a la lectura", () => {
  it("acepta el precio escrito al lado de su servicio, con su moneda y su clase", () => {
    expect(prices(price("limpieza", 1700, "Limpieza dental $ 1.700", { label: "Limpieza dental" }))).toMatchObject([
      { amount: 1700, currency: "UYU", kind: "precio", label: "Limpieza dental", url: "https://sol.uy/" },
    ]);
    expect(prices(price("blanqueamiento", 150, "Blanqueamiento U$S 150 por sesión", { currency: "USD" }))).toMatchObject([
      { currency: "USD", kind: "parte", label: "Blanqueamiento" },
    ]);
    expect(prices(price("implante", 48000, "Implantes desde $48.000"))).toMatchObject([{ kind: "desde" }]);
    expect(prices(price("limpieza", 1500, "Limpieza (por maxilar): $U 1.500 en efectivo; $U 1.650 con tarjeta"))).toMatchObject([
      { kind: "parte", currency: "UYU" },
    ]);
    expect(prices(price("plan", 4900, "Plan Black Hasta 50% menos en implantes y ortodoncia. $ 4.900 por mes"))).toMatchObject([{ kind: "mensual" }]);
    expect(prices(price("conducto", 6600, "Conducto $ 6.600"))).toHaveLength(1);
  });
  it.each([
    ["una frase que la página no tiene", price("limpieza", 1700, "Limpieza $ 1.700")],
    ["otro monto", price("limpieza", 1600, "Limpieza dental $ 1.700")],
    ["pesos dichos como dólares", price("limpieza", 1700, "Limpieza dental $ 1.700", { currency: "USD" })],
    ["dólares dichos como pesos", price("blanqueamiento", 150, "Blanqueamiento U$S 150 por sesión")],
    ["el precio del servicio de al lado", price("extraccion", 15000, "Extracción $ 2.500 Corona $ 15.000")],
    ["un monto imposible para ese servicio", price("carillas", 1, "Carillas $ 1")],
    ["un servicio que no admite precio o no existe", price("sauna", 1700, "Limpieza dental $ 1.700")],
    ["una promoción de otro año", price("blanqueamiento", 4400, "Promo blanqueamiento $ 4.400 hasta diciembre 2024")],
    ["un cero inventado", price("brackets", 0, "Brackets metálicos Consultar")],
    ["la consulta gratis de los afiliados", price("consulta", 0, "Con tu cobertura, consultas sin cargo")],
    ["basura", null],
  ])("rechaza %s", (_, item) => expect(prices(item)).toEqual([]));
  it("una consulta gratis dicha así vale cero", () => expect(prices(price("consulta", 0, "Primera consulta sin costo"))).toMatchObject([{ amount: 0 }]));
  it("un servicio exige su frase: ni negado, ni en una pregunta, ni con otra palabra", () => {
    const services = [
      ["protesis", "Trabajamos con prótesis"],
      ["brackets", "No realizamos ortodoncia"],
      ["conducto", "¿Hacen endodoncia?"],
      ["ninos", "Trabajamos con prótesis"],
    ].map(([service, quote]) => ({ service, quote }));
    expect(acceptReading(reading({ services, prices: [] }), DENTISTAS, PAGES, DAY).services).toEqual([
      { key: "protesis", from: "sitio", quote: "Trabajamos con prótesis" },
    ]);
  });
  it("una respuesta rota no rompe la publicación", () => {
    for (const broken of [null, "x", { services: 3, prices: [1] }])
      expect(acceptReading(reading(broken), DENTISTAS, PAGES, DAY)).toEqual({ services: [], prices: [] });
  });
});

const place = (over: Partial<BusinessPlace> = {}): BusinessPlace => ({ ...refreshed(undefined, facts()!, new Set(), DAY), ...over });
describe("la ficha publicada", () => {
  const details = { readAt: DAY, website: "https://sol.uy/", hours: null };
  const site = { readAt: DAY, pages: PAGES, instagram: "https://www.instagram.com/sol", facebook: null };
  it("junta lo que dice el nombre con lo que dice el sitio, y rotula cada cosa", () => {
    const entry = entryOf(
      place({ name: "Sol Ortodoncia", details, site, reading: reading({ services: [{ service: "protesis", quote: "Trabajamos con prótesis" }], prices: [] }) }),
      DENTISTAS,
      DAY
    );
    expect(entry.services).toEqual([
      { key: "brackets", from: "nombre", quote: null },
      { key: "protesis", from: "sitio", quote: "Trabajamos con prótesis" },
    ]);
    expect(entry).toMatchObject({ website: "https://sol.uy/", instagram: "https://www.instagram.com/sol", siteReadAt: DAY });
  });
  it("una lectura de otro texto o un sitio que ya no es suyo no publican nada", () => {
    const old = { ...reading({ services: [{ service: "protesis", quote: "Trabajamos con prótesis" }], prices: [] }), hash: "otro" };
    expect(entryOf(place({ details, site, reading: old }), DENTISTAS, DAY)).toMatchObject({ services: [], siteReadAt: null });
    expect(
      entryOf(place({ details: { ...details, website: "https://www.facebook.com/clinicasol" }, site, reading: reading({}) }), DENTISTAS, DAY)
    ).toMatchObject({ website: null, instagram: null, facebook: "https://www.facebook.com/clinicasol" });
  });
  it("la promoción de una cadena no se le adjudica a ninguna sucursal", () => {
    const raw = [
      { service: "limpieza", label: "Limpieza dental", amount: 1700, currency: "UYU", kind: "precio", quote: "Limpieza dental $ 1.700" },
      { service: "blanqueamiento", label: "Blanqueamiento", amount: 4400, currency: "UYU", kind: "promo", quote: "Promo blanqueamiento $ 4.400" },
    ];
    const pages = [{ url: "https://sol.uy/", text: "Limpieza dental $ 1.700\nPromo blanqueamiento $ 4.400" }];
    const read = { ...reading({ services: [], prices: raw }), hash: readingHash("dentistas", pages) };
    const branch = (placeId: string, website: string) =>
      place({ placeId, slug: placeId, details: { ...details, website }, site: { ...site, pages }, reading: read });
    const kinds = (...places: BusinessPlace[]) =>
      buildSnapshot(places, DENTISTAS, DAY, new Date(), DAY).entries.map(({ prices: own }) => own.map(({ kind }) => kind).sort());
    expect(kinds(branch("a", "https://sol.uy/"))).toEqual([["precio", "promo"]]);
    expect(kinds(branch("a", "https://sol.uy/"), branch("b", "https://www.sol.uy/salto"))).toEqual([["precio"], ["precio"]]);
  });
  it("no publica lo cerrado ni lo que Google dejó de mostrar", () => {
    const old = new Date(Date.parse(DAY) - (PUBLISH_DAYS + 1) * 86_400_000).toISOString().slice(0, 10);
    const all = [
      place(),
      place({ placeId: "b", slug: "b", status: "cerrado" }),
      place({ placeId: "c", slug: "c", seenAt: old }),
      place({ placeId: "d", slug: "d", status: "cerrado-por-ahora" }),
    ];
    expect(buildSnapshot(all, DENTISTAS, DAY, new Date(), DAY).entries.map(({ placeId, closedForNow }) => [placeId, closedForNow])).toEqual([
      ["a", false],
      ["d", true],
    ]);
  });
});

describe("el barrido", () => {
  it("cubre los 19 departamentos y no busca en Buenos Aires", () => {
    const cells = rootCells();
    expect(cells.length).toBeLessThan(80);
    expect(touchesUruguay({ lat: -34.6, lng: -58.4, half: 5 })).toBe(false);
    expect(departmentAt(-34.9, -56.16)).toBe("Montevideo");
    expect(splitCell({ lat: -33, lng: -56, half: 35 })).toHaveLength(4);
  });
  /** Un país donde cada negocio está en un punto: contesta 20 por página, 60 como mucho. */
  const world = (points: { id: string; lat: number; lng: number }[]) => {
    let calls = 0;
    const queries = new Map<string, unknown[]>();
    const ask: AskNearby = async search => {
      calls++;
      const key = "token" in search ? search.token : `${calls}:0`;
      if (!("token" in search)) {
        const inside = points.filter(p => Math.hypot((p.lat - search.lat) * 111_000, (p.lng - search.lng) * 92_000) <= search.radiusM).slice(0, 60);
        queries.set(
          String(calls),
          inside.map(p => raw(p.id, { geometry: { location: { lat: p.lat, lng: p.lng } } }))
        );
      }
      const [query, from] = key.split(":");
      const list = queries.get(query)!;
      const next = Number(from) + 20;
      return { results: list.slice(Number(from), next), next: next < list.length ? `${query}:${next}` : null };
    };
    return { ask, calls: () => calls };
  };
  const POINTS = Array.from({ length: 300 }, (_, i) => ({ id: `p${i}`, lat: -34.9 + (i % 20) * 0.004, lng: -56.2 + Math.floor(i / 20) * 0.006 }));

  it("encuentra a todos partiendo sólo donde hay más de sesenta, y el plan ahorra pedidos la vez siguiente", async () => {
    const found = new Set<string>();
    const first = world(POINTS);
    const onCell = async (places: unknown[]) => places.forEach(p => found.add((p as { place_id: string }).place_id));
    const end = await runSweep(newSweep(), { ask: first.ask, mayAsk: () => true, onCell, wait: noWait });
    expect(found.size).toBe(300);
    expect(end).toMatchObject({ pending: [], failed: 0 });
    const second = world(POINTS);
    found.clear();
    await runSweep(newSweep(end.leaves), { ask: second.ask, mayAsk: () => true, onCell, wait: noWait });
    expect(found.size).toBe(300);
    expect(second.calls()).toBeLessThan(first.calls());
  });
  it("cortado a la mitad, sigue donde quedó sin perder ni repetir cuadrados", async () => {
    const whole = world(POINTS);
    const count = await runSweep(newSweep(), { ask: whole.ask, mayAsk: () => true, onCell: async () => undefined, wait: noWait }).then(() => whole.calls());
    const { ask, calls } = world(POINTS);
    const found = new Set<string>();
    let state = newSweep();
    let runs = 0;
    while (state.pending.length && runs++ < 40) {
      let left = 25;
      let spent = false;
      state = await runSweep(state, {
        ask: async search => (left-- > 0 ? ask(search) : ((spent = true), null)),
        mayAsk: () => !spent,
        onCell: async (places, now) => {
          state = structuredClone(now);
          places.forEach(p => found.add((p as { place_id: string }).place_id));
        },
        wait: noWait,
      });
    }
    expect(found.size).toBe(300);
    expect(state.failed).toBe(0);
    // Lo único que se repite son las páginas de los cuadrados que el corte dejó a medias.
    expect(calls()).toBeLessThan(count + runs * 12);
  });

  const open = (placeId: string, website: string | null = null) => ({
    placeId,
    name: `Clínica Dental ${placeId}`,
    types: ["dentist"],
    website,
    hours: undefined,
    status: "OPERATIONAL",
    phone: null,
    photo: null,
  });
  describe("la corrida entera", () => {
    const options = (store: ReturnType<typeof memoryStore>, over: Partial<RunOptions> = {}): RunOptions => ({
      store,
      googleBase: "",
      locate: () => "Pocitos",
      now: new Date(`${DAY}T12:00:00Z`),
      day: DAY,
      until: Date.now() + 60_000,
      only: "dentistas",
      ask: () => world(POINTS).ask,
      details: async id => open(id, id === "p1" || id === "p2" ? "https://sol.uy/" : null),
      survey: async () => ({ readAt: DAY, pages: PAGES, instagram: null, facebook: null, whatsapp: null }),
      read: async () => reading({ services: [], prices: [price("limpieza", 1700, "Limpieza dental $ 1.700")] }),
      wait: noWait,
      log: () => undefined,
      ...over,
    });
    it("barre, mira fichas, lee una vez el sitio de una cadena y publica", async () => {
      const store = memoryStore();
      const survey = vi.fn(options(store).survey!);
      const read = vi.fn(options(store).read!);
      expect(await runNegocios(options(store, { survey, read }))).toBe(true);
      const { entries } = store.published.get("dentistas")!;
      expect(entries).toHaveLength(300);
      expect(new Set(entries.map(entry => entry.slug)).size).toBe(300);
      expect(
        entries
          .filter(entry => entry.prices.length)
          .map(entry => entry.placeId)
          .sort()
      ).toEqual(["p1", "p2"]);
      expect([survey.mock.calls.length, read.mock.calls.length]).toEqual([1, 1]);
      // La corrida siguiente no vuelve a pagar nada de lo leído.
      await runNegocios(
        options(store, {
          survey,
          read,
          only: undefined,
          ask: () => {
            throw new Error("no le toca");
          },
          noGoogle: true,
        })
      );
      expect([survey.mock.calls.length, read.mock.calls.length]).toEqual([1, 1]);
    });
    it("sin Claude el directorio sale igual y el sitio queda pendiente", async () => {
      const store = memoryStore();
      expect(await runNegocios(options(store, { read: async () => null }))).toBe(true);
      expect(store.published.get("dentistas")!.entries).toHaveLength(300);
      const read = vi.fn(async () => reading({ services: [], prices: [] }));
      await runNegocios(options(store, { read, noGoogle: true, day: "2026-12-28" }));
      expect(read).toHaveBeenCalledTimes(1);
    });
    it("un barrido flaco no reemplaza al anterior y avisa", async () => {
      const store = memoryStore();
      await runNegocios(options(store));
      const later = { day: "2027-01-25", now: new Date("2027-01-25T12:00:00Z") };
      expect(await runNegocios(options(store, { ...later, ask: () => world(POINTS.slice(0, 50)).ask }))).toBe(false);
      expect((await store.state("dentistas")).sweptAt).toBe(DAY);
      expect(store.published.get("dentistas")!.entries).toHaveLength(300);
    });
    it("al que faltó en un barrido completo se lo busca por su id, y sólo sale si Google lo da por cerrado", async () => {
      const store = memoryStore();
      await runNegocios(options(store));
      const later = { day: "2027-01-25", now: new Date("2027-01-25T12:00:00Z") };
      const asked: string[] = [];
      await runNegocios(
        options(store, {
          ...later,
          ask: () => world(POINTS.slice(2)).ask,
          details: async id => {
            asked.push(id);
            return id === "p0" ? "gone" : open(id);
          },
        })
      );
      expect(asked.sort()).toEqual(["p0", "p1"]);
      const ids = store.published.get("dentistas")!.entries.map(entry => entry.placeId);
      expect(ids).toHaveLength(299);
      expect(ids).not.toContain("p0");
    });
    it("a la hora límite corta el barrido, no lo da por cerrado y lo sigue otro día", async () => {
      const store = memoryStore();
      const { ask } = world(POINTS);
      // El reloj de la corrida se vence en el pedido 30.
      const late = options(store);
      let left = 30;
      late.ask = () => async search => {
        if (--left === 0) late.until = 0;
        return ask(search);
      };
      expect(await runNegocios(late)).toBe(true);
      expect((await store.state("dentistas")).sweptAt).toBeNull();
      expect((await store.state("dentistas")).state!.pending.length).toBeGreaterThan(0);
      expect(store.published.get("dentistas")?.entries.length ?? 0).toBeLessThan(300);
      await runNegocios(options(store, { ask: () => ask, only: undefined }));
      expect(store.published.get("dentistas")!.entries).toHaveLength(300);
    });
  });
});

describe("lo que encontró la revisión del 27/12/2026", () => {
  const read = (
    text: string,
    item: Partial<Record<"service" | "amount" | "currency" | "kind" | "quote" | "label", unknown>>,
    { rubro = "dentistas", day = DAY, readAt = DAY, seen = undefined as string | undefined } = {}
  ) => {
    const pages = [{ url: "https://sol.uy/", text }];
    const raw = { services: [], prices: [{ label: "", currency: "UYU", kind: "precio", quote: text.replace(/\n/g, " "), ...item }] };
    return (
      acceptReading({ hash: "", readAt, model: "m", raw }, rubroOf(rubro)!, pages, day, seen).prices.map(({ service, amount, currency, kind }) =>
        [service, amount, currency, kind].join(" ")
      )[0] ?? null
    );
  };
  const says = (text: string, service: string, quote = text, rubro = "dentistas"): boolean =>
    acceptReading(
      { hash: "", readAt: DAY, model: "m", raw: { services: [{ service, quote }], prices: [] } },
      rubroOf(rubro)!,
      [{ url: "https://sol.uy/", text }],
      DAY
    ).services.length === 1;

  it.each([
    ["Consulta $ 1.000 Limpieza $ 1.700 Blanqueamiento $ 6.000", "limpieza", 1700, 1000],
    ["Consulta $ 1.000 Limpieza $ 1.700 Blanqueamiento $ 6.000", "blanqueamiento", 6000, 1700],
    ["Corona $ 15.000 Implante $ 35.000", "implante", 35000, 15000],
    ["Implante $ 48.000. Injerto óseo $ 20.000", "implante", 48000, 20000],
    ["Más de 1.500 limpiezas hechas. Implante desde $ 48.000", "implante", 48000, 1500],
    ["Limpieza antes $ 2.500 ahora $ 1.700", "limpieza", 1700, 2500],
    ["$ 1.000\nConsulta\n$ 1.700\nLimpieza\n$ 6.000\nBlanqueamiento", "limpieza", 1700, 6000],
    ["Precios\nConsulta\n$ 1.000\nLimpieza\n$ 1.700\nBlanqueamiento\n$ 6.000\nDirección", "limpieza", 1700, 1000],
  ])("en «%s», %s vale %i y no %i", (text, service, right, wrong) => {
    expect(read(text, { service, amount: right })).toMatch(new RegExp(`^${service} ${right} UYU`));
    expect(read(text, { service, amount: wrong })).toBeNull();
  });
  it("de una frase que nombra dos servicios, el precio es del primero; si los junta, de ninguno", () => {
    for (const [text, amount, right, wrong] of [
      ["Corona sobre implante $ 25.000", 25000, "corona", "implante"],
      ["Prótesis sobre implantes $ 25.000", 25000, "protesis", "implante"],
      ["Implante (no incluye corona) $ 30.000", 30000, "implante", "corona"],
      ["Muela de juicio (extracción) $ 4.500", 4500, "muela-de-juicio", "extraccion"],
      ["Extracción de muela de juicio $ 6.500", 6500, "muela-de-juicio", "extraccion"],
      ["Limpieza dental para niños $ 1.200", 1200, "limpieza", "ninos"],
      ["Brackets para niños y adultos: $ 15.000", 15000, "brackets", "ninos"],
      ["Limpieza y control de placa $ 1.900", 1900, "limpieza", "placa"],
    ] as const) {
      expect(read(text, { service: right, amount }), text).toMatch(new RegExp(`^${right} `));
      expect(read(text, { service: wrong, amount }), text).toBeNull();
    }
    for (const service of ["limpieza", "blanqueamiento"]) expect(read("Limpieza + blanqueamiento $ 5.000", { service, amount: 5000 })).toBeNull();
  });
  it("en una tarjeta, entre el nombre y el monto va la descripción; un renglón corto es otra cosa", () => {
    const card = "Plan Classic\nEl plan individual más accesible con todos los beneficios\ny hasta 25% menos en cada tratamiento\n$ 950 por mes";
    expect(read(card, { service: "plan", amount: 950 })).toBe("plan 950 UYU mensual");
    expect(read("Corona\nPerno muñón\n$ 5.000", { service: "corona", amount: 5000 })).toBeNull();
    expect(read("Implante\nConsultar\nInjerto óseo\n$ 20.000", { service: "implante", amount: 20000 })).toBeNull();
  });
  it("lee la moneda pegada al monto", () => {
    expect(read("Consulta US $ 45", { service: "consulta", amount: 45 })).toBeNull();
    expect(read("Consulta US $ 45", { service: "consulta", amount: 45, currency: "USD" })).toBe("consulta 45 USD precio");
    expect(read("Implante dental USD850", { service: "implante", amount: 850, currency: "USD" })).toBe("implante 850 USD precio");
    expect(read("Implante 850USD", { service: "implante", amount: 850, currency: "USD" })).toBe("implante 850 USD precio");
    expect(read("Limpieza U$U 1.700", { service: "limpieza", amount: 1700 })).toBe("limpieza 1700 UYU precio");
    expect(read("Implantes $ 48.000", { service: "implante", amount: 48000 })).toBe("implante 48000 UYU precio");
    expect(read("Implante U$S 900 o $ 36.000", { service: "implante", amount: 900, currency: "USD" })).toBe("implante 900 USD precio");
  });
  it("un total que se paga en cuotas es un total, y la cuota no es el precio", () => {
    expect(read("Implante $ 48.000 en 12 cuotas de $ 4.000", { service: "implante", amount: 48000 })).toBe("implante 48000 UYU precio");
    expect(read("Implante $ 48.000 en 12 cuotas de $ 12.000", { service: "implante", amount: 12000 })).toBeNull();
    expect(read("Limpieza $ 500 de descuento", { service: "limpieza", amount: 500 })).toBeNull();
  });
  it("una promoción vence, y una lista de otro año también", () => {
    const promo = { service: "blanqueamiento", amount: 4400 };
    expect(read("Promo blanqueamiento $ 4.400 hasta diciembre 2026", promo)).toBe("blanqueamiento 4400 UYU promo");
    expect(read("Promo blanqueamiento $ 4.400 hasta diciembre 2026", promo, { day: "2027-02-01" })).toBeNull();
    for (const until of ["hasta el 31/12/24", "hasta el 31 de marzo de 2026", "hasta el 30 de noviembre", "válido en agosto"])
      expect(read(`Promo blanqueamiento $ 4.400 ${until}`, promo), until).toBeNull();
    expect(read("Aranceles vigentes 2023\nConsulta $ 800\nLimpieza $ 1.200", { service: "limpieza", amount: 1200, quote: "Limpieza $ 1.200" })).toBeNull();
    expect(read("Aranceles 2026\nConsulta $ 800\nLimpieza $ 1.200", { service: "limpieza", amount: 1200, quote: "Limpieza $ 1.200" })).toBe(
      "limpieza 1200 UYU precio"
    );
    expect(read("Desde 2015 cuidamos tu sonrisa. Limpieza $ 1.700", { service: "limpieza", amount: 1700 })).toBe("limpieza 1700 UYU precio");
  });
  it("una consulta es gratis sólo si eso es lo que dice", () => {
    const free = { service: "consulta", amount: 0 };
    for (const text of [
      "La primera consulta de evaluación no tiene costo.",
      "Consulta gratuita",
      "Consulta odontológica: sin costo.",
      "Consulta y revisión Diagnóstico clínico y radiográfico sin costo.",
    ])
      expect(read(text, free), text).toBe("consulta 0 UYU precio");
    for (const text of [
      "Consultá sin costo por WhatsApp",
      "La consulta no es gratuita",
      "Consulta $ 1.500. Estacionamiento sin cargo",
      "Segunda consulta gratis con el tratamiento",
      "Consulta gratis al contratar el plan",
    ])
      expect(read(text, free), text).toBeNull();
    expect(read("Blanqueamiento $ 4.400. Consultá por WhatsApp", { service: "consulta", amount: 4400 })).toBeNull();
  });
  it("en un gimnasio, la cuota es la del mes", () => {
    const cuota = (text: string, amount: number, kind = "precio") => read(text, { service: "cuota", amount, kind }, { rubro: "gimnasios" });
    expect(cuota("Pase diario $ 650 - Pase mensual $ 1.800", 1800)).toBe("cuota 1800 UYU mensual");
    expect(cuota("Cuotas mensuales\n3 veces por semana $ 1.850", 1850, "mensual")).toBe("cuota 1850 UYU mensual");
    expect(cuota("Plan Full\n$ 1.850\npor mes", 1850)).toBe("cuota 1850 UYU mensual");
    for (const [text, amount] of [
      ["Pase por un día $ 500", 500],
      ["Pase libre 1 día $ 500", 500],
      ["Pase turista $ 600", 600],
      ["Pase 10 clases $ 2.500", 2500],
      ["Plan Full $ 5.400 por trimestre", 5400],
      ["Plan Full\n$ 5.400\nTrimestral", 5400],
    ] as const)
      for (const kind of ["precio", "mensual"])
        expect(
          read(`Cuota mensual $ 1.800\n${text}`, { service: "cuota", amount, kind, quote: text.replace(/\n/g, " ") }, { rubro: "gimnasios" }),
          text
        ).toBeNull();
    for (const [text, amount] of [
      ["Pase diario $ 650 - Pase mensual $ 1.800", 650],
      ["Matrícula $ 1.000, cuota mensual $ 1.800", 1000],
      ["Plan trimestral $ 5.400", 5400],
      ["Semestral $ 8.900", 8900],
      ["Clase con personal trainer $ 700, plan a medida", 700],
      ["Cuota mensual $ 1.800. Tel 2400 1234", 2400],
    ] as const)
      expect(cuota(text, amount), text).toBeNull();
  });
  it("la cuota, la entrega o el ahorro no son el precio, estén donde estén", () => {
    for (const text of [
      "Ortodoncia en 12 cuotas sin interés de $ 2.900",
      "Ortodoncia $ 2.900 x 12 cuotas",
      "Ortodoncia 12 pagos de $ 2.900",
      "Ortodoncia 12 x $ 2.900",
      "Ortodoncia desde $ 2.900 en 12 cuotas",
      "Ortodoncia\nFinanciación en hasta 12 cuotas de\n$ 2.900",
      "Ortodoncia\n$ 2.900\nx 12 cuotas",
    ])
      expect(read(text, { service: "brackets", amount: 2900 }), text).toBeNull();
    expect(read("Implante dental\nEntrega inicial de solamente\n$ 15.000", { service: "implante", amount: 15000 })).toBeNull();
    expect(read("Blanqueamiento\nAhorrá pagando al contado hasta\n$ 1.500", { service: "blanqueamiento", amount: 1500 })).toBeNull();
    expect(read("Implante\n$ 48.000\nHasta 12 cuotas sin recargo", { service: "implante", amount: 48000 })).toBe("implante 48000 UYU precio");
  });
  it("lee la tarjeta que reparte el nombre, la aclaración y la forma de pago en renglones", () => {
    const card = "Limpieza / detartraje\npor maxilar\nEfectivo / transferencia\n$U 1.500\nDébito / crédito\n$U 1.650";
    expect(read(card, { service: "limpieza", amount: 1500 })).toBe("limpieza 1500 UYU parte");
    expect(read("Tratamiento de conducto\ntotal del plan de 3 sesiones\nEfectivo / transferencia\n$U 6.600", { service: "conducto", amount: 6600 })).toBe(
      "conducto 6600 UYU precio"
    );
    const last = `${card}\nImportes en pesos. El alcance se confirma en la consulta.`;
    expect(read(last, { service: "limpieza", amount: 1500 })).toBe("limpieza 1500 UYU parte");
    expect(read(last, { service: "consulta", amount: 1650 })).toBeNull();
    for (const service of ["implante", "corona"]) expect(read("Implante\ncon corona\n$ 45.000", { service, amount: 45000 }), service).toBeNull();
  });
  it("la ortodoncia se cobra por tramos, y la cuota de bienvenida no es la del plan", () => {
    expect(read("Ortodoncia con brackets cerámicos $ 12.000", { service: "brackets", amount: 12000 })).toBe("brackets 12000 UYU parte");
    expect(read("Ortodoncia: tratamiento completo $ 60.000", { service: "brackets", amount: 60000 })).toBe("brackets 60000 UYU precio");
    const plan = "Plan individual\nPara una persona\nCuota habitual $975 / mes\nPlan familiar\nAntes\n$943/ mes\nDurante los primeros 3 meses";
    expect(read(plan, { service: "plan", amount: 975 })).toBe("plan 975 UYU mensual");
    expect(read(plan, { service: "plan", amount: 943 })).toBeNull();
  });
  it("una promoción vence por la fecha de al lado, y sin fecha al mes de vista", () => {
    const promo = { service: "blanqueamiento", amount: 4400 };
    for (const text of [
      "Blanqueamiento $ 4.400\nPromoción válida hasta el 30 de noviembre",
      "Blanqueamiento\n$ 4.400\nVálido hasta el 30/11/2026",
      "PROMO NOVIEMBRE\nBlanqueamiento $ 4.400",
    ]) {
      expect(read(text, promo, { readAt: "2026-11-28", day: "2026-11-29" }), text).toBe("blanqueamiento 4400 UYU promo");
      expect(read(text, promo, { readAt: "2026-11-28", day: "2026-12-01" }), text).toBeNull();
    }
    expect(
      read(
        "Las dos ofertas estarán vigentes durante enero de 2027\nTe esperamos\nPrótesis parciales a $2.990",
        { service: "protesis", amount: 2990, kind: "promo" },
        { day: "2027-02-01" }
      )
    ).toBeNull();
    expect(read("Primera consulta gratis durante noviembre", { service: "consulta", amount: 0 }, { readAt: "2026-11-28", day: "2026-12-01" })).toBeNull();
    expect(read("Promo blanqueamiento $ 4.400", promo, { day: "2027-01-20" })).toBe("blanqueamiento 4400 UYU promo");
    expect(read("Promo blanqueamiento $ 4.400", promo, { day: "2027-02-01" })).toBeNull();
    expect(read("Promo blanqueamiento $ 4.400", promo, { day: "2027-02-01", seen: "2027-01-31" })).toBe("blanqueamiento 4400 UYU promo");
  });
  it("una promoción que todavía no empezó no se publica", () => {
    const text = "Las dos ofertas estarán vigentes durante enero de 2027\nTe esperamos\nPrótesis parciales a $2.990";
    const promo = { service: "protesis", amount: 2990, kind: "promo" };
    expect(read(text, promo, { day: "2026-12-31" })).toBeNull();
    expect(read(text, promo, { day: "2027-01-01" })).toBe("protesis 2990 UYU promo");
    const later = "Promo blanqueamiento $ 4.400\nA partir del 5 de enero de 2027";
    expect(read(later, { service: "blanqueamiento", amount: 4400 }, { day: "2027-01-04" })).toBeNull();
    expect(read(later, { service: "blanqueamiento", amount: 4400 }, { day: "2027-01-05" })).toBe("blanqueamiento 4400 UYU promo");
  });
  it("un trabajo sobre el tratamiento, algo provisorio o una parte no son el tratamiento", () => {
    for (const [text, service, amount] of [
      ["Control de ortodoncia $ 1.500", "brackets", 1500],
      ["Retiro de brackets $ 2.000", "brackets", 2000],
      ["Reparación de prótesis $ 2.500", "protesis", 2500],
      ["Corona provisoria $ 4.500", "corona", 4500],
    ] as const)
      expect(read(text, { service, amount }), text).toBeNull();
    expect(read("Remoción de sarro $ 1.500", { service: "limpieza", amount: 1500 })).toBe("limpieza 1500 UYU precio");
    expect(read("Carillas $ 8.000 por diente", { service: "carillas", amount: 8000 })).toBe("carillas 8000 UYU parte");
    expect(read("La instalación de brackets metálicos desde $ 8.000", { service: "brackets", amount: 8000 })).toBe("brackets 8000 UYU parte");
  });
  it("el precio de un conjunto no es el del último de la lista", () => {
    for (const [text, service, amount, rubro] of [
      ["PACK SONRISA\nConsulta\nLimpieza\nBlanqueamiento\n$ 7.500", "blanqueamiento", 7500, "dentistas"],
      ["Promo\nLimpieza\n+\nBlanqueamiento\n$ 5.000", "blanqueamiento", 5000, "dentistas"],
      ["Plan cachorro\nConsulta\nDesparasitación\nVacunas\n$ 3.500", "vacunas", 3500, "veterinarias"],
      ["Limpieza con blanqueamiento $ 6.000", "limpieza", 6000, "dentistas"],
    ] as const)
      expect(read(text, { service, amount }, { rubro }), text).toBeNull();
  });
  it("no publica lo que pagan los socios, lo que cuesta en general, un neto sin IVA, reales ni dos montos pegados", () => {
    for (const text of [
      "Beneficios para socios\nConsulta sin cargo",
      "Consulta sin cargo\nPara afiliados del plan",
      "Beneficios del Plan Premium\nConsultas sin cargo\nLimpieza sin cargo",
      "Consulta gratis comprando la vacuna",
    ])
      expect(read(text, { service: "consulta", amount: 0 }), text).toBeNull();
    for (const text of [
      "Limpieza socios $ 900\nno socios $ 1.700",
      "Limpieza\nPrecio exclusivo para socios\n$ 900",
      "Precios para socios\nConsulta $ 500\nLimpieza $ 900",
      "Limpieza R$ 900",
      "Limpieza $ 900 + IVA",
      "Limpieza\n$ 1.700 $ 900",
      "Una limpieza suele costar $ 900",
    ])
      expect(read(text, { service: "limpieza", amount: 900 }), text).toBeNull();
    expect(read("El costo promedio de un implante en Uruguay es de U$S 1.200.", { service: "implante", amount: 1200, currency: "USD" })).toBeNull();
    expect(
      read("En Uruguay, el precio de un implante dental puede oscilar entre U$S 900 y U$S 1.500.", { service: "implante", amount: 900, currency: "USD" })
    ).toBeNull();
  });
  it("lo que dijo un sitio que ya no contesta deja de publicarse", () => {
    const over = (readAt: string) =>
      place({
        details: { readAt: DAY, website: "https://sol.uy/", hours: null },
        site: { readAt, pages: PAGES, instagram: null, facebook: null },
        reading: reading({ services: [], prices: [price("limpieza", 1700, "Limpieza dental $ 1.700")] }),
      });
    expect(entryOf(over("2026-10-15"), DENTISTAS, DAY).prices).toHaveLength(1);
    expect(entryOf(over("2026-10-01"), DENTISTAS, DAY)).toMatchObject({ prices: [], siteReadAt: null });
  });
  it("lee las tablas y lo suelto de una tarjeta, sin el precio tachado", () => {
    const lines = (html: string) => readPage(html, "https://sol.uy/", undefined, undefined, readableLines).lines;
    expect(lines("<table><tr><th>Limpieza</th><td>$ 1.700</td></tr></table>")).toEqual(["Limpieza", "$ 1.700"]);
    expect(lines("<div><a>Limpieza</a><b>$ 1.700</b><p>Incluye <i>pulido</i>.</p></div>")).toEqual(["Limpieza $ 1.700", "Incluye pulido."]);
    expect(lines("<h2>Blanqueamiento</h2><p><del>$ 6.000</del> <ins>$ 4.400</ins></p>")).toEqual(["Blanqueamiento", "$ 4.400"]);
  });
  it("un byte suelto no rompe los tildes de toda la página", () => {
    expect(decodePage(Buffer.concat([Buffer.from("rehabilitación todos los días ", "utf8"), Buffer.from([0xa9])]))).toContain("rehabilitación todos los días");
    expect(decodePage(Buffer.from("Extracción “simple”".replace(/[“”]/g, '"'), "latin1"))).toBe('Extracción "simple"');
  });
  it("juzga la frase por lo que la página dice alrededor", () => {
    expect(says("No realizamos ortodoncia", "brackets", "realizamos ortodoncia")).toBe(false);
    expect(says("¿Hacen endodoncia?", "conducto", "Hacen endodoncia")).toBe(false);
    expect(says("No incluye:\nImplantes dentales", "implante", "Implantes dentales")).toBe(false);
    for (const text of ["El plan no incluye ortodoncia ni implantes", "Todos los tratamientos excepto implantes"])
      expect(says(text, "implante"), text).toBe(false);
    expect(says("No hay piscina", "piscina", undefined, "gimnasios")).toBe(false);
    expect(says("Implantes sin dolor. Realizamos cirugía guiada", "implante")).toBe(true);
    expect(says("Atención a niños sin dolor, trabajamos con sedación", "ninos")).toBe(true);
    expect(says("Si no podés esperar, atendemos urgencias", "urgencias")).toBe(true);
    expect(says("La limpieza elimina la placa bacteriana", "placa")).toBe(false);
    expect(says("Domicilio: Av. Italia 1234", "envio", undefined, "farmacias")).toBe(false);
    expect(says("Enviamos presupuesto en 24 horas", "24-horas", undefined, "cerrajerias")).toBe(false);
  });
  it("el rótulo es un trozo de la frase, no palabras sueltas", () => {
    const quote = "Implante $ 30.000 (no incluye corona)";
    const [price] = acceptReading(
      {
        hash: "",
        readAt: DAY,
        model: "m",
        raw: { prices: [{ service: "implante", label: "Implante con corona", amount: 30000, currency: "UYU", kind: "precio", quote }] },
      },
      DENTISTAS,
      [{ url: "https://sol.uy/", text: quote }],
      DAY
    ).prices;
    expect(price.label).toBe("Implantes");
  });
  it.each([
    ["gimnasios", "Club de Boxeo Palermo", ["artes-marciales"]],
    ["gimnasios", "Gamma Gym", []],
    ["gimnasios", "CrossFit Malvín", ["crossfit"]],
    ["cerrajerias", "Cerrajería del Automóvil", ["autos"]],
    ["dentistas", "Dra. Ana Laguardia Odontóloga", []],
    ["gomerias", "Gomería Ruta 24 Hnos. Pérez", []],
    ["gomerias", "Gomería 24hs Móvil", ["24-horas", "movil"]],
    ["peluquerias", "Peluquería y Barbería Infantil", ["barberia", "ninos"]],
    ["peluquerias", "Rosa Peluquería, Uñas y Depilación", ["unas", "depilacion"]],
    ["barberias", "Barbería La Navaja", ["afeitado"]],
    ["carnicerias", "Carnicería y Pollería Renz", ["pollo"]],
    ["carnicerias", "Fiambrería y Carnicería Don Andrés", ["fiambreria"]],
    ["carnicerias", "Autoservice y Carnicería Jhoanna", ["almacen"]],
    ["carnicerias", "Almacén de Carnes El Pinar", []],
    ["restaurantes", "Restaurante Peruano El Ceviche", ["pescados", "peruana"]],
    ["parrilladas", "La Casona - Parrillada y Pizzería", ["pizza"]],
    ["hamburgueserias", "Toronto Pizzería y Chivitería", ["chivitos", "pizza"]],
    ["panaderias", "Panadería y Confitería La Familia", ["confiteria"]],
    ["rotiserias", "Bocatti Empanadas Brunel", ["empanadas"]],
    ["bares", "Rincón Cervecero", []],
  ])("%s: «%s» dice %j", (rubro, name, services) => {
    expect(entryOf(place({ rubro, name }), rubroOf(rubro)!, DAY).services.map(service => service.key)).toEqual(services);
  });
  it.each([
    ["opticas", "Televisión Color Service", false],
    ["opticas", "Pizzería Excelente", false],
    ["opticas", "Fibra Óptica Uruguay", false],
    ["opticas", "Óptica y Fotografía Lamas", true],
    ["opticas", "Laboratorio Óptico Uruguayo", true],
    ["gomerias", "Goma Espuma Belén", false],
    ["gomerias", "Cubiertas y Techos Livianos", false],
    ["gomerias", "Gomería y Cubiertas Sur", true],
  ])("%s: «%s» entra: %s", (rubro, name, enters) => expect(!!facts({ name }, rubroOf(rubro)!)).toBe(enters));
  it("un nombre largo no queda en su abreviatura", () => {
    expect(placeName("Odont. María Fernanda Rodríguez Silva - Ortodoncia y Ortopedia Dentomaxilofacial, Pocitos")).toBe(
      "Odont. María Fernanda Rodríguez Silva"
    );
    expect(placeName("Prof. Dr. Juan Carlos Pérez Martínez - Implantología Oral y Rehabilitación, Punta Carretas")).toBe(
      "Prof. Dr. Juan Carlos Pérez Martínez"
    );
  });

  it("un renglón de la tabla igual a uno del pie no se borra", async () => {
    const foot = "<footer><ul><li>Consulta</li><li>Limpieza</li><li>Ortodoncia</li></ul></footer>";
    const page = (body: string) => `<html><body><h1>Clínica Sol</h1>${body}${foot}</body></html>`;
    const pages: Record<string, string> = {
      "https://sol.uy/": page('<p>Inicio</p><a href="/precios">Precios</a><a href="/servicios">Servicios</a>'),
      "https://sol.uy/precios": page("<table><tr><td>Extracción</td><td>$ 2.500</td></tr><tr><td>Limpieza</td><td>$ 1.700</td></tr></table>"),
      "https://sol.uy/servicios": page("<p>Implantes</p>"),
    };
    const site = await readSite("https://sol.uy/", DAY, async url => ({ status: pages[url] ? 200 : 404, body: pages[url] ?? "", finalUrl: url }), 0);
    expect(site!.pages.map(({ text }) => text)).toEqual([
      "Clínica Sol\nInicio\nPrecios Servicios\nConsulta\nLimpieza\nOrtodoncia",
      "Extracción\n$ 2.500\nLimpieza\n$ 1.700",
      "Implantes",
    ]);
  });
  it("un pedido no termina en la propia máquina ni en una red privada", async () => {
    for (const address of ["127.0.0.1", "10.0.0.5", "100.127.197.46", "169.254.169.254", "::1", "::ffff:127.0.0.1", "fd00::1"])
      expect(isInternalAddress(address), address).toBe(true);
    for (const address of ["104.234.204.107", "2606:4700::1111"]) expect(isInternalAddress(address), address).toBe(false);
    expect(() => publicOnly.beforeRedirect({ href: "http://127.0.0.1:2221/placeDetails" })).toThrow();
    expect(() => publicOnly.beforeRedirect({ href: "https://sol.uy/inicio" })).not.toThrow();
  });
});

describe("los topes y las fallas de Google", () => {
  const raws = (count: number, name = "Clínica Dental") =>
    Array.from({ length: count }, (_, i) => raw(`p${i}`, { name: `${name} p${i}`, geometry: { location: { lat: -34.9, lng: -56.16 + i / 10_000 } } }));
  const open = (placeId: string, over = {}) => ({
    placeId,
    name: `Clínica Dental ${placeId}`,
    types: ["dentist"],
    website: null as string | null,
    hours: undefined,
    status: "OPERATIONAL",
    phone: null as string | null,
    photo: null as string | null,
    ...over,
  });
  /** Todo el país contesta lo mismo: un barrido es una pasada por los cuadrados grandes. */
  const answers = (list: unknown[]) => (): AskNearby => async () => ({ results: list, next: null });
  const options = (store: ReturnType<typeof memoryStore>, day: string, over: Partial<RunOptions> = {}): RunOptions => ({
    store,
    googleBase: "http://proxy",
    locate: () => null,
    now: new Date(`${day}T12:00:00Z`),
    day,
    until: Date.now() + 60_000,
    only: "dentistas",
    ask: answers(raws(30)),
    details: async id => open(id),
    survey: async () => null,
    read: async () => null,
    wait: noWait,
    log: () => undefined,
    ...over,
  });
  const ids = (store: ReturnType<typeof memoryStore>) => store.published.get("dentistas")!.entries.map(entry => entry.placeId);

  it("sin tope de pedidos: una corrida barre el país entero y lee todas las fichas que faltan", async () => {
    const list = raws(1_000);
    const details = vi.fn(async (id: string) => open(id));
    const store = memoryStore();
    // Cincuenta por cuadrado: ninguno llega lleno.
    let from = 0;
    const ask = async () => ({ results: list.slice(from, (from += 50)), next: null });
    await runNegocios(options(store, DAY, { ask: () => ask, details }));
    expect((await store.state("dentistas")).sweptAt).toBe(DAY);
    expect(details).toHaveBeenCalledTimes(list.length);
    expect(store.counters.size).toBe(0);
  });
  it("si Claude no leyó las opiniones y están por vencer, la ficha se pide otra vez", async () => {
    const store = memoryStore();
    const list = raws(1).map(item => ({ ...item, user_ratings_total: 20 }));
    const reviews = Array.from({ length: 5 }, (_, i) => ({ text: `Muy buena atención, me explicaron todo con paciencia ${i}` }));
    const details = vi.fn(async (id: string) => ({ ...open(id), reviews }));
    const run = (day: string, over: Partial<RunOptions> = {}) =>
      runNegocios(options(store, day, { ask: answers(list), details, opinions: async () => null, ...over }));
    await run(DAY);
    expect(details).toHaveBeenCalledTimes(1);
    const since = async () => (await store.places("dentistas"))[0].unread?.since;
    expect(await since()).toBe(DAY);
    await run("2027-01-09");
    expect(details).toHaveBeenCalledTimes(1);
    await run("2027-01-10");
    expect(details).toHaveBeenCalledTimes(2);
    expect(await since()).toBe("2027-01-10");
  });
  it("un barrido que gasta su reloj no deja a las fichas ni a los sitios sin el suyo", async () => {
    const run = async (stageMs?: number) => {
      const late = options(memoryStore(), DAY, { stageMs });
      const details = vi.fn(async (id: string) => ({ ...open(id), website: `https://${id}.com.uy` }));
      const survey = vi.fn(async () => null);
      Object.assign(late, { details, survey });
      late.ask = () => async () => ((late.until = 0), { results: raws(30), next: null });
      await runNegocios(late);
      return [details.mock.calls.length, survey.mock.calls.length];
    };
    expect(await run()).toEqual([0, 0]);
    expect(await run(60_000)).toEqual([30, 30]);
  });
  it("a la hora límite deja de leer fichas y sigue en la próxima corrida", async () => {
    const store = memoryStore();
    const late = options(store, DAY);
    const asked: string[] = [];
    late.details = async id => {
      if (asked.push(id) === 10) late.until = 0;
      return open(id);
    };
    expect(await runNegocios(late)).toBe(true);
    expect(asked).toHaveLength(10);
    await runNegocios(options(store, "2026-12-28", { details: async id => (asked.push(id), open(id)) }));
    expect(new Set(asked).size).toBe(30);
    expect(asked).toHaveLength(30);
  });
  it("el primer barrido pregunta con todas las palabras del rubro y lo cierra el mismo día", async () => {
    const asked = new Set<string>();
    vi.stubGlobal("fetch", async (url: string) => {
      const query = new URL(url).searchParams;
      asked.add(query.get("keyword") ?? query.get("type")!);
      return new Response(JSON.stringify({ status: "OK", results: raws(30) }));
    });
    const store = memoryStore();
    expect(await runNegocios(options(store, DAY, { ask: undefined }))).toBe(true);
    expect(ids(store)).toHaveLength(30);
    expect(await store.state("dentistas")).toMatchObject({ sweptAt: DAY, found: 30 });
    expect([...asked]).toEqual(["dentista", "clínica dental"]);
    vi.unstubAllGlobals();
  });
  it("mira primero las fichas de los rubros de arriba", async () => {
    const seen: string[] = [];
    const store = memoryStore();
    const which = (key: string) =>
      key === "ferreterias" ? raws(3).map(item => ({ ...item, place_id: `f-${item.place_id}`, name: "Ferretería Sol", user_ratings_total: 900 })) : raws(3);
    await runNegocios(
      options(store, DAY, {
        only: undefined,
        ask: rubro => (/^(dentistas|ferreterias)$/.test(rubro.key) ? answers(which(rubro.key))() : answers([])()),
        details: async id => (seen.push(id), open(id)),
      })
    );
    expect(seen.map(id => id.startsWith("f-"))).toEqual([false, false, false, true, true, true]);
  });
  it("distingue la ficha que no existe de la que no contestó", async () => {
    for (const [status, want] of [
      ["NOT_FOUND", "gone"],
      ["ZERO_RESULTS", "gone"],
      ["INVALID_REQUEST", null],
      ["OVER_QUERY_LIMIT", null],
    ] as const) {
      vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ data: { status } })));
      expect(await readDetails("http://proxy", "x"), status).toBe(want);
    }
    vi.unstubAllGlobals();
  });
  it("un corte de un momento no deja a una ciudad afuera", async () => {
    let calls = 0;
    const asked = new Set<string>();
    const end = await runSweep(newSweep(), {
      ask: async search => {
        calls++;
        const key = `${search.lat},${search.lng}`;
        if (asked.has(key)) return { results: [], next: null };
        asked.add(key);
        return calls % 5 ? { results: [], next: null } : null;
      },
      mayAsk: () => true,
      onCell: async () => undefined,
      wait: noWait,
    });
    expect(end).toMatchObject({ pending: [], failed: 0, outage: false });
    expect(end.leaves).toHaveLength(rootCells().length);
  });
  it("con Google caído el barrido se corta enseguida y sigue otro día", async () => {
    const ask = vi.fn(async () => null);
    const store = memoryStore();
    expect(await runNegocios(options(store, DAY, { ask: () => ask }))).toBe(false);
    expect(ask.mock.calls.length).toBeLessThan(20);
    expect((await store.state("dentistas")).state!.pending).toHaveLength(rootCells().length * DENTISTAS.searches.length);
    await runNegocios(options(store, "2026-12-28"));
    expect(ids(store)).toHaveLength(30);
  });
  it("el estado guardado nunca da por hecho un cuadrado cuyos negocios no se guardaron", async () => {
    const saved = new Set<string>();
    let bad = 0;
    await runSweep(newSweep(), {
      ask: async search => ({ results: [{ id: `${search.lat},${search.lng}` }], next: null }),
      mayAsk: () => true,
      wait: noWait,
      onCell: async (places, state: SweepState) => {
        await new Promise(resolve => setTimeout(resolve, 1));
        places.forEach(found => saved.add((found as { id: string }).id));
        bad += state.leaves.filter(cell => !saved.has(`${cell.lat},${cell.lng}`)).length;
      },
    });
    expect(bad).toBe(0);
  });
  it("si se corta justo antes de cerrar, cierra sin volver a preguntar", async () => {
    const store = memoryStore();
    const save = store.saveState;
    store.saveState = async (rubro, state) => {
      if (state.sweptAt) throw new Error("se cayó la base");
      await save(rubro, state);
    };
    await expect(runNegocios(options(store, DAY))).rejects.toThrow();
    store.saveState = save;
    const ask = vi.fn(async () => ({ results: [], next: null }));
    await runNegocios(
      options(store, "2026-12-28", {
        ask: rubro => (rubro.key === "dentistas" ? ask : async () => ({ results: [], next: null })),
        only: undefined,
      })
    );
    expect(ask).not.toHaveBeenCalled();
    expect(ids(store)).toHaveLength(30);
  });
  it("la primera corrida llena todos los rubros, y a los 30 días los relee a todos", async () => {
    const store = memoryStore();
    const run = async (day: string): Promise<string[]> => {
      const asked = new Set<string>();
      await runNegocios(
        options(store, day, { only: undefined, ask: rubro => (asked.add(rubro.key), async () => ({ results: [], next: null })) })
      );
      return [...asked];
    };
    expect(await run(DAY)).toEqual(RUBROS.map(rubro => rubro.key));
    const after = (days: number): string => new Date(Date.parse(DAY) + days * 86_400_000).toISOString().slice(0, 10);
    expect(await run(after(29))).toEqual([]);
    expect((await run(after(30))).sort()).toEqual(RUBROS.map(rubro => rubro.key).sort());
  });
  it("un rubro nuevo se llena el mismo día, detrás de los publicados que toca releer", async () => {
    const fresh = ["peluquerias", "barberias"];
    const published = RUBROS.map(rubro => rubro.key).filter(key => !fresh.includes(key));
    const seeded = async () => {
      const store = memoryStore();
      for (const key of published) await store.saveState(key, { ...(await store.state(key)), sweptAt: "2026-11-20", sweptFrom: "2026-11-20" });
      return store;
    };
    const asked = new Set<string>();
    const all = options(await seeded(), DAY, { only: undefined, ask: rubro => (asked.add(rubro.key), async () => ({ results: [], next: null })) });
    expect(await runNegocios(all)).toBe(true);
    expect([...asked]).toEqual([...published, ...fresh]);
    // Si el reloj corta la corrida, el que espera es el nuevo.
    const late = options(await seeded(), DAY, { only: undefined });
    late.ask = () => async () => ((late.until = 0), { results: [], next: null });
    await runNegocios(late);
    for (const key of fresh) expect((await late.store.state(key)).startedAt).toBeNull();
    // Entre una relectura y dejar de publicarse queda lugar para el aviso de classes/freshness/registry.ts (66 días).
    expect(PUBLISH_DAYS).toBeGreaterThan(66);
  });
  it("un barrido sin cerrar no manda a buscar a los que todavía no vio", async () => {
    const store = memoryStore();
    await runNegocios(options(store, DAY));
    const details = vi.fn(async (id: string) => open(id));
    await runNegocios(options(store, "2027-01-25", { ask: () => async () => null, details }));
    expect(details).not.toHaveBeenCalled();
  });
  it("los que hay son menos de verdad: el segundo barrido igual de flaco se cree", async () => {
    const store = memoryStore();
    await runNegocios(options(store, DAY));
    const fewer = { ask: answers(raws(10)) };
    expect(await runNegocios(options(store, "2027-01-25", fewer))).toBe(false);
    expect(await runNegocios(options(store, "2027-01-28", fewer))).toBe(true);
    expect(await store.state("dentistas")).toMatchObject({ found: 10, thin: null, sweptAt: "2027-01-28" });
  });
  it("al que cambió de rubro, o al que Google juntó con otro, no se lo publica más", async () => {
    const store = memoryStore();
    await runNegocios(options(store, DAY));
    const list = raws(30).filter((_, i) => i !== 1 && i !== 2);
    Object.assign(list[0], { name: "Beauty Point" });
    const details = async (id: string) => open(id, id === "p1" ? { name: "Dra. Karina Grauer", types: ["store"] } : id === "p2" ? { placeId: "p5" } : {});
    await runNegocios(options(store, "2027-01-25", { ask: answers(list), details }));
    expect(ids(store)).toHaveLength(27);
    for (const id of ["p0", "p1", "p2"]) expect(ids(store)).not.toContain(id);
  });
  it("si cambia de sitio web, lo que decía el anterior se va", async () => {
    const store = memoryStore();
    const survey = vi.fn(async (_website: string, day: string) => ({ readAt: day, pages: PAGES, instagram: null, facebook: null, whatsapp: null }));
    const read = async () => reading({ services: [], prices: [price("limpieza", 1700, "Limpieza dental $ 1.700")] });
    const at = (website: string) => ({ ask: answers(raws(1)), details: async (id: string) => open(id, { website }), survey, read });
    await runNegocios(options(store, DAY, at("https://vieja.uy/")));
    expect(store.published.get("dentistas")!.entries[0].prices).toHaveLength(1);
    await runNegocios(options(store, "2027-07-15", { ...at("https://nueva.uy/"), survey: async () => null }));
    expect(store.published.get("dentistas")!.entries[0]).toMatchObject({ website: "https://nueva.uy/", prices: [], siteReadAt: null });
  });
  it("dos sitios que Claude nunca puede leer no tapan a los demás", async () => {
    const store = memoryStore();
    const read = vi.fn(async (_rubro: unknown, name: string) =>
      /p[34]$/.test(name) ? null : { ...reading({ services: [], prices: [] }), hash: readingHash("dentistas", [{ url: "", text: name }]) }
    );
    const over = {
      ask: answers(raws(12)),
      details: async (id: string) => open(id, { website: `https://${id}.uy/` }),
      read,
      survey: async (website: string, day: string) => ({
        readAt: day,
        pages: [{ url: website, text: `Clínica Dental ${new URL(website).hostname.split(".")[0]}` }],
        instagram: null,
        facebook: null,
        whatsapp: null,
      }),
    };
    await runNegocios(options(store, DAY, over));
    await runNegocios(options(store, "2026-12-28", { ...over, noGoogle: true }));
    expect([...store.saved.values()].filter(saved => saved.reading)).toHaveLength(10);
  });
});

it("dos dominios que se redirigen entre sí no dejan al lector dando vueltas", async () => {
  const other = { "clinica.uy": "https://clinica.com.uy/", "clinica.com.uy": "https://clinica.uy/" } as Record<string, string>;
  const page = vi.fn(async (url: string) => {
    const { hostname, pathname } = new URL(url);
    return pathname === "/robots.txt" ? { status: 404, body: "", finalUrl: url } : { status: 200, body: "<html><body>Hola</body></html>", finalUrl: other[hostname] };
  });
  expect(await crawlSite("https://clinica.uy/", page, { wait: 0 })).toBeNull();
  expect(page).toHaveBeenCalledTimes(4);
});

it("los rubros están bien formados", () => {
  expect(new Set(RUBROS.map(rubro => rubro.key)).size).toBe(RUBROS.length);
  for (const rubro of RUBROS) {
    expect(rubro.searches.length, rubro.key).toBeGreaterThan(0);
    for (const search of rubro.searches) expect(!!search.type !== !!search.keyword, rubro.key).toBe(true);
    expect(rubro.accept.source).not.toMatch(/[áéíóúñA-Z]/);
    expect(new Set(rubro.services.map(service => service.key)).size, rubro.key).toBe(rubro.services.length);
    for (const { proof, name } of rubro.services) for (const pattern of [proof, name]) expect(pattern?.source ?? "").not.toMatch(/[áéíóúñA-Z]/);
  }
});

describe("la foto y el WhatsApp", () => {
  const own = { photo_reference: "own", html_attributions: ['<a href="https://maps.google.com/x">Clínica Sol &amp; Luna</a>'] };
  const visitor = { photo_reference: "visitor", html_attributions: ['<a href="https://maps.google.com/y">Ana Pérez</a>'] };
  const NUMBERS = { p0: "+598 99 111 222", p1: "+598 2604 7480", p2: "0800 1234", p3: "+598 98 333 444" } as Record<string, string>;
  const entry = (number: string, hasWhatsapp: boolean) => ({ number, success: true, hasWhatsapp, type: "MOBILE" });
  const reader = (over: Partial<WhatsappReader> = {}): WhatsappReader => ({
    check: vi.fn(async (numbers: readonly string[]) => new Map(numbers.map(number => [number, entry(number, number !== "59826047480")] as const))),
    profile: vi.fn(async (number: string) => ({ number, name: "Clínica" })),
    ...over,
  });
  const run = (store: ReturnType<typeof memoryStore>, whatsapp: WhatsappReader | null, over: Partial<RunOptions> = {}) =>
    runNegocios({
      store,
      googleBase: "http://proxy",
      locate: () => null,
      now: new Date(`${DAY}T12:00:00Z`),
      day: DAY,
      until: Date.now() + 60_000,
      only: "dentistas",
      ask: () => async () => ({ results: Array.from({ length: 4 }, (_, i) => raw(`p${i}`)), next: null }),
      details: async placeId => ({
        placeId,
        name: `Clínica Dental ${placeId}`,
        types: ["dentist"],
        website: null,
        hours: undefined,
        status: "OPERATIONAL",
        phone: NUMBERS[placeId] ?? null,
        photo: placeId === "p0" ? "ref" : null,
      }),
      survey: async () => null,
      read: async () => null,
      opinions: async () => null,
      whatsapp,
      wait: noWait,
      log: () => undefined,
      ...over,
    });
  const saved = (store: ReturnType<typeof memoryStore>, id: string) => [...store.saved.values()].find(({ placeId }) => placeId === id)!;

  it("de las fotos, sólo la que subió el negocio", () => {
    expect(ownPhoto("Clínica Sol & Luna", [visitor, own])).toBe("own");
    expect(ownPhoto("Clínica Sol & Luna", [visitor])).toBeNull();
    expect(ownPhoto("", [{ photo_reference: "x", html_attributions: [""] }])).toBeNull();
    expect(ownPhoto("Clínica", undefined)).toBeNull();
  });
  it("guarda el veredicto y el perfil, publica sólo la marca, y borra el teléfono", async () => {
    const store = memoryStore();
    const whatsapp = reader();
    await run(store, whatsapp);
    // El 0800 no se consulta.
    expect(whatsapp.check).toHaveBeenCalledTimes(1);
    expect(saved(store, "p0")).toMatchObject({ phone: null, whatsapp: { status: "yes", hash: phoneHash("099 111 222".replace(/^0/, "+598")), profileAt: DAY, profile: expect.any(Object) } });
    expect(saved(store, "p1")).toMatchObject({ phone: null, whatsapp: { status: "no", profile: null } });
    expect(saved(store, "p2")).toMatchObject({ phone: null, whatsapp: null });
    const published = store.published.get("dentistas")!.entries;
    expect(published.filter(one => one.whatsapp).map(one => one.placeId)).toEqual(["p0", "p3"]);
    expect(published.filter(one => one.photo).map(one => one.placeId)).toEqual(["p0"]);
    expect(JSON.stringify(published)).not.toMatch(/1222|"ref"|99 111|hash/);
  });
  it("una falla del checker no es un «no»: queda para mañana y vence en dos semanas", async () => {
    const store = memoryStore();
    expect(await run(store, reader({ check: async () => Promise.reject(new Error("401")) }))).toBe(true);
    expect(saved(store, "p0")).toMatchObject({ phone: { number: NUMBERS.p0 }, whatsapp: null });
    const unverified = reader({ check: async numbers => new Map(numbers.map(number => [number, { number, success: false, error: "unverified" }])) });
    await run(store, unverified, { noGoogle: true });
    expect(saved(store, "p0")).toMatchObject({ phone: { number: NUMBERS.p0 }, whatsapp: null });
    const late = reader();
    await run(store, late, { noGoogle: true, day: "2027-01-15" });
    expect(late.check).not.toHaveBeenCalled();
    expect([...store.saved.values()].some(({ phone }) => phone)).toBe(false);
  });
  it("un perfil que nunca contesta pasa al final de la cola", async () => {
    const store = memoryStore();
    const asked: string[] = [];
    const whatsapp = reader({ profile: async number => (asked.push(number), number === "59899111222" ? null : { number }) });
    await run(store, whatsapp);
    await run(store, whatsapp, { noGoogle: true });
    expect(saved(store, "p0")).toMatchObject({ phone: { tries: 2 }, whatsapp: { status: "yes", profile: null } });
    expect(saved(store, "p3").phone).toBeNull();
    expect(asked).toHaveLength(3);
  });
  it("sin la clave del checker no se guarda ningún teléfono, y el que había vence igual", async () => {
    expect(whatsappReader({})).toBeNull();
    const store = memoryStore();
    await run(store, null);
    expect([...store.saved.values()].some(({ phone }) => phone)).toBe(false);
    await store.savePlaces([{ ...saved(store, "p0"), phone: { since: DAY, number: NUMBERS.p0 } }]);
    await run(store, null, { noGoogle: true, day: "2027-01-15" });
    expect(saved(store, "p0").phone).toBeNull();
  });
  it("quien pidió la baja no se consulta, y lo que ya se sabía de su número se borra", async () => {
    const optedOut = new Set([phoneHash(NUMBERS.p0)]);
    const fresh = memoryStore();
    const whatsapp = reader();
    await run(fresh, whatsapp, { optedOut });
    expect(vi.mocked(whatsapp.check).mock.calls.flat(2)).not.toContain("59899111222");
    const store = memoryStore();
    await run(store, reader());
    expect(saved(store, "p0").whatsapp).toMatchObject({ status: "yes" });
    // También si ese día no hay clave.
    await run(store, null, { noGoogle: true, optedOut });
    expect(saved(store, "p0")).toMatchObject({ phone: null, whatsapp: null });
    expect(store.published.get("dentistas")!.entries.find(one => one.placeId === "p0")!.whatsapp).toBeUndefined();
  });
  it("al volver a leer la ficha, el perfil queda hasta que haya otro; de un número nuevo no queda nada", async () => {
    const store = memoryStore();
    await run(store, reader());
    const later = { day: "2027-04-15", now: new Date("2027-04-15T12:00:00Z") };
    const mute = reader({ profile: async () => null });
    await run(store, mute, later);
    expect(saved(store, "p0").whatsapp).toMatchObject({ checkedAt: later.day, profile: expect.any(Object), profileAt: DAY });

    const moved = memoryStore();
    await run(moved, reader());
    const details: RunOptions["details"] = async placeId => ({
      placeId,
      name: `Clínica Dental ${placeId}`,
      types: ["dentist"],
      website: null,
      hours: undefined,
      status: "OPERATIONAL",
      phone: "+598 97 555 666",
      photo: null,
    });
    await run(moved, reader({ check: async () => Promise.reject(new Error("503")) }), { ...later, details });
    expect(saved(moved, "p0").whatsapp).toBeNull();
  });
  describe("el número que enlaza su sitio", () => {
    const withSite = (number: string | null): Partial<RunOptions> => ({
      details: async placeId => ({
        placeId,
        name: `Clínica Dental ${placeId}`,
        types: ["dentist"],
        website: `https://${placeId}.com.uy/`,
        hours: undefined,
        status: "OPERATIONAL",
        phone: NUMBERS[placeId] ?? null,
        photo: null,
      }),
      survey: async (_website, day) => ({ readAt: day, pages: [], instagram: null, facebook: null, whatsapp: number }),
    });
    const marked = (store: ReturnType<typeof memoryStore>) =>
      store.published.get("dentistas")!.entries.flatMap(one => (one.whatsapp ? [one.placeId] : []));

    it("se publica sólo si el checker dice que tiene", async () => {
      const store = memoryStore();
      await run(store, reader(), withSite("+59891222333"));
      expect(saved(store, "p1")).toMatchObject({ whatsapp: { status: "no" }, siteWhatsapp: { number: "+59891222333", status: "yes", checkedAt: DAY } });
      expect(marked(store)).toEqual(["p0", "p1", "p2", "p3"]);
      const silent = memoryStore();
      await run(silent, reader({ check: async () => new Map() }), withSite("+59891222333"));
      expect(marked(silent)).toEqual([]);
    });
    it("si es el mismo que el de Google, manda lo que se averiguó de ése", async () => {
      const store = memoryStore();
      await run(store, reader(), withSite("+59826047480"));
      expect(saved(store, "p1")).toMatchObject({ whatsapp: { status: "no" } });
      expect(saved(store, "p1").siteWhatsapp ?? null).toBeNull();
      expect(marked(store)).toEqual(["p0", "p3"]);
    });
    it("deja de publicarse cuando el sitio lo saca o su dueño pide la baja", async () => {
      const store = memoryStore();
      await run(store, reader(), withSite("+59891222333"));
      await run(store, reader(), { ...withSite("+59891222333"), noGoogle: true, optedOut: new Set([phoneHash("+59891222333")]) });
      expect(marked(store)).toEqual(["p0", "p3"]);
      const other = memoryStore();
      await run(other, reader(), withSite("+59891222333"));
      await run(other, reader(), { ...withSite(null), noGoogle: true, day: "2027-01-30", now: new Date("2027-01-30T12:00:00Z") });
      expect(saved(other, "p1").siteWhatsapp).toBeNull();
    });
  });
  it("si se corta la lectura de perfiles, el directorio sale igual y la corrida avisa", async () => {
    const memory = memoryStore();
    const store: typeof memory = {
      ...memory,
      savePlaces: async places => {
        if (places.some(place => place.whatsapp?.profileAt)) throw new Error("sin base");
        await memory.savePlaces(places);
      },
    };
    expect(await run(store, reader())).toBe(false);
    expect(memory.published.get("dentistas")!.entries).toHaveLength(4);
  });
  it("una ficha leída antes de que se guardara la foto se vuelve a leer una vez", async () => {
    const store = memoryStore();
    await run(store, null);
    const seen = vi.fn(async () => null);
    await run(store, null, { ask: () => async () => null, details: seen });
    expect(seen).not.toHaveBeenCalled();
    const old = saved(store, "p0");
    delete old.details!.photo;
    await store.savePlaces([old]);
    await run(store, null, { ask: () => async () => null, details: seen });
    expect(seen).toHaveBeenCalledTimes(1);
  });
  it.each([
    ["https://wa.me/59899123456?text=Hola", "+59899123456"],
    ["https://api.whatsapp.com/send?text=hola&phone=%2B598%2099123456", "+59899123456"],
    ["https://api.whatsapp.com/send?phone=598099123456", "+59899123456"],
    ["https://web.whatsapp.com/send/?phone=099123456", "+59899123456"],
    ["https://wa.me/message/ABC123", null],
    ["https://wa.me/5491155551234", null],
  ])("de %s saca %s", (href, number) => expect(whatsappNumber(href)).toBe(number));
  it("el sitio que enlaza dos números no dice cuál es", async () => {
    const home = (...numbers: string[]) => async (url: string) => ({
      status: url === "https://sol.uy/" ? 200 : 404,
      body: `<html><body>Clínica Sol ${numbers.map(number => `<a href="https://wa.me/${number}">Escribinos</a>`).join(" ")}</body></html>`,
      finalUrl: url,
    });
    expect((await readSite("https://sol.uy/", DAY, home("59899123456", "59899123456"), 0))!.whatsapp).toBe("+59899123456");
    expect((await readSite("https://sol.uy/", DAY, home("59899123456", "59899123457"), 0))!.whatsapp).toBeNull();
  });
});

describe("las opiniones de Google", () => {
  const TEXTS = ["Muy amable y precios accesibles", "Me cobraron carísimo y me dolió", "Excelente, muy amables"];
  const said = (review: number, topic: string, good: boolean, quote: string): RawMention => ({ business: 1, review, topic, good, quote });
  it("cuenta opiniones, no menciones, y sólo con la frase escrita en esa opinión", () => {
    const counted = countOpinions(
      "dentistas",
      TEXTS,
      [
        said(1, "trato", true, "Muy  amable"),
        said(1, "trato", true, "amable"),
        said(3, "trato", true, "muy amables"),
        said(1, "precio", true, "precios accesibles"),
        said(2, "precio", false, "cobraron carísimo"),
        said(3, "dolor", true, "no dolió nada"),
        said(2, "rapidez", true, "muy amables"),
        said(9, "trato", true, "amable"),
        said(2, "dolor", false, "me dolió"),
        said(2, "dolor", true, "me dolió"),
        said(1, "variedad", true, "amable"),
      ],
      DAY
    );
    expect(counted).toEqual({
      readAt: DAY,
      read: 3,
      topics: [
        { key: "trato", good: 2, bad: 0 },
        { key: "precio", good: 1, bad: 1 },
      ],
    });
  });
  it("con menos de tres escritas no dice nada", () => {
    expect(opinionTexts([{ text: "Muy amable" }, { text: "" }, { rating: 5 }, { text: "Buen precio" }])).toBeNull();
    expect(opinionTexts(TEXTS.map(text => ({ text })))).toEqual(TEXTS);
    // La misma repetida es una.
    expect(opinionTexts([TEXTS[0], TEXTS[0], TEXTS[1]].map(text => ({ text })))).toBeNull();
  });
  const reviewed = (id: string, over = {}) => ({
    placeId: id,
    name: `Clínica Dental ${id}`,
    types: ["dentist"],
    website: null,
    hours: undefined,
    status: "OPERATIONAL",
    phone: null,
    photo: null,
    reviews: TEXTS.map(text => ({ text })),
    ...over,
  });
  const run = (store: ReturnType<typeof memoryStore>, over: Partial<RunOptions>) =>
    runNegocios({
      store,
      googleBase: "http://proxy",
      locate: () => null,
      now: new Date(`${DAY}T12:00:00Z`),
      day: DAY,
      until: Date.now() + 60_000,
      only: "dentistas",
      ask: () => async () => ({ results: Array.from({ length: 10 }, (_, i) => raw(`p${i}`, { user_ratings_total: 20 - i })), next: null }),
      survey: async () => null,
      read: async () => null,
      wait: noWait,
      log: () => undefined,
      details: async id => reviewed(id),
      ...over,
    });
  const counts = (texts: readonly string[]) => ({ readAt: DAY, read: texts.length, topics: [{ key: "trato", good: 2, bad: 0 }] });
  it("publica los conteos y borra los textos al leerlos", async () => {
    const store = memoryStore();
    const sizes: number[] = [];
    await run(store, { opinions: async (_, batch) => (sizes.push(batch.length), batch.map(counts)) });
    expect(sizes).toEqual([8, 2]);
    expect([...store.saved.values()].every(place => place.unread === null && place.opinions?.read === 3)).toBe(true);
    expect(JSON.stringify(store.published.get("dentistas"))).not.toContain("accesibles");
    expect(store.published.get("dentistas")!.entries[0].opinions).toEqual(counts(TEXTS));
  });
  it("si Claude calla, quedan para mañana; si no se entiende una tanda, se pregunta de a uno", async () => {
    const store = memoryStore();
    await run(store, { opinions: async () => null });
    expect([...store.saved.values()].filter(place => place.unread)).toHaveLength(10);
    const sizes: number[] = [];
    await run(store, { noGoogle: true, opinions: async (_, batch) => (sizes.push(batch.length), batch.length === 8 ? "unusable" : batch.map(counts)) });
    expect(sizes).toEqual([8, 2, ...Array(8).fill(1)]);
    expect([...store.saved.values()].every(place => !place.unread && place.opinions)).toBe(true);
  });
  it("lo que nadie leyó en dos semanas se borra, y las opiniones no se piden donde hay pocas", async () => {
    const store = memoryStore();
    const asked: boolean[] = [];
    await run(store, {
      opinions: async () => null,
      details: async (id, reviews) => (asked.push(reviews), reviewed(id)),
      ask: () => async () => ({ results: [raw("p1"), raw("p2", { user_ratings_total: 2 })], next: null }),
    });
    expect(asked).toEqual([true, false]);
    const never = vi.fn(async () => null);
    await run(store, { noGoogle: true, day: "2027-01-15", opinions: never });
    expect(never).not.toHaveBeenCalled();
    expect([...store.saved.values()].some(place => place.unread)).toBe(false);
  });
});

describe("el sitio que se mudó y el monto escrito dos veces", () => {
  it("sigue a la misma clínica en otra terminación, con el robots.txt de allá, y no a un dominio que hoy es de otro", async () => {
    const page =
      (to: string, robots = "") =>
      async (url: string) =>
        url.endsWith("/robots.txt")
          ? { status: 200, body: url.includes(".com.uy") ? robots : "", finalUrl: url }
          : { status: 200, body: "<html><body><p>Limpieza dental $ 1.700</p></body></html>", finalUrl: to };
    expect((await readSite("https://clinicasol.uy/", DAY, page("https://www.clinicasol.com.uy/"), 0))?.pages[0].url).toBe("https://www.clinicasol.com.uy/");
    expect(await readSite("https://clinicasol.uy/", DAY, page("https://www.clinicasol.com.uy/", "User-agent: *\nDisallow: /"), 0)).toBeNull();
    expect(await readSite("https://clinicasol.uy/", DAY, page("https://apuestas.com/"), 0)).toBeNull();
  });
  it("«1.700 pesos uruguayos $ 1.700» es un solo precio", () => {
    const text = "Limpieza dental\n30 min\n1.700 pesos uruguayos\n$ 1.700\nReservar ahora";
    const quote = "Limpieza dental 30 min 1.700 pesos uruguayos $ 1.700";
    const pages = [{ url: "https://sol.uy/reservas", text }];
    const reading: SiteReading = {
      hash: "",
      readAt: DAY,
      model: "haiku",
      raw: { services: [], prices: [{ service: "limpieza", label: "Limpieza dental", amount: 1700, currency: "UYU", kind: "precio", quote }] },
    };
    expect(acceptReading(reading, DENTISTAS, pages, DAY, DAY).prices).toMatchObject([{ service: "limpieza", amount: 1700, kind: "precio" }]);
  });
});

describe("los precios de dentista cargados a mano", () => {
  const BASE = "https://clinica.uy/precios";
  const PDF = "https://odon.uy/uploads/2026/05/Aranceles-2026.pdf";
  const SOURCES: DentalSources = {
    prices: [
      { id: "limpieza|a|1700", url: BASE, amount: 1700 },
      { id: "conducto|a|6200", url: BASE, amount: 6200 },
    ],
    lists: [{ id: "facultad", label: "lista", url: PDF, page: "https://odon.uy/pacientes/", named: "arancel", validTo: "2026-12-31" }],
  };
  const page = (text: string): string => `<html><body><p>${text}</p><p>${"Atendemos con hora de lunes a viernes. ".repeat(8)}</p></body></html>`;
  /** Un sitio donde cada dirección contesta lo que diga `site` en ese momento; sin entrada, no contesta. */
  const setup = () => {
    const site: Record<string, { status: number; body: string }> = { "https://odon.uy/pacientes/": { status: 200, body: `<a href="${PDF}">Aranceles</a>` } };
    const store = memoryStore();
    const asked: string[] = [];
    const run = async (day: string, sources = SOURCES) => {
      asked.length = 0;
      const fetchPage = async (url: string) => {
        asked.push(url);
        return site[url] ? { ...site[url], finalUrl: url } : null;
      };
      await checkDentalPrices({ store, day, now: new Date(`${day}T12:00:00Z`), sources: async () => sources, fetchPage, wait: 0 });
      return (await store.dentalCheck())!;
    };
    return { site, run, asked };
  };

  it("reconoce el monto como lo escriba la clínica, y no adentro de otro número", () => {
    for (const text of [
      "$1.700",
      "$ 1,700",
      "UYU 1700",
      "1 700 pesos",
      "$1.700,00",
      "$1700.-",
      "$U1700.00 30 min",
      "Limpieza $ 1.700.",
      "$1.700\n2 cuotas",
      "Limpieza $ 1.700 45 minutos",
      "$\n1.700",
      "Antes $ 2.000, ahora $ 1.700",
    ])
      expect(writesAmount(text, 1700), text).toBe(true);
    for (const text of [
      "$ 11.700",
      "$ 1.700.000",
      "$ 1 700 000",
      "$ 17.000",
      "$ 170000",
      "099 1700 23",
      "2600-1700",
      "$ 1.705",
      "Más de 1.700 pacientes",
      "Antes $1.700, ahora $1.950",
    ])
      expect(writesAmount(text, 1700), text).toBe(false);
    expect(writesAmount("Implante US$ 615", 615)).toBe(true);
    for (const text of ["Consulta sin costo", "Primera consulta y presupuesto gratis", "Bonificada la primera consulta"])
      expect(writesAmount(text, 0), text).toBe(true);
    for (const text of ["Consulta $ 1.000", "Estacionamiento gratis. Consulta $ 1.000"]) expect(writesAmount(text, 0), text).toBe(false);
  });

  it("anota el día en que lo vio y cuenta las veces seguidas que falta, una por semana", async () => {
    const { site, run, asked } = setup();
    site[BASE] = { status: 200, body: page("Limpieza $ 1.700. Conducto $ 6.200.") };
    expect((await run("2027-01-01")).prices).toEqual(SOURCES.prices.map(({ id }) => ({ id, askedAt: "2027-01-01", okAt: "2027-01-01", misses: 0 })));
    // La misma página se pide una vez, y no vuelve a pedirse en la semana.
    expect(asked.filter(url => url === BASE)).toHaveLength(1);
    await run("2027-01-07");
    expect(asked).toEqual([]);

    site[BASE] = { status: 200, body: page("Limpieza $ 1.900. Conducto $ 6.200.") };
    expect((await run("2027-01-08")).prices[0]).toMatchObject({ okAt: "2027-01-01", misses: 1 });
    site[BASE] = { status: 404, body: "no está" };
    expect((await run("2027-01-15")).prices).toMatchObject([{ misses: 2 }, { okAt: "2027-01-08", misses: 1 }]);
    site[BASE] = { status: 200, body: page("Limpieza $ 1.700. Conducto $ 6.200.") };
    expect((await run("2027-01-22")).prices[0]).toMatchObject({ okAt: "2027-01-22", misses: 0 });
  });

  it("una página que no contesta, bloquea o se arma en el navegador no prueba nada", async () => {
    const { site, run } = setup();
    site[BASE] = { status: 200, body: page("Limpieza $ 1.700") };
    await run("2027-01-01");
    delete site[BASE];
    expect((await run("2027-01-08")).prices[0]).toEqual({ id: "limpieza|a|1700", askedAt: "2027-01-08", okAt: "2027-01-01", misses: 0 });
    site[BASE] = { status: 403, body: page("Bloqueado") };
    expect((await run("2027-01-15")).prices[0].misses).toBe(0);
    site[BASE] = { status: 200, body: "<div id=root></div>" };
    expect((await run("2027-01-22")).prices[0].misses).toBe(0);
    // Un monto que nunca se pudo leer tampoco falta: vence solo a los 100 días.
    expect((await run("2027-01-29")).prices[1]).toMatchObject({ okAt: null, misses: 0 });
  });

  it("respeta robots.txt", async () => {
    const { site, run, asked } = setup();
    site["https://clinica.uy/robots.txt"] = { status: 200, body: "User-agent: *\nDisallow: /precios" };
    site[BASE] = { status: 200, body: page("Limpieza $ 1.700") };
    expect((await run("2027-01-01")).prices[0].okAt).toBeNull();
    expect(asked).not.toContain(BASE);
  });

  it("encuentra una lista oficial más nueva, y la olvida cuando se carga", async () => {
    const { site, run } = setup();
    expect((await run("2027-01-01")).lists[0]).toMatchObject({ seenAt: "2027-01-01", newer: null });
    const next = "https://odon.uy/uploads/2027/02/Aranceles-2027.pdf";
    // Dos ediciones el mismo mes: la segunda no estaba cuando se cargó la nuestra.
    const again = PDF.replace("2026.pdf", "2026-corregidos.pdf");
    site["https://odon.uy/pacientes/"].body += `<a href="${new URL(again).pathname}">Aranceles</a>`;
    expect((await run("2027-01-20")).lists[0].newer).toBe(again);
    // Un WordPress devuelve sus archivos con las barras escapadas.
    site["https://odon.uy/pacientes/"].body = JSON.stringify([PDF, next, "https://odon.uy/uploads/2027/03/Horarios.pdf"]).replaceAll("/", "\\/");
    expect((await run("2027-02-10")).lists[0].newer).toBe(next);
    expect((await run("2027-02-11", { ...SOURCES, lists: [{ ...SOURCES.lists[0], url: next, validTo: "2027-12-31" }] })).lists[0]).toMatchObject({
      url: next,
      newer: null,
    });
  });

  it("una respuesta rota de la guía no borra la revisión anterior", () => {
    expect(parseSources(SOURCES)).toEqual(SOURCES);
    for (const raw of [null, "<html>", {}, { prices: [], lists: SOURCES.lists }, { prices: SOURCES.prices }]) expect(() => parseSources(raw)).toThrow();
    // Una dirección interna no se pide.
    expect(() => parseSources({ ...SOURCES, prices: [{ id: "x", url: "http://127.0.0.1/", amount: 1 }] })).toThrow();
  });
});

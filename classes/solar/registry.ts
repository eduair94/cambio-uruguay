// Vocabulary for "equipos solares en Uruguay" (/paneles-solares-uruguay/equipos): panels, inverters,
// batteries, kits and installed systems from MercadoLibre and the solar shops with a public catalogue.
//
// The FIFTH consumer of the equipar catalog machinery via an injected registry, after movilidad,
// productos-vida and cortacésped. `room: "solar"` keeps it out of the equipar basket for the same
// reason `room: "jardin"` does (basket.ts only iterates EQUIPAR_CATEGORIES).
//
// Matching order (the first `include` that matches claims the listing):
//   instalado → kit → panel → inversor → batería.
// "Kit solar 3 kW con batería e inversor" names all three parts, so the whole goes before its pieces;
// and a system "llave en mano" goes before a kit, because the installation is most of the difference
// between their prices and pooling them would describe neither.
//
// Out on purpose: 12 V toy kits (lamps, radios, power banks), camping and van kits, panels under
// 100 W (they charge a phone or a camera), water pumps, garden lights and portable power stations.
// The words are vetoed here; the price floors in build.ts catch what the words miss ("Kit solar
// 10000 W" at US$ 180).
import type { EquiparCategory } from "../equipar/types";
import { LITIO, PLOMO } from "./specs";

/** Never equipment for sale: parts, services, rentals, broken things. */
const NOT_EQUIPMENT =
  /\b(repuestos?|reparacion|reparaciones|service|servicio|mantenimiento|alquiler|alquilo|permuto|permuta|no funciona|no anda|a reparar|para desarme|curso|manual de|juguete|sticker|calco)\b/;

/** What hangs around the equipment, named anywhere in the title. */
const ACCESSORY =
  /\b(soportes?|estructuras?|rieles|riel|perfil|perfiles|grampas?|grapas?|anclajes?|clips?|conector|conectores|mc4|fusibles?|portafusibles?|disyuntor|disyuntora|disyuntores|llaves?|interruptor|termomagnetico|protector|protectores|protecciones|cable|cables|chicotes?|terminales|tapa|antena|wifi box|dongle|shinelan|medidor|monitor|balancer|ecualizador|controlador|controladores|regulador|reguladores|herramientas?|cepillo|limpia|elevador|carro|caja|gabinete|rack vacio|funda|adaptador)\b/;

/** Another product that says "solar", "batería" or "inverter" without being equipment for a house. */
const OTHER_PRODUCT =
  /\b(bombas?|bombeo|sumergible|piscinas?|aireador|electrificador|electrificadores|boyero|caravanas cowpro|luz|luces|lamparas?|foco|focos|farol|farola|farolas|reflector|reflectores|luminarias?|iluminacion|linternas?|radio|parlante|camaras?|ezviz|power ?bank|powerbank|celular|celulares|notebook|usb|tipo c|ventilador|heladera|frigobar|frezeer|freezer|lavarropas|aire acondicionado|split|btu|calefon|termotanque|colector|agua caliente|ducha|soldadora|soldador|soldar|compresor|taladro|generador|generadores|generacion portatil|estacion de energia|estacion solar|banco de energia|eolic[oa]|turbina|reloj|calculadora|mochila|carport)\b/;

/** Camping and vehicle kits: 12 V for a van's fridge and lights, not for a house. */
const CAMPING = /\b(camping|kombi|combi|motorhome|motor home|casa rodante|nautic[oa]|barco|lancha|auto|autos|camion|moto|motos)\b/;
/** …unless the title also says it is for a cabin or a house. */
const HOUSE_KIT = /\b(cabana|cabanas|casa(?! rodante)|hogar|container|vivienda|on ?grid)\b/;
const CAMPING_ONLY = new RegExp(`^(?!.*${HOUSE_KIT.source}).*${CAMPING.source}`);

/** 110-120 V output: another country's socket. Uruguay is 220-230 V. */
const FOREIGN_VOLTAGE = /\b1(?:10|15|20|27) ?(?:v|volt|volts|~|-)/;

/** Grouped as a whole: `any(a, b).source` is reused inside larger patterns, where a bare `a|b` would split them. */
const any = (...parts: RegExp[]): RegExp => new RegExp(`(?:${parts.map((part) => part.source).join("|")})`);

/** The title OPENS with the kit or the system: "Inversor solar para kit fotovoltaico" is an inverter. */
const KIT_INCLUDE =
  /^(?:\S+ )?kits? (?=.*\b(?:solar|solares|fotovoltaic[oa]s?|autoinstalable|on ?grid|off ?grid)\b|autoinstalable)|^(?:\S+ )?sistemas? (?:solar|solares|fotovoltaic[oa]s?|all ?-?in ?-?one)\b/;
const INSTALLED = /\b(instalad[oa]s?|llave en mano|instalacion incluida|con instalacion|incluye instalacion|e instalacion)\b/;
const INSTALLED_INCLUDE = new RegExp(
  `^(?=.*${INSTALLED.source})(?=.*\\b(?:solar|solares|fotovoltaic[oa]s?|on ?grid|off ?grid)\\b).*\\b(?:kits?|sistemas?|paneles)\\b`
);

const PANEL_INCLUDE =
  /^(?:\S+ ){0,3}panel (?=.*\b(?:solar|fotovoltaic[oa]|mono ?cristalino|policristalino|monoc|perc|topcon|bifacial)\b)/;
/** Several panels for one price, or a panel you fold and carry: neither is "what a panel costs". */
const NOT_ONE_PANEL =
  /\b(kits?|pack|lote|pallet|combo|\d+ ?(?:x|unidades|paneles)|x ?\d+ (?:unidades|paneles)|portatil|plegable|flexible|cargador|bateria|baterias|litio|lifepo4|inversor|integrado|consulte|led)\b/;

const INVERTER_INCLUDE =
  /^(?:\S+ ){0,3}(?:micro ?-?inversor(?:es)?|inversor|inverter)\b|\bgrowatt (?:off|on) ?-?grid\b/;
/** Modified-wave and plug-in converters for a car socket. */
const CAR_INVERTER = /\b(onda modificada|modificada|encendedor|para auto|coches?|vehiculos?|12 ?v a 12 ?v|convertidor|convierte|conversor|transformador|elevador de tension)\b/;
/**
 * MercadoLibre cuts its imported titles at 60 characters ("Inversor De Onda Sinusoidal Pura De 1100 W
 * Cc 12 V Ca 1..."), and what goes missing is the output voltage: 110 V in the ones read whole.
 */
const CUT_TITLE = /\.\.\.$|\b(?:ca|ac|cc) ?-?1$|\bac ?90\b/;
/** A panel that opens a gate or teaches a class is not a kit for a house. */
const NOT_HOUSE_KIT = /\b(laboratorio|software|abridor|abridores|porton|portones|ghost controls)\b/;

const BATTERY_INCLUDE = /^(?:\S+ ){0,3}(?:baterias?|acumulador)\b/;
/** Lead or lithium for storage: "Batería 12V 100Ah" alone is what a truck starts with. */
const STORAGE = any(LITIO, PLOMO, /\bsolar(?:es)?\b/);
const NOT_STORAGE =
  /\b(cargador|bicicleta|bici|bicis|e ?-?bike|scooter|monopatin|electrica|golf|arranque|automotriz|ups|alarma|panel|paneles|kits?|inversor|traccion)\b/;

const COMMON = any(NOT_EQUIPMENT, ACCESSORY, OTHER_PRODUCT);

const base = {
  room: "solar",
  tier: "C",
  regime: "commodity",
  usedOk: true,
  skipSharedVeto: true,
  // No Facebook source in this directory: its searches run on real accounts and the solar offer there is thin.
  fbQueries: [],
} as const;

export const SOLAR_CATEGORIES: EquiparCategory[] = [
  {
    ...base,
    key: "solar-instalado",
    label: "Sistema con instalación",
    reason: "Equipos y mano de obra en un solo precio.",
    variants: [{ key: "instalado", label: "Sistema con instalación", fallback: true, rank: 1 }],
    include: INSTALLED_INCLUDE,
    titleExclude: any(NOT_EQUIPMENT, OTHER_PRODUCT, CAMPING_ONLY),
    urlHint: /(solar|fotovoltaic|grid)/i,
    storeQueries: ["sistema fotovoltaico"],
    mlQueries: ["sistema fotovoltaico instalado"],
  },
  {
    ...base,
    key: "solar-kit",
    label: "Kit solar",
    reason: "Paneles, inversor y a veces batería. La instalación va aparte.",
    variants: [
      { key: "ongrid", label: "Kit conectado a la red", match: /\b(?:on ?-?grid|conectad[oa] a (?:la )?red|interconexion)\b/, rank: 1 },
      { key: "bateria", label: "Kit con batería o aislado", fallback: true, rank: 2 },
    ],
    include: KIT_INCLUDE,
    titleExclude: any(COMMON, CAMPING_ONLY, NOT_HOUSE_KIT, FOREIGN_VOLTAGE, INSTALLED, /\b(plegable|portatil)\b/),
    urlHint: /(kit|sistema)/i,
    storeQueries: ["kit solar", "kit autoinstalable"],
    mlQueries: ["kit solar fotovoltaico", "kit solar on grid", "kit solar off grid", "kit paneles solares casa"],
    mlCategories: ["MLU436890"],
  },
  {
    ...base,
    key: "solar-panel",
    label: "Panel solar",
    reason: "Se compra por watt: los de más de 500 W son los de techo.",
    variants: [
      { key: "mas-500", label: "Panel de más de 500 W", match: /\b(?:50[1-9]|5[1-9]\d|[67]\d\d) ?w/, rank: 3 },
      { key: "301-500", label: "Panel de 301 a 500 W", match: /\b(?:30[1-9]|3[1-9]\d|4\d\d|500) ?w/, rank: 2 },
      { key: "hasta-300", label: "Panel de 100 a 300 W", fallback: true, rank: 1 },
    ],
    include: PANEL_INCLUDE,
    titleExclude: any(COMMON, NOT_ONE_PANEL),
    urlHint: /panel/i,
    storeQueries: ["panel solar", "panel monocristalino"],
    mlQueries: ["panel solar", "panel solar 550w", "panel solar 450w", "panel solar monocristalino 200w", "panel solar bifacial"],
    mlCategories: ["MLU212461"],
  },
  {
    ...base,
    key: "solar-inversor",
    label: "Inversor",
    reason: "Pasa la corriente de los paneles o de la batería a la de la casa.",
    variants: [
      { key: "bateria", label: "Inversor híbrido o para batería", match: /\bhibrid[oa]|\bhybrid|\boff\b|\baislad|\bcargador|\bups\b|\bspf ?\d|\brevo\b|\bpv18\b|^(?!.*\b(?:on ?-?grid|grid ?tie)\b).*\bmppt\b/, rank: 2 },
      { key: "ongrid", label: "Inversor conectado a la red", match: /\bon ?-?grid|\bgrid ?tie|\binterconexion|\bconectad[oa] a|\bmicro ?-?inversor|\b(?:min|mic|mid|mac|max) ?\d+(?:[.,]\d+)?k? ?k?tl|\bfronius\b/, rank: 1 },
      // Only turns a 12 or 24 V battery into 220 V: no input for panels, no charger, no grid.
      { key: "de-bateria", label: "Inversor simple, de 12 o 24 V a 220 V", match: /\b(?:12|24)(?: ?\/ ?24)? ?(?:v|volt|volts|vcc|vdc)\b/, rank: 3 },
      { key: "sin-dato", label: "Inversor sin tipo declarado", fallback: true, rank: 4 },
    ],
    include: INVERTER_INCLUDE,
    titleExclude: any(COMMON, CAR_INVERTER, CUT_TITLE, CAMPING, FOREIGN_VOLTAGE, /^(?:\S+ )?kits?\b|\b(?:panel e inversor|con \d+ paneles|paralelo)\b/),
    urlHint: /(inversor|inverter)/i,
    storeQueries: ["inversor"],
    mlQueries: ["inversor solar", "inversor on grid", "inversor hibrido solar", "inversor off grid", "inversor growatt", "microinversor solar"],
    mlCategories: ["MLU435616"],
  },
  {
    ...base,
    key: "solar-bateria",
    label: "Batería",
    reason: "Guarda energía para la noche o para un corte.",
    usedNote: "Pedí la cantidad de ciclos y la capacidad medida: una batería usada pierde parte de la original.",
    variants: [
      { key: "litio-48", label: "Batería de litio de 48 V", match: new RegExp(`^(?=.*${LITIO.source})(?=.*\\b(?:48|51[.,]2) ?v)`), rank: 3 },
      { key: "litio-12", label: "Batería de litio de 12 o 24 V", match: LITIO, rank: 2 },
      { key: "plomo", label: "Batería de gel o AGM", fallback: true, rank: 1 },
    ],
    include: new RegExp(`^(?=.*${STORAGE.source})(?=${BATTERY_INCLUDE.source})`),
    titleExclude: any(COMMON, NOT_STORAGE, CAMPING),
    fromCategoryInclude: BATTERY_INCLUDE,
    urlHint: /bater/i,
    storeQueries: ["bateria"],
    mlQueries: ["bateria litio solar", "bateria lifepo4", "bateria litio 48v", "bateria solar gel", "bateria ciclo profundo solar"],
    mlCategories: ["MLU455357"],
  },
];

export const SOLAR_BY_KEY = new Map(SOLAR_CATEGORIES.map((category) => [category.key, category]));

/** Shops harvested for this registry; every one measured 2026-12-21 (classes/retail/stores.ts). */
export const SOLAR_STORE_KEYS = ["nexolar", "renergy", "tgc", "tiempoaltiempo", "tiendasolar", "terko", "abitecnologia"] as const;

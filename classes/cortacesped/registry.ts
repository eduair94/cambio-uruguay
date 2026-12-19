// Vocabulary for "tractores y cortadoras de césped en Uruguay" (/cortadoras-de-cesped-uruguay).
//
// The FOURTH consumer of the equipar catalog machinery via an injected registry, after movilidad and
// productos-vida: `buildEquiparCatalog`/`buildEquiparListings`/`specsFor` turn these categories into
// bands, one row per accepted advert and the searches the shared harvester runs. `room: "jardin"`
// keeps it out of the equipar basket for the same reason `room: "movilidad"` does (basket.ts only
// iterates EQUIPAR_CATEGORIES).
//
// Three categories, in matching order (the first `include` that matches claims the listing):
//   robot  → tractor → cortadora.
// A robot is never a tractor and a tractor ride-on is never a push mower, so the narrower words go
// first. Within each, the variant is the motor (or the deck type), read with the SAME regexes as the
// card's motor line (specs.ts), so the band a listing was priced in and the motor it prints agree.
//
// Desmalezadoras/bordeadoras are deliberately OUT: they cut edges and tall weeds, not lawns, and ML
// lists ~5.000 of them — the directory would become a trimmer directory with mowers in it.
import { UY_INTERIOR_ANCHORS } from "../facebook/anchors";
import type { EquiparCategory } from "../equipar/types";
import { BATERIA, ELECTRICA, MANUAL, NAFTA_BY_HP, NAFTA_IMPLIED, NAFTA_STRONG, ZERO_TURN } from "./specs";

/**
 * Our own version of the shared NOT_A_PRODUCT veto (the categories below set `skipSharedVeto`,
 * because that list rejects "cable", "rueda", "manual" and "filtro", which real mower titles say:
 * "eléctrica con cable de 10 m", "4 ruedas", "cortadora manual helicoidal"). What stays is what is
 * never a machine for sale: spare parts, rentals, swaps, repairs, dead machines, toys and scale models.
 */
const NOT_A_MACHINE =
  /\b(repuesto|repuestos|alquiler|alquilo|se alquila|permuto|permuta|reparacion|reparaciones|service|servicio de|arreglo|arreglos|afilado|afilo|no funciona|no anda|a reparar|para repuesto|para repuestos|para desarme|chatarra|juguete|juguetes|miniatura|a escala|escala 1|coleccion|funda|fundas|cobertor|manual de|sticker|calcomania|calcomanias|vinilo)\b/;

/**
 * A part or accessory that OPENS the title — the `IS_A_PART` rule of autos and movilidad: the piece
 * counts only at the start, so "Cortadora de pasto con bolsa recolectora y 4 ruedas" stays a mower
 * while "Bolsa recolectora para cortadora" and "Cuchilla 20 pulgadas para cortacésped" go.
 */
const PIEZA_ABRE_EL_TITULO =
  /^(cuchilla|cuchillas|hoja|hojas|tanza|tanzas|carretel|carreteles|bolsa|bolsas|recolector|recolectora|colector|canasto|cesto|bujia|bujias|carburador|carburadores|filtro|filtros|correa|correas|polea|poleas|arrancador|arranque|piola|cable|cables|rueda|ruedas|cubierta|cubiertas|neumatico|neumaticos|camara|camaras|llanta|llantas|eje|ejes|manija|manillar|mango|motor|motores|bateria|baterias|cargador|cargadores|aceite|lubricante|kit|juego|set|tapa|tapas|asiento|asientos|volante|deck|plato|bandeja|carcasa|chasis|tensor|resorte|perno|tornillo|tornillos|adaptador|soporte|cobertor|lona|rampa|rampas|acoplado|zorra|remolque|carro|trailer|guia|cadena)\b/;

/**
 * A part named ANYWHERE in the title. MercadoLibre's parts sellers put the machine first and the part
 * after it ("Tractor Corta Césped Polea Torreta", "Corta Cesped Honda Tapón De Combustible"): in the
 * first dry-run (4/12/2026) these were most of the used rows, and they dragged the used median of a
 * petrol mower to US$ 35. Only nouns no whole machine's title uses go here; "rueda", "batería",
 * "cargador", "motor" and "cuchilla" do appear in machine titles ("4 ruedas", "con batería y
 * cargador", "motor Briggs", "cuchilla de 46 cm") and stay in the opening-word rule above.
 */
const PIEZA_EN_EL_TITULO =
  /\b(junta|juntas|buje|bujes|solenoide|llaves? de encendido|diafragma|bomba (?:de )?(?:nafta|aceite|combustible)|botador|vendix|bendix|resorte|resortes|engranaje|engranajes|siguenal|ciguenal|turbina|admision|tapon|tapones|polea|poleas|torreta|cinturon|puntero|bieleta|valvula|valvulas|ventilador|bobina|porta ?filtro|filtro de aire|enfriador|soporte|soportes|contrapesa|tanque de (?:nafta|combustible)|barra (?:de )?direccion|sistema de direccion|(?:burro|copa|grupo|cuerda|soga|piola) de arranque|ventilete|varilla|cano de escape|silenciador|masa de rueda|carburador|biela|arbol de levas|canasto|volante magnetico|regulador de altura|manijas|pernos|reten|retenes|kevlar|reemplazo|pastera|tapa (?:de )?(?:cilindro|carter)|carter|piston|empaquetadura|cebador|chicler|magneto|platino|cable (?:de )?acelerador|correa|correas|belt|blade|blades|variaciones|variador|bolante)\b|bobina\b/;

/**
 * A toy or scale model titled by its size ("Tractor En Caja 22 X 13 Cm", "Tractor Desarmable Con
 * Herramientas 18x11cm") or a bubble toy "estilo cortacésped". A real mower gives its cut in one
 * number ("corte 46 cm"), never a box of two.
 */
const MEDIDA_DE_JUGUETE = /\b\d+ ?x ?\d+(?: ?x ?\d+)? ?cm\b|\b(desarmable|burbujas|burbujero)\b/;

/**
 * Anywhere in the title: "para cortadora", "para tractor", "compatible con" — an accessory, never the
 * machine ("Correa de transmisión para tractor Husqvarna"). A machine is "para jardín" or "para
 * césped", never "para cortadora".
 */
const PARA_LA_MAQUINA =
  /\b(para|compatible con|apto para|sirve para|repuesto de) (?:(?:tu|la|el|su|una|un) )?(cortadora|cortadoras|cortacesped|cortacespedes|corta cesped|cortapasto|corta pasto|tractor|tractores|tractorcito|minitractor|robot|motor|maquina de cortar)\b/;

/**
 * Another garden machine that OPENS the title. Only at the start: "Cortadora de césped + bordeadora
 * de regalo" is a mower sold with a gift, while "Bordeadora eléctrica 2 en 1 cortadora de césped" is
 * a trimmer whatever else it claims.
 */
const OTRA_MAQUINA_ABRE_EL_TITULO =
  /^(?:\S+ )?(desmalezadora|desmalezadoras|bordeadora|bordeadoras|orilladora|motoguadana|guadana|cortabordes|cortaborde|cortacerco|cortacercos|cortasetos|tijera|tijeras|motosierra|motosierras|aireador|escarificador|soplador|sopladora|aspiradora|hidrolavadora|motocultivador|motocultivadora|motoazada)\b/;

/** Things called "cortadora" or "césped" that are not lawn machines at all, anywhere in the title. */
const NOT_A_MOWER = new RegExp(
  `${/\b(cortadora de fiambre|fiambre|cortadora de pelo|cortadora de ceramica|ceramicos|marmol|azulejo|hormigon|asfalto|cortadora de vidrio|cesped artificial|cesped sintetico|semilla|semillas|tepes|panes de cesped|fertilizante)\b/.source}|${OTRA_MAQUINA_ABRE_EL_TITULO.source}`
);

/** Kids' pedal tractors and ride-on toys, which Marketplace and ML list under "tractor". */
const TRACTOR_DE_JUGUETE =
  /\b(a pedal|a pedales|infantil|para ninos|para nino|para nena|para chicos|montable|bebe|juguete|electrico para ninos|12 ?v para ninos|ride on toy|escala)\b/;

const EXCLUDE_ALL = new RegExp(
  `${NOT_A_MACHINE.source}|${PIEZA_ABRE_EL_TITULO.source}|${PIEZA_EN_EL_TITULO.source}|${MEDIDA_DE_JUGUETE.source}|${PARA_LA_MAQUINA.source}|${NOT_A_MOWER.source}`
);

/** Robot mowers: "robot cortacésped", "robot cortador de césped", Husqvarna Automower, Worx Landroid. */
const ROBOT_INCLUDE =
  /\b(robot(?:s)? (?:cortacesped|cortacespedes|corta ?cesped|cortapasto|corta ?pasto|cortador(?:a)?(?: de)? (?:cesped|pasto)|de cesped|de pasto|para cesped|jardinero)|automower|landroid|navimow|robotic (?:lawn )?mower|cortacesped robot|cortadora robot)\b|^(?=.*\brobot\b)(?=.*\b(?:cesped|pasto|cortacesped|jardin)\b)/;

/**
 * Riding mowers. "Tractor" alone is a farm tractor, so it needs a lawn word next to it, or a
 * horsepower a farm tractor never has (≤ 30 hp — Sodimac titles its Forest & Garden riders "Tractor
 * 18 hp T18/100"); plus the deck types that only exist on lawn machines (zero turn, rider).
 */
const TRACTOR_INCLUDE =
  /\b(tractor(?:es|cito)?|mini ?tractor(?:es)?) (?:\w+ ){0,3}?(?:cortacesped|cortacespedes|corta ?cesped|cortapasto|corta ?pasto|de cesped|de jardin|de pasto|parquero|parquera|jardinero|cortador(?:a)?(?: de)? (?:cesped|pasto))\b|\b(?:cortacesped|cortadora(?: de cesped| de pasto)?) (?:\w+ ){0,2}?tipo tractor\b|\btractor(?:cito)? (?:\w+ ){0,3}?(?:[5-9]|[12]\d|30)(?:[.,]\d+)? ?(?:hp|cv)\b|\b(zero ?turn|giro (?:cero|zero)|rider|minirider|ride ?on mower|riding mower|lawn tractor|garden tractor)\b/;

/**
 * From MercadoLibre's "Tractores Cortacésped" category (MLU454716). The category is NOT enough on its
 * own: sellers file push mowers there too ("Cortacesped Laser Greenworks 24v 22 Pulgadas"), so the
 * title still has to say tractor, a ride-on deck type, a tractor's horsepower or a tractor's deck.
 */
const TRACTOR_FROM_CATEGORY =
  /\b(tractor|tractores|tractorcito|minitractor|zero ?turn|giro (?:cero|zero)|rider|minirider|(?:1\d|2\d|30) ?(?:hp|cv)|(?:3[89]|4\d|5\d) ?(?:pulgadas|pulg|"|''))\b/;

/**
 * Push mowers. "Cortadora" alone is a ham slicer or a tile cutter, so it needs "de césped/pasto"
 * within three words ("Cortadora Eléctrica De Césped 1600w"), or one of the compound words.
 */
const CORTADORA_INCLUDE =
  /\b(cortadora(?:s)?(?: \w+){0,3} (?:de )?(?:cesped|pasto|grama)|cortacesped(?:es)?|corta ?cesped|cortapasto|corta ?pasto|maquina(?:s)? (?:de |para )?cortar (?:el )?(?:pasto|cesped)|podadora de (?:pasto|cesped)|segadora(?: de cesped)?|lawn ?mower|cortadora helicoidal)\b/;

/** From MercadoLibre's "Cortadoras de Césped" categories: any title that is not excluded. */
const CORTADORA_FROM_CATEGORY = /\b(cortadora|cortacesped|corta ?cesped|cortapasto|corta ?pasto|maquina|segadora|mower|helicoidal)\b/;

export const CORTACESPED_CATEGORIES: EquiparCategory[] = [
  {
    key: "robot-cortacesped",
    label: "Robot cortacésped",
    room: "jardin",
    tier: "C",
    regime: "commodity",
    reason: "Corta solo, a batería, dentro de un cable perimetral o con GPS.",
    usedOk: true,
    usedNote: "La batería y la estación de carga deciden el precio: pedí cuántos años de uso tiene.",
    variants: [{ key: "robot", label: "Robot a batería", fallback: true, rank: 1 }],
    include: ROBOT_INCLUDE,
    titleExclude: EXCLUDE_ALL,
    skipSharedVeto: true,
    urlHint: /(robot|automower|landroid)/i,
    storeQueries: ["robot cortacesped"],
    mlQueries: ["robot cortacesped", "robot cortador de cesped", "husqvarna automower"],
    fbQueries: ["robot cortacesped"],
  },
  {
    key: "tractor-cortacesped",
    label: "Tractor cortacésped",
    room: "jardin",
    tier: "B",
    regime: "commodity",
    reason: "Para terrenos grandes: se maneja sentado y corta 70 cm a más de un metro por pasada.",
    usedOk: true,
    usedNote:
      "Pedí las horas de uso, si arranca en frío y el estado de la correa y las cuchillas: son lo que se gasta.",
    variants: [
      { key: "zero-turn", label: "Giro cero (zero turn)", match: ZERO_TURN, rank: 3 },
      { key: "bateria", label: "A batería", match: BATERIA, rank: 2 },
      { key: "tractor", label: "Tractor a nafta", fallback: true, rank: 1 },
    ],
    include: TRACTOR_INCLUDE,
    fromCategoryInclude: TRACTOR_FROM_CATEGORY,
    titleExclude: new RegExp(`${EXCLUDE_ALL.source}|${TRACTOR_DE_JUGUETE.source}|${ROBOT_INCLUDE.source}`),
    skipSharedVeto: true,
    urlHint: /(tractor|zero-turn|rider)/i,
    storeQueries: ["tractor cortacesped", "tractor de jardin"],
    mlQueries: [
      "tractor cortacesped",
      "tractor cortacesped usado",
      "tractor cortacesped husqvarna",
      "tractor corta pasto",
      "zero turn cortacesped",
      "tractor cortacesped john deere",
      "minitractor cortacesped",
      "tractor de jardin",
    ],
    mlCategories: ["MLU454716"],
    fbQueries: ["tractor cortacesped", "tractor corta pasto"],
    // Pesos, the unit Marketplace filters in: a used rider is ~$ 60.000–200.000.
    fbPriceBands: [
      [1, 120_000],
      [120_000, 2_000_000],
    ],
    // Every other list is anchored on Montevideo; a rider is a country thing (2026-12-19).
    fbAnchors: UY_INTERIOR_ANCHORS,
  },
  {
    key: "cortadora-cesped",
    label: "Cortadora de césped",
    room: "jardin",
    tier: "A",
    regime: "commodity",
    reason: "La de empuje: alcanza para el fondo de una casa o un jardín de hasta unos 1.000 m².",
    usedOk: true,
    usedNote: "En una a nafta pedí verla arrancar; en una a batería, cuántos años tiene la batería.",
    variants: [
      { key: "nafta", label: "A nafta", match: new RegExp(`${NAFTA_STRONG.source}|${NAFTA_BY_HP.source}|${NAFTA_IMPLIED.source}`), rank: 3 },
      { key: "bateria", label: "A batería", match: BATERIA, rank: 4 },
      { key: "electrica", label: "Eléctrica con cable", match: ELECTRICA, rank: 2 },
      { key: "manual", label: "Manual (helicoidal)", match: MANUAL, rank: 1 },
      { key: "sin-dato", label: "Motor sin declarar", fallback: true, rank: 5 },
    ],
    include: CORTADORA_INCLUDE,
    fromCategoryInclude: CORTADORA_FROM_CATEGORY,
    // A Marketplace card is filed under the search that found it, and "cortacésped" is in every
    // rider title: without this a "Tractor Cortacésped" from the mower search was a mower.
    titleExclude: new RegExp(`${EXCLUDE_ALL.source}|${TRACTOR_INCLUDE.source}|${ROBOT_INCLUDE.source}`),
    skipSharedVeto: true,
    urlHint: /(cortadora|cortacesped|corta-cesped|cortapasto|cesped|pasto)/i,
    storeQueries: ["cortadora de cesped", "cortadora de pasto", "cortacesped"],
    mlQueries: [
      "cortadora de cesped",
      "cortadora de cesped a nafta",
      "cortadora de cesped electrica",
      "cortadora de pasto usada",
      "cortadora de cesped a bateria",
      "cortadora de cesped autopropulsada",
      "cortadora de cesped husqvarna",
      "cortadora de cesped gamma",
      "cortadora de cesped honda",
      "cortadora de cesped stihl",
      "cortadora de cesped bauker",
      "cortadora de cesped black decker",
      "maquina de cortar pasto",
      "cortadora de cesped manual",
    ],
    mlCategories: ["MLU211826", "MLU211824", "MLU211825"],
    fbQueries: ["cortadora de pasto", "cortadora de cesped", "maquina de cortar pasto"],
    fbPriceBands: [
      [1, 9_000],
      [9_000, 300_000],
    ],
    fbAnchors: UY_INTERIOR_ANCHORS,
  },
];

export const CORTACESPED_BY_KEY = new Map(CORTACESPED_CATEGORIES.map((category) => [category.key, category]));

/** Storefronts harvested for this registry; every one measured 2026-12-04 (classes/retail/stores.ts). */
export const CORTACESPED_STORE_KEYS = ["sodimac", "elsue", "kroser", "equus", "grupodos"] as const;

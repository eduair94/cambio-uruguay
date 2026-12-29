// Vocabulary for consolas, tablets, monitores, smartwatches, lectores de libros electrónicos and
// proyectores: six directories (/consolas-uruguay, /tablets-uruguay…) behind one job, and a seventh that
// is not technology and has the same shape: cuatriciclos.
//
// Another consumer of the equipar machinery through an injected registry, like movilidad: the row is the
// shared one and the collection its own (`tecnologialistings`), so a console never shows up in the
// directory or the baskets of /equipar-casa-uruguay.
//
// Accessories are the problem here: a joystick, a strap or a cover names the machine it is for, and
// there are more of them than machines. Two rules, measured on ~1.300 Mercado Libre titles (28/12/2026):
// the accessory OPENS the title («Funda para Kindle»), and a console has to open it («Consola PS5…»,
// never «God of War Ps5»). What still passes falls under a price floor per platform (build.ts).
import { UY_INTERIOR_ANCHORS } from "../facebook/anchors";
import type { EquiparCategory } from "../equipar/types";

/** Never a working machine for sale, whatever it is. */
const NOT_FOR_SALE =
  /\b(repuesto|repuestos|alquiler|alquilo|se alquila|permuto|permuta|compro|busco|no pago mas|pago hasta|reparacion|reparaciones|servicio tecnico|service|no funciona|no anda|no prende|no enciende|(?<!sin )fallas?|a reparar|para reparar|p reparar|reparar|para piezas|por partes|para desarme|chatarra|danad[oa]|rot[oa]|pantalla rota|bloquead[oa]|con icloud|juguete|juguetes|miniatura|llavero|sticker|stickers|calcomania|vinilo|skin|skins|lote)\b/;

/** What opens the title of an accessory or a part of any of these devices. */
const ACCESORIO_ABRE =
  "funda|fundas|forro|estuche|estuches|case|carcasa|cover|bolso|mochila|valija|maletin|protector|protectores|film|films|vidrio|lamina|templado|mica|cargador|cargadores|cable|cables|adaptador|adaptadores|conector|ficha|fuente|transformador|bateria|baterias|pila|base|bases|soporte|soportes|stand|brazo|pie|dock|docking|hub|ventilador|cooler|teclado|mouse|lapiz|lapices|pencil|stylus|puntero|auricular|auriculares|diadema|headset|headphones|parlante|parlantes|microfono|camara|webcam|modulo|display|flex|placa|lector de|disco|disipador|kit|set|pack|tapa|tapas|boton|botones|tornillo|tornillos|control|controles|mando|mandos|joystick|joysticks|gamepad|volante|pedalera|grip|grips|palanca|analogico|analogo|thumbstick|juego|juegos|tarjeta|gift|suscripcion|membresia|codigo|malla|mallas|correa|correas|pulsera|bisel|hebilla|lampara|pantalla|telon|control remoto|accesorio|accesorios";
const opens = (words: string): RegExp => new RegExp(`^(?:(?:nuev[oa]s?|usad[oa]s?|original|originales|par|combo|mini|2|x2) )*(?:${words})\\b`);

const union = (...parts: RegExp[]): RegExp => new RegExp(parts.map((part) => part.source).join("|"));

/**
 * Every used advert of a kind, read to its last page: the searches are ranked by relevance and that is
 * mostly shops. Of 1.005 used consoles they brought 260 (29/12/2026); the seven reads are ~45 pages.
 */
const usedScan = (q: string, maxPages: number, category?: string): NonNullable<EquiparCategory["mlScans"]> => [
  { params: { q, condition: "used", ...(category ? { category } : {}) }, maxPages },
];

// ------------------------------------------------------------------------------------------ consolas

/** Words that may go before the console: a brand, a state, a way of selling. */
const LEAD =
  "(?:(?:-|vendo|se vende|venta|oferta|oportunidad|liquido|remato|combo|pack|kit|paquete|reproductor|remoto|consola|consolas|videoconsola|sony|microsoft|valve|asus|lenovo|nintendo|nuev[oa]|nuev[oa]s|usad[oa]|impecable|excelente|hermos[oa]|reacondicionad[oa]|original|portatil|hibrida|gamer|de|la|una|un|mi|bundle|edicion|super|video ?juegos?) )*";
const PLATFORM_WORDS = {
  ps5: /\b(?:ps ?5|play ?st?ations? ?(?:5|v)|play ?5)\b/,
  ps4: /\b(?:ps ?4|play ?st?ations? (?:sony )?4|play ?st?ations?4|play ?4)\b/,
  ps3: /\b(?:ps ?3|play ?st?ations? ?3|play ?3)\b/,
  ps2: /\b(?:ps ?2|play ?st?ations? ?2|play ?2)\b/,
  ps1: /\b(?:ps ?1|ps ?one|psone|psx|play ?st?ations? ?(?:1|one)|play ?1)\b/,
  psvita: /\b(?:ps ?vita|play ?st?ations? vita|vita)\b/,
  psp: /\bpsp(?: ?\d{4}| go)?\b/,
  psportal: /\b(?:ps ?5? ?portal|play ?st?ations? ?5? ?portal)\b/,
  "xbox-series": /\b(?:xbox )?ser(?:ies|ie|iex|ies) ?[xs]\b/,
  "xbox-one": /\bxbox ?one\b/,
  "xbox-360": /\bxbox ?360\b/,
  "xbox-clasica": /\bxbox (?:clasica|original|classic)\b/,
  "switch-2": /\bswitch ?2\b/,
  switch: /\b(?:nintendo ?switch|switch(?: oled| lite| v2)?)\b/,
  "wii-u": /\bwii ?u\b/,
  wii: /\b(?:nintendo )?wii\b/,
  "nintendo-ds": /\b(?:nintendo )?(?:new )?(?:[23] ?ds|ds ?lite|dsi|nds)(?: ?(?:xl|ll))?\b|\bnintendo ds\b/,
  "steam-deck": /\bsteam ?deck\b/,
  "pc-portatil": /\b(?:rog (?:xbox )?ally|legion go|msi claw)\b/,
  retro: /\b(?:game ?boy|gameboy|gba|nintendo 64|n64|game ?cube|super nintendo|snes|family ?game|nes|sega|mega ?drive|genesis|dreamcast|atari|anbernic|miyoo|retroid|powkiddy|trimui|r36s|r35s|retro ?box)\b/,
} as const;
export type ConsolePlatform = keyof typeof PLATFORM_WORDS;
/** «Vendo Ps4 o cambio por ps5» sells the first and wants the second: what is wanted names nothing. */
export const CONSOLE_NAMES = Object.fromEntries(
  Object.entries(PLATFORM_WORDS).map(([key, words]) => [
    key,
    new RegExp(`(?<!\\b(?:cambio|canje|canjeo) por (?:una? )?)(?:${words.source})`),
  ])
) as Record<ConsolePlatform, RegExp>;

/** «Consola» or a platform, with nothing but {@link LEAD} before it. */
const CONSOLA_INCLUDE = new RegExp(
  `^${LEAD}(?:${Object.values(CONSOLE_NAMES)
    .map((name) => name.source)
    .join("|")}|play ?st?ations?|xbox|consolas?|videoconsola)`
);

/** Thumb-stick toys and clones, furniture and sound desks, which also say «consola». */
const NOT_A_CONSOLE =
  /\b(tetris|game ?stick|gamestick|stick (?:4k|lite|game)|brick game|multijuegos?|400 en 1|\d{3,} ?(?:juegos )?en ?1|consola (?:de )?(?:sonido|audio|mezcla|dj|iluminacion|luces|madera|recibidor|hierro|entrada|living|pasillo|central|aire|techo)|mesa consola|consola mesa|mixer|mezcladora|behringer|recibidor|mueble|auto|peugeot|volkswagen|chevrolet|fiat|renault|pinball|arcade|cinta|cartucho|solo (?:la )?caja|caja vacia|control(?:ler)? (?:remoto|inalambrico|wireless)|wireless controller|vr ?2|casco|para stream(?:ing)?|streamcraft|canales|mackie|reballing|play ?st?ations? dual\w*|estacion (?:de )?(?:re)?carga)\b/;

const platformVariant = (key: string, label: string, rank: number, names: readonly ConsolePlatform[]) => ({
  key,
  label,
  rank,
  match: union(...names.map((name) => CONSOLE_NAMES[name])),
});

const CONSOLAS: EquiparCategory = {
  key: "consola",
  label: "Consolas de videojuegos",
  room: "tecnologia",
  tier: "C",
  regime: "commodity",
  reason: "PlayStation, Xbox, Nintendo y portátiles, nuevas y usadas.",
  usedOk: true,
  usedNote: "Pedí verla encendida con un juego, y que esté sin cuenta ajena ni bloqueo en línea.",
  // The first that matches wins, so the newest console of a title that names two goes first.
  variants: [
    // «PS5 Portal» streams from a PS5 and costs a third: read before it.
    platformVariant("psp", "PSP, PS Vita y Portal", 5, ["psvita", "psp", "psportal"]),
    platformVariant("ps5", "PlayStation 5", 1, ["ps5"]),
    platformVariant("ps4", "PlayStation 4", 2, ["ps4"]),
    platformVariant("ps3", "PlayStation 3", 3, ["ps3"]),
    platformVariant("ps2", "PlayStation 2 y 1", 4, ["ps2", "ps1"]),
    platformVariant("xbox-series", "Xbox Series X y S", 6, ["xbox-series"]),
    platformVariant("xbox-one", "Xbox One", 7, ["xbox-one"]),
    platformVariant("xbox-360", "Xbox 360 y la primera", 8, ["xbox-360", "xbox-clasica"]),
    platformVariant("switch-2", "Nintendo Switch 2", 9, ["switch-2"]),
    platformVariant("switch", "Nintendo Switch", 10, ["switch"]),
    platformVariant("wii", "Nintendo Wii y Wii U", 11, ["wii-u", "wii"]),
    platformVariant("nintendo-ds", "Nintendo DS y 3DS", 12, ["nintendo-ds"]),
    platformVariant("pc-portatil", "Steam Deck y PC portátiles", 13, ["steam-deck", "pc-portatil"]),
    platformVariant("retro", "Retro", 14, ["retro"]),
    { key: "otra", label: "Otras consolas", fallback: true, rank: 15 },
  ],
  include: CONSOLA_INCLUDE,
  titleExclude: union(NOT_FOR_SALE, opens(ACCESORIO_ABRE.replace("|kit|", "|kit de|").replace("|pack|", "|pack de|")), NOT_A_CONSOLE, /\bpara (?:tu |la |el )?(?:consola|ps ?[1-5]|play ?st?ations?|play ?[1-5]|xbox|nintendo|switch|psp|wii|steam)\b/),
  skipSharedVeto: true,
  urlHint: /(consola|playstation|play-station|ps5|ps4|xbox|nintendo|switch|steam-deck)/i,
  storeQueries: ["playstation", "xbox", "nintendo switch", "consola"],
  mlQueries: ["consola ps5", "consola ps4", "consola xbox series", "nintendo switch consola", "consola usada", "xbox one consola", "nintendo switch 2", "steam deck", "consola ps3", "xbox 360 consola", "consola retro portatil", "psp consola"],
  mlCategories: ["MLU6344"],
  mlScans: usedScan("consola", 26, "MLU6344"),
  fbQueries: ["ps5", "ps4", "xbox", "nintendo switch", "consola", "ps3", "nintendo wii"],
  fbPriceBands: [
    [1_500, 12_000],
    [12_000, 80_000],
  ],
  fbAnchors: UY_INTERIOR_ANCHORS,
};

// ------------------------------------------------------------------------------------------- tablets

const TABLETS: EquiparCategory = {
  key: "tablet",
  label: "Tablets",
  room: "tecnologia",
  tier: "C",
  regime: "commodity",
  reason: "iPad, Galaxy Tab y Android, nuevas y usadas.",
  usedOk: true,
  usedNote: "En un iPad mirá que no tenga la cuenta de iCloud del dueño anterior: así no se puede usar.",
  variants: [
    { key: "ipad", label: "iPad", match: /\bipads?\b/, rank: 1 },
    { key: "galaxy-tab", label: "Samsung Galaxy Tab", match: /^(?!.*\boangcc\b).*\b(?:galaxy tab|tab [as]\d|samsung.*\btab|tab.*samsung|tablet samsung|samsung.*tablet|tab galaxy)\b/, rank: 2 },
    { key: "otras", label: "Otras tablets", fallback: true, rank: 3 },
  ],
  include: /\b(?:tablets?|tabletas?|ipads?|galaxy tab|samsung (?:\w+ ){0,3}?tab|tab [as]\d{1,2}|redmi pad|xiaomi pad|mi pad|poco pad|honor pad|matepad|lenovo tab|idea ?tab|fire hd|moto pad|oneplus pad)\b/,
  titleExclude: union(
    NOT_FOR_SALE,
    opens(`${ACCESORIO_ABRE}|notebook|laptop|celular|smartwatch|reloj|monitor|impresora|carrito`),
    /\b(?:para|compatible con) (?:tu |la |el )?(?:tablets?|tabletas?|ipads?|galaxy|samsung|lenovo|xiaomi)\b/,
    /\b(?:tablet[as]* (?:grafica|digitalizadora|de (?:escritura|chocolate|dibujo|lavavajillas|cloro)|lcd|magica)|digitalizadora|wacom|huion|ugee|veikk|xp-?pen|pizarra|escritura lcd|didactic[oa]|chocolate|cloro|lavavajillas|efervescente|tabletas x|remarkable|2 en 1 windows laptop|chromebook)\b/,
    /\b(?:kindle(?! fire)|e-?book|ereader|e-reader)\b/
  ),
  skipSharedVeto: true,
  urlHint: /(tablet|ipad|galaxy-tab|-pad-)/i,
  storeQueries: ["tablet", "ipad", "galaxy tab"],
  mlQueries: ["tablet", "ipad", "ipad air", "ipad pro", "ipad mini", "tablet samsung galaxy tab", "tablet xiaomi redmi pad", "tablet lenovo", "tablet usada", "ipad usado", "tablet honor"],
  mlCategories: ["MLU178391"],
  mlScans: usedScan("tablet", 9, "MLU178391"),
  fbQueries: ["tablet", "ipad", "tablet samsung"],
  fbPriceBands: [
    [800, 6_000],
    [6_000, 60_000],
  ],
};

// ----------------------------------------------------------------------------------------- monitores

const GAMER_HZ = /\b(?:1[2-9]\d|[2-9]\d\d) ?hz\b/;

const MONITORES: EquiparCategory = {
  key: "monitor",
  label: "Monitores",
  room: "tecnologia",
  tier: "C",
  regime: "commodity",
  reason: "Para trabajar, para jugar y ultraanchos, nuevos y usados.",
  usedOk: true,
  usedNote: "Pedí verlo encendido con fondo blanco y con fondo negro: ahí se ven los píxeles quemados.",
  variants: [
    { key: "ultraancho", label: "Ultraancho", match: /\b(?:ultra ?wide|ultra ?ancho|uwqhd|wfhd|21 9|32 9|(?:34|49)(?:\.\d)? ?(?:"|''|'|pulgadas|curvo)|3440)/, rank: 3 },
    { key: "gamer", label: "Gamer", match: union(/\b(?:gamer|gaming|ultragear|odyssey|rog|tuf|aorus|predator|nitro|g-sync|gsync)\b/, GAMER_HZ), rank: 2 },
    { key: "oficina", label: "Para trabajar", fallback: true, rank: 1 },
  ],
  include: /\b(?:monitor|monitores|odyssey g\d|ultragear)\b/,
  titleExclude: union(
    NOT_FOR_SALE,
    opens(`${ACCESORIO_ABRE}|pc|computadora|computador|cpu|torre|notebook|laptop|mini pc|all in one|tv|televisor|samsung tv|smart tv|escritorio|mesa|mueble|elevador|elevadores|luz|barra`),
    /\b(?:para|compatible con) (?:tu |el |tv y |tv o |pc y )?monitor(?:es)?\b/,
    /\b(?:bebe|bebes|baby|cardiaco|cardiaca|cardiofrecuencimetro|frecuencia|presion|arterial|fetal|glucosa|holter|signos|vitales|paciente|multiparametrico|estudio|studio|in ear|activos?|audio|escenario|krk|yamaha|jbl|behringer|sueno|energia|consumo|aire|calidad del aire|portero|videoportero|vigilancia|auto|camion|retrovisor|estacionamiento|raspberry|tactil para auto|pc completa|pc gamer|computadora completa|gabinete|ryzen|core i[3579]|teclado y mouse|crt|tubo|mounting|mount|coospo|pulsaciones|banda pectoral)\b/
  ),
  skipSharedVeto: true,
  urlHint: /(monitor|odyssey|ultragear)/i,
  storeQueries: ["monitor"],
  mlQueries: ["monitor gamer", "monitor 24 pulgadas", "monitor 27 pulgadas", "monitor usado", "monitor samsung", "monitor lg", "monitor xiaomi", "monitor curvo", "monitor 4k", "monitor ultrawide", "monitor 144hz", "monitor dell"],
  mlCategories: ["MLU14407"],
  mlScans: usedScan("monitor", 8, "MLU14407"),
  fbQueries: ["monitor", "monitor gamer", "monitor pc"],
  fbPriceBands: [
    [800, 5_000],
    [5_000, 60_000],
  ],
};

// ------------------------------------------------------------------------------------------- relojes

const RELOJES: EquiparCategory = {
  key: "smartwatch",
  label: "Smartwatches",
  room: "tecnologia",
  tier: "C",
  regime: "commodity",
  reason: "Apple Watch, Galaxy Watch, Garmin y relojes inteligentes, nuevos y usados.",
  usedOk: true,
  usedNote: "Pedí que lo desvinculen del teléfono del dueño delante tuyo: si queda atado a su cuenta, no se activa.",
  variants: [
    { key: "apple-watch", label: "Apple Watch", match: /\bapple\b/, rank: 1 },
    { key: "galaxy-watch", label: "Samsung Galaxy Watch", match: /\b(?:samsung|galaxy watch|galaxy fit)\b/, rank: 2 },
    { key: "garmin", label: "Garmin", match: /\bgarmin\b/, rank: 3 },
    { key: "otros", label: "Otros relojes", fallback: true, rank: 4 },
  ],
  include:
    /\b(?:smart ?watch(?:es)?|relojs? inteligentes?|relojes inteligentes|apple watch|galaxy watch ?\w*|watch ?(?:ultra|se|series|fit|gt|active|[3-9])|redmi watch|smart ?band|mi band|galaxy fit|pulsera inteligente|reloj (?:xiaomi|redmi|huawei|samsung|honor|haylou|mibro|apple)|redmi reloj|amazfit|garmin (?:venu|vivoactive|forerunner|fenix|instinct|epix|enduro|lily|swim|approach|descent|tactix)|(?:venu|vivoactive|forerunner|fenix) ?\d\w*)\b/,
  titleExclude: union(
    NOT_FOR_SALE,
    opens(ACCESORIO_ABRE.replace("|pulsera|", "|pulsera(?! inteligente)|")),
    /\b(?:para|compatible con|compatibles con) (?:\w+ ){0,3}?(?:watch\d*|smartwatch|smart ?band|mi band|amazfit|garmin|reloj inteligente|galaxy fit)\b/,
    /\b(?:de repuesto|hidrogel|vidrio templado|celular \+|iphone 1\d (?:pro|(?:de )?(?:128|256)))\b/
  ),
  skipSharedVeto: true,
  urlHint: /(watch|reloj-inteligente|smartwatch|garmin|amazfit)/i,
  storeQueries: ["smartwatch", "apple watch", "garmin"],
  mlQueries: ["smartwatch", "apple watch", "apple watch ultra", "samsung galaxy watch", "garmin forerunner", "garmin", "amazfit", "smartwatch xiaomi redmi watch", "huawei watch", "apple watch usado"],
  mlScans: usedScan("smartwatch", 10),
  fbQueries: ["apple watch", "smartwatch", "garmin"],
};

// ------------------------------------------------------------------------------------------ lectores

const LECTORES: EquiparCategory = {
  key: "ereader",
  label: "Lectores de libros electrónicos",
  room: "tecnologia",
  tier: "C",
  regime: "commodity",
  reason: "Kindle, Kobo y otros de tinta electrónica, nuevos y usados.",
  usedOk: true,
  usedNote: "Que lo borren y lo desvinculen de su cuenta antes de pagar.",
  variants: [
    { key: "kindle", label: "Kindle", match: /\bkindle\b/, rank: 1 },
    { key: "kobo", label: "Kobo", match: /\bkobo\b/, rank: 2 },
    { key: "otros", label: "Otros lectores", fallback: true, rank: 3 },
  ],
  include: /\b(?:kindle|kobo|e-?readers?|pocketbook|boox|xteink|lector(?:es)? (?:de )?(?:e-?books?|libros? (?:electronicos?|digitales|e))|libro electronico)\b/,
  titleExclude: union(
    NOT_FOR_SALE,
    opens(`${ACCESORIO_ABRE.replace("|lector de", "")}|moko|fintie|libro de|libro`),
    /\b(?:para|compatible con) (?:\w+ ){0,3}?(?:kindle|kobo|paperwhite|e-?reader|ebook|boox)\b/,
    /\b(?:fire|codigo de barras|qr|huella|tarjetas|smartshell)\b|(?<!con |\+ |mas |y )\b(?:funda|estuche|carcasa|case|cubierta)\b/
  ),
  skipSharedVeto: true,
  urlHint: /(kindle|kobo|ereader|e-reader|ebook|boox)/i,
  storeQueries: ["kindle", "ereader"],
  mlQueries: ["kindle", "kindle paperwhite", "kobo", "lector ebook", "ereader", "kindle usado", "boox"],
  mlScans: usedScan("kindle", 2),
  fbQueries: ["kindle"],
};

// ---------------------------------------------------------------------------------------- proyectores

const PROYECTORES: EquiparCategory = {
  key: "proyector",
  label: "Proyectores",
  room: "tecnologia",
  tier: "C",
  regime: "commodity",
  reason: "Para cine en casa, oficina y miniproyectores, nuevos y usados.",
  usedOk: true,
  usedNote: "Preguntá las horas de lámpara y pedí verlo de noche contra una pared.",
  variants: [
    { key: "mini", label: "Miniproyectores", match: /\b(?:mini ?proyector(?:es)?|proyector mini|mini (?:\w+ )?proyector|hy ?-?3\d\d|portatil|m4|magcubic)\b/, rank: 1 },
    { key: "proyector", label: "Proyectores", fallback: true, rank: 2 },
  ],
  include: /\b(?:mini ?proyector(?:es)?|proyector(?:es)?|projector|videoproyector|video ?beam)\b/,
  titleExclude: union(
    NOT_FOR_SALE,
    opens(ACCESORIO_ABRE.replace("|pantalla|", "|pantallas?|")),
    /\bpara (?:tu |el )?(?:mini)?proyector\b/,
    /\b(?:astronauta|estrellas?|estrellado|galaxias?|via lactea|dongle|ezcast|galaxy|nebulosa|cielo|aurora|sunset|atardecer|nocturn[oa]|velador|luz|luces|foco|focos|reflector|reflectores|lampara|laser verde|holografico|holograma|navidad|navideno|halloween|logo|puerta|para auto|canbus|moto|bicicleta|conejo|dinosaurio|robot|infantil|ninos|dibujar|dibujo|cuentos|linterna|perfil|pvc|aluminio|poste|jardin|piscina|exterior ip|ip6[5-7]|\d+ ?w|\d+ ?watts?|diapositivas|slides?|super 8|16 ?mm|8 ?mm|opacos|retroproyector|transparencias|planetario|oceano|olas|soporte de (?:montaje|techo|pared)|proyector soporte|heavy duty)\b/
  ),
  skipSharedVeto: true,
  urlHint: /(proyector|projector)/i,
  storeQueries: ["proyector"],
  mlQueries: ["proyector", "proyector epson", "mini proyector", "proyector full hd", "proyector 4k", "proyector usado", "proyector hy300", "proyector viewsonic"],
  mlScans: usedScan("proyector", 5),
  fbQueries: ["proyector"],
};

// -------------------------------------------------------------------------------------- cuatriciclos

/** Side by sides: a seat, a wheel and often a cargo box. */
const UTV =
  /\b(?:utvs?|side[ -]by[ -]side|uforce ?\d*|zforce ?\d*|maverick|defender|commander|teryx|ter+ix+|mule|rzr ?\d*|ranger|polaris general|pioneer|freelander|wildcat|fugleman|villain|arenero|cf[ -]?moto (?:u6|u10|z10|625))\b/;
/**
 * Half of them never say «cuatriciclo»: they are a make and a model («Honda Trx 420 Fa2»). A model that
 * is also something else — a Jeep Rubicon, a Land Rover Defender, a Pioneer stereo — needs its make.
 */
const CUATRICICLO_INCLUDE = union(
  /\b(?:cuatri[cs]iclos?|cuatris?|cuadriciclos?|atvs?|utvs?|side[ -]by[ -]side|arenero)\b/,
  /\b(?:brute force|terr?ixx?|teryx|sportsman|rzr ?\d*|fourtrax|trx ?\d{2,3}\w*|cforce ?\w*|uforce ?\d*|zforce ?\d*|yumbo 4 ?track|4 ?track ?(?:125|200|250)|x ?wolf|hisun|landforce)\b/,
  // «Quad» alone is also a core, a channel and a phone mount.
  /\bquads? (?:honda|yamaha|suzuki|kawasaki|kymco|polaris|can[ -]?am|cf[ -]?moto|zanella|yumbo|verado|infantil|4x4|\d{2,4} ?cc)\b/,
  /\bcan[ -]?am (?:outlander|renegade|maverick|defender|commander|ds)\b/,
  /\bpolaris (?:ranger|general|scrambler|phoenix|outlaw|ace)\b/,
  /\bhonda (?:rancher|rubicon|foreman|recc?on|rincon|pioneer)\b/,
  /\bkawasaki (?:\d{3} )?(?:mule|kvf|kfx|prai?rie|praire|bayou)\b/,
  /\byamaha (?:raptor|grizzly|kodiak|yfm|yfz|banshee|warrior|blaster|wolverine|viking)\b/,
  /\bsuzuki (?:king ?quad|ltz|ltr|lta|ozark|quadsport)\b/,
  /\bcf[ -]?moto (?:u6|u10|z10|goes|x\d|625)\b/,
  /\bkymco (?:mxu|mongoose|uxv)\b/,
  /\bzanella fx ?\d+\b/,
  /\bverado (?:racing|pitbull|farm)\b/,
  /\bsegway (?:fugleman|villain|snarler)\b/,
  /\barctic cat\b/
);

/** Not a working quad for sale. A trade-in, a fresh service or spare parts in the box do not disqualify it. */
const CUATRICICLO_NOT_FOR_SALE =
  /\b(?:alquiler|alquilo|compro|busco|reparacion(?:es)?|servicio tecnico|no funciona|no anda|no prende|no enciende|(?<!sin )fallas?|reparar|para (?:piezas|repuestos?)|(?<!nada )(?:rot[oa]s?|rompio)|por partes|para desarme|chatarra|danad[oa]|juguetes?|miniatura|llavero|stickers?|calcomania|vinilo)\b|^(?:permuto|lote|service|taller)\b/;
/** What may go before a part: «Vendo cubiertas…», «4 cubiertas…». */
const QUAD_PART_LEAD = "(?:(?:vendo|se vende|venta|oferta|liquido|remato|juego|par|de|nuev[oa]s?|usad[oa]s?|original(?:es)?|combo|x|\\d+) )*";
/**
 * Battery toys. A real quad also says «dirección eléctrica», «batería nueva» and «equipo de música», and a
 * farm UTV may be electric: those words make a toy only where the title gives no make and no engine.
 */
const QUAD_TOY = union(
  /\b(?:6|12|24|36) ?(?:v|volts?|voltios)\b|\ba baterias?\b|\bpilas?\b|\bpower wheels\b/,
  /^(?!.*\b(?:utvs?|\d{2,4} ?cc|honda|yamaha|suzuki|kawasaki|kymco|polaris|can[ -]?am|cf[ -]?moto|zanella|yumbo|verado|segway|arctic cat|trx)\b).*(?:(?<!arranque |encendido |guinche |winche |winch )\belectric[oa]s?|\bbaterias?(?! nueva)|\bmusica)\b/,
  /\b(?:infantil|nin[oa]s?)\b.*\bbaterias?\b(?! nueva)/,
  /\b(?:pata pata|a pedal(?:es)?|pedalero|control remoto|radio control|rc|a escala|escala 1|coleccion|hot ?wheels|lego|playmobil|andador|buggy|karting|kart|peluche|disfraz|remera)\b/,
  /\b(?:infantil|nin[oa]s?)\b.*(?<!arranque |encendido )\belectric[oa]|(?<!arranque |encendido )\belectric[oa]\b.*\b(?:infantil|nin[oa]s?)\b/
);

const CUATRICICLOS: EquiparCategory = {
  key: "cuatriciclo",
  label: "Cuatriciclos y UTV",
  room: "tecnologia",
  tier: "C",
  regime: "commodity",
  reason: "Cuatriciclos, UTV e infantiles a nafta, nuevos y usados.",
  usedOk: true,
  usedNote: "Pedí verlo arrancar en frío y probá la 4x4 antes de pagar.",
  variants: [
    // Before the rest: «mini cuatriciclo 50 cc» costs a tenth of a farm one.
    { key: "infantil", label: "Infantiles", match: /\b(?:infantil(?:es)?|nin(?:[oa]s?)?|mini (?:cuatri\w*|quad|atv)|(?:49|50) ?cc)\b/, rank: 3 },
    { key: "utv", label: "UTV", match: UTV, rank: 2 },
    { key: "cuatriciclo", label: "Cuatriciclos", fallback: true, rank: 1 },
  ],
  include: CUATRICICLO_INCLUDE,
  titleExclude: union(
    CUATRICICLO_NOT_FOR_SALE,
    new RegExp(
      `^${QUAD_PART_LEAD}(?:${ACCESORIO_ABRE}|trailer|trailers|zorra|zorras|carro|acoplado|casco|cascos|cubierta|cubiertas|neumatico|neumaticos|goma|gomas|camara|llanta|llantas|rueda|ruedas|rampa|rampas|guinche|winch|malacate|carburador|escape|cano|tanque|amortiguador|amortiguadores|horquilla|motor|caja|cadena|corona|filtro|filtros|aceite|carenado|carenados|plastico|plasticos|paragolpe|paragolpes|defensa|parrilla|baul|asiento|manillar|manubrio|manopla|manoplas|guantes|botas|campera|equipo|lona|pala|arado|rastra|optica|farol|faro|luz|luces|led|cdi|bobina|bujia|arranque|burro|disco|discos|pastilla|pastillas|zapatas|tensor|correa|semieje|homocinetica|radiador|calcos|calco|repuesto|repuestos|eje|ejes|diferencial|fumigadora|pulverizador|pulverizadora|embrague|cardan|snorkel|estribo|estribos|suspension|parabrisas|piston|cilindro|culata|ruleman|rulemanes|tijera)\\b`
    ),
    /\bpara (?:(?:tu|el|un|moto|motos|autos?) (?:y )?)*(?:cuatri\w*|atv|utv|quad)\b/,
    QUAD_TOY
  ),
  skipSharedVeto: true,
  urlHint: /(cuatriciclo|utv|atv)/i,
  storeQueries: [],
  mlQueries: ["cuatriciclo nafta", "cuatriciclo infantil 50cc", "cfmoto uforce"],
  // Mercado Libre files them as a type of motorbike, with every make and no accessory.
  mlScans: [
    { params: { q: "cuatriciclo", category: "MLU1763", MOTO_TYPE: "399553" }, maxPages: 5 },
    { params: { q: "utv", category: "MLU1743" }, maxPages: 2 },
  ],
  fbQueries: ["cuatriciclo", "utv", "cuatriciclo 4x4"],
  fbAnchors: UY_INTERIOR_ANCHORS,
};

/** Matching order: a reader called «tablet lector ebook» is a reader before it is a tablet. */
export const TECNOLOGIA_CATEGORIES: EquiparCategory[] = [CONSOLAS, LECTORES, TABLETS, MONITORES, RELOJES, PROYECTORES, CUATRICICLOS];

export const TECNOLOGIA_KEYS = TECNOLOGIA_CATEGORIES.map((category) => category.key);

/** Shops of classes/retail/stores.ts that sell them. The PC shops of classes/computadoras join in the job. */
export const TECNOLOGIA_STORE_KEYS = ["zonatecno", "nstore", "zonalaptop", "market", "magiccenter", "digitalworld"] as const;

// Lo que dice un aviso de computadora o de pieza: qué es, y cada componente que nombra.
//
// Medido el 23/11/2026 sobre 1.000 títulos de Mercado Libre usados y 254 tarjetas + 13 fichas de
// Facebook Marketplace. El título de ML suele traer las piezas («Pc Gamer I5 9400f, 16gb Ram Ddr4,
// Gtx 1050ti 4gb, Ssd 480gb»); el de Facebook casi nunca («PC GAMER»), y las piezas están en la
// descripción de la ficha, muchas veces en líneas rotuladas («Procesador: Ryzen 7 5700G»).
//
// Reglas: el título gana sobre la descripción cuando los dos nombran la misma pieza (la descripción
// a veces habla de lo que el equipo «admite» o de otro aviso); una pieza que el texto no nombra no
// se inventa; un número sin unidad no se adivina salvo en los casos medidos («16ram», «8 de ram»,
// «ssd 240»).
import { chipsetOf } from "./chipset";
import { pickCpu, readCpu } from "./cpu";
import { integratedFor, pickGpu, readGpu, vramFits, withFactoryVram, withTitleVram } from "./gpu";
import { classifyKind, GPU_WORD, withoutWanted } from "./kind";
import { dedupeDrives, looseDrive, machineDrives, readRam, readRamType, readSodimm } from "./memory";
import { cardIsGone, withoutForeignParts, withoutSought } from "./mentions";
import { readNotebookLine } from "./notebook";
import { norm, num, uniq } from "./text";
import type { Basis, ComputerKind, ComputerSpecs, Condition, Fault, PhotoSpecField, PhotoSpecs, RamType } from "./types";

export { chipsetOf, socketOfChipset } from "./chipset";
export { classifyKind } from "./kind";
export { readRam, readRamType, readStorage } from "./memory";

export interface SpecsInput {
  title: string;
  description?: string | null;
  /** Categoría de Mercado Libre (`MLU1649`…). */
  mlCategory?: string | null;
  /** ML «Nuevo»/«Usado». */
  mlCondition?: string | null;
  /** `attribute_data` de la ficha de Facebook, como `{ Condition: "used_like_new", Brand: "Apple" }`. */
  fbAttributes?: Record<string, string> | null;
  /**
   * Lo que se leyó en las fotos del aviso, para el tipo que el TEXTO decidió
   * (classes/computadoras/photos/evidence.ts). Sólo llena lo que el texto dejó vacío.
   */
  photos?: ((kind: ComputerKind) => PhotoSpecs | null) | null;
}

// ---------------------------------------------------------------------------------------------
// Blanqueo: lo que ya se leyó como placa de video no puede volver a leerse como RAM o disco. Se cambia
// por `#`, que ningún `\s*` cruza: dos piezas no se pegan a través del hueco.

// La VRAM pegada al modelo se blanquea con él, salvo que el número siga con «ram»/«ddr4»: «Rtx 3070
// 16gb Ram» son 16 GB de RAM, no de video (medido en ML el 23/11/2026).
const NOT_SYSTEM_RAM = "(?!\\s*(?:de\\s*)?(?:ram|ddr|memoria(?!\\s*de\\s*video)))";
// Con «DDR5» o «DDR3» detrás la duda la resuelve la cantidad: ninguna máquina con placa dedicada trae
// 4 GB de DDR5, y «RX 550 4gb DDR5» es cómo se escribe la GDDR5.
const CARD_VRAM = `(?:\\d{1,2}\\s*(?:gb|g)\\b${NOT_SYSTEM_RAM}(?:\\s*(?:de\\s*)?(?:g?ddr\\d|vram|de\\s*vram|de\\s*memoria\\s*de\\s*video))?|[1-8]\\s*(?:gb|g)\\s*(?:de\\s*)?ddr\\s*(?:5|6x?)(?![0-9])|[12]\\s*(?:gb|g)\\s*(?:de\\s*)?ddr\\s*3(?![0-9]))`;
const GPU_SPAN = new RegExp(
  `(?<![a-z])(?:(?:rtx|gtx|gt|rx|arc|quadro|mx|nvidia|geforce|radeon(?:\\s*(?:hd|pro|r[579x]|rx))?|vega)\\s*-?\\s*[a-z]?\\d{3,4}(?!\\s*(?:gb|tb|g\\b))|r[579]\\s*m?[23]\\d0x?(?!\\d|\\s*(?:gb|tb))|vega\\s*(?:56|64))\\s*(?:(?:ti|super|xtx|xt|gre|s|m)(?![a-z])\\s*)?(?:\\s*(?:oc|edition|strix|ventus|eagle|windforce|dual|gaming|twin|x2|2x|3x|trio|aorus|tuf|phoenix|pulse|nitro\\+?)\\b)*\\s*(?:de\\s*)?${CARD_VRAM}?|(?<![0-9])\\d{4}\\s*(?:ti|super)?\\s*(?:rtx|gtx)(?![a-z])`,
  "g"
);
const VRAM_SPAN = /\b\d{1,2}\s*(?:gb|g)\s*(?:de\s*)?(?:vram|gddr\d|de\s*video|de\s*memoria\s*de\s*video)\b/g;

/**
 * El texto sin las placas de video ni su memoria. Una cantidad que esa placa nunca tuvo es la RAM de la
 * máquina, escrita al lado: «RX 5500M 16GB 512GB».
 */
const withoutCards = (text: string): string =>
  text
    .replace(GPU_SPAN, (span) => {
      const amount = /(?<![a-z0-9])(\d{1,2})\s*(?:gb|g)(?![a-z])/.exec(span);
      const keep = amount && !vramFits(span.slice(0, amount.index), Number(amount[1])) ? amount.index : span.length;
      return "#".repeat(keep) + span.slice(keep);
    })
    .replace(VRAM_SPAN, (span) => "#".repeat(span.length));

// ---------------------------------------------------------------------------------------------
// Fuente, pantalla, lo que trae

export function readPsuWatts(text: string, isPsu = false): number | null {
  const tries = [
    /(?:fuente|psu|poder)[^.\n|]{0,40}?(?<![0-9])(\d{3,4})\s*(?:w|watts?|vatios)(?![a-z0-9])/,
    /(?<![0-9])(\d{3,4})\s*(?:w|watts?|vatios)\b[^.\n|]{0,25}(?:80\s*\+?\s*plus|fuente|modular|bronze|bronce|gold|silver|platinum)/,
    ...(isPsu ? [/(?<![0-9])(\d{3,4})\s*(?:w|watts?|vatios)(?![a-z0-9])/] : []),
  ];
  for (const pattern of tries) {
    const match = pattern.exec(text);
    const watts = match ? Number(match[1]) : NaN;
    if (watts >= 250 && watts <= 2000) return watts;
  }
  // «FUENTE 80 PLUS UD850GM GOLD», «CORSAIR CX750»: en una fuente la potencia va en el nombre del
  // modelo, sin la W. Sólo las potencias que existen, y nunca dentro de un número más largo.
  if (isPsu) {
    const model = /(?<![0-9])(400|450|500|550|600|650|700|750|800|850|1000|1050|1200|1300|1500|1600)(?![0-9])/.exec(text);
    if (model) return Number(model[1]);
  }
  return null;
}

export function readScreenInches(text: string, kind: ComputerKind | null): number | null {
  const max = kind === "all-in-one" ? 34 : 18.5;
  const min = kind === "all-in-one" ? 17 : 10;
  for (const match of text.matchAll(/(?<![0-9.,])(\d{2}(?:[.,]\d)?)\s*(?:"|''|pulgadas?|pulg\b|in\b|inch)/g)) {
    const value = num(match[1]!);
    if (value >= min && value <= max) return value;
  }
  const label = /\bpantalla\s*(?:de\s*)?(\d{2}(?:[.,]\d)?)\b/.exec(text);
  if (label) {
    const value = num(label[1]!);
    if (value >= min && value <= max) return value;
  }
  // «Ideapad L340, 15.6 1tb»: el tamaño de notebook con decimal se reconoce aun sin unidad.
  if (kind === "notebook") {
    const bare = /(?<![0-9.,])(11\.6|12\.5|13\.3|13\.4|13\.5|13\.6|14\.0|14\.5|15\.3|15\.6|16\.0|16\.1|17\.3)(?![0-9])/.exec(text.replace(/,(?=\d)/g, "."));
    if (bare) return num(bare[1]!);
  }
  return null;
}

function readIncludes(text: string): ComputerSpecs["includes"] {
  const noMonitor = /\bsin\s*(?:el\s*)?monitor\b/.test(text);
  const monitorMatch = /(?:\+|\bcon\b|\bincluye\b|\bmas\b|\by\b|\bcombo\b|•|-|\/)\s*(?:un\s*|el\s*)?monitor(?:es)?\b([^.\n|+]{0,30})/.exec(text);
  const monitor = !noMonitor && !!monitorMatch;
  let monitorInches: number | null = null;
  if (monitor) {
    const inches = /(?<![0-9])(1[7-9]|[2-4]\d)(?:[.,]\d)?\s*(?:"|''|pulgadas?|pulg\b)?/.exec(monitorMatch![1] ?? "");
    monitorInches = inches ? Number(inches[1]) : null;
  }
  const peripherals = /\b(teclado|mouse|combo\s*gamer|kit\s*gamer|perifericos)\b/.test(text) && !/\bsin\s*(?:teclado|mouse)\b/.test(text);
  return { monitor, monitorInches, peripherals };
}

// ---------------------------------------------------------------------------------------------
// Fallas declaradas

// «gabinete negro con detalles verdes», «escritorio con detalles en madera»: ahí «detalles» es
// diseño, no una falla. Medido sobre 6.783 avisos: «detalle(s)» aparece en 56 títulos.
const DESIGN_DETAIL = String.raw`(?!\s*(?:en\s*|de\s*)?(?:color\s*)?(?:verdes?|rojos?|azul(?:es)?|blancos?|negros?|dorados?|plateados?|rosas?|violetas?|naranjas?|amarillos?|gris(?:es)?|madera|rgb|led|cromados?)\b)`;

// Medido el 23/12/2026 sobre 14.640 descripciones de Marketplace: marca 58 más de las 1.177 que ya
// declaraban una falla. La placa madre sólo cuenta en primera persona: «se retiró de una motherboard
// rota» es un procesador sano.
const BROKEN = [
  String.raw`\b(?:mother(?:board)?|placa\s*madre)\b[^.,;]{0,25}\bse\s*(?:me|le)\s*(?:rompio|quemo)\b`,
  String.raw`\b(?:disco(?:\s*duro)?|ssd|hdd)\s*(?:esta\s*)?(?:roto|danado|quemado|no\s*(?:anda|funciona))\b`,
  String.raw`\bno\s*le\s*andan?\b`,
  String.raw`\bunicos?\s*problemas?\b`,
  String.raw`\bdetalles?\s*(?:minimos?|leves?|visual(?:es)?)\b`,
  String.raw`\b(?:tuvo|tiene|recibio|sufrio)\s*(?:un|unos|algunos?)\s*golpes?\b`,
  String.raw`\ben\s*el\s*estado\s*(?:en\s*)?que\s*(?:se\s*encuentra|esta)\b`,
].join("|");

const FAULTS: Array<[Fault, RegExp]> = [
  ["no-enciende", /\bno\s*(?:enciende|prende|arranca|bootea|inicia|carga\s*(?:el\s*)?(?:windows|sistema|so))\b/],
  ["no-da-video", /\bno\s*da\s*(?:video|imagen|senal)\b|\b(?:tira|con)\s*artifacts?\b|\bartefactos\b/],
  ["para-repuesto", /\bpara\s*(?:res?puestos?|piezas|reparar|arreglar|tecnicos?|entendidos)\b|\ba\s*reparar\b|\bno\s*funciona\b/],
  // «(sin Pantalla)», «no funciona pantalla»: salieron como oportunidad el 24/11/2026.
  // «detalle: línea vertical en pantalla».
  [
    "pantalla",
    /\bpantalla\s*(?:rota|partida|quebrada|rajada|danada|con\s*(?:rayas?|lineas?|manchas?|pixeles?|detalles?))\b|\b(?:display|lcd)\s*roto\b|\bsin\s*pantalla\b|\bno\s*funciona\s*(?:la\s*)?pantalla\b|\bpantalla\s*no\s*(?:le\s*|se\s*)?(?:anda|funciona|prende|enciende|ve)\b|\b(?:lineas?|rayas?|manchas?)\s*(?:vertical(?:es)?\s*|horizontal(?:es)?\s*)?en\s*(?:la\s*)?pantalla\b/,
  ],
  ["teclado", /\b(?:falla|fallas|detalle|detalles|problema)\s*(?:en\s*(?:el\s*)?)?teclado\b|\bteclado\s*(?:no\s*(?:le\s*)?(?:funciona|anda)|roto|con\s*fallas?)\b|\bteclas?\s*(?:que\s*)?no\s*(?:le\s*)?(?:funcionan?|andan?|marcan?|responden?)\b/],
  ["bateria", /\bbateria\s*(?:no\s*(?:funciona|carga|anda|dura|sirve)|muerta|agotada|inflada|hinchada|mala|fundida|danada|rota|presenta\s*(?:un\s*)?problemas?)\b|\bsin\s*bateria\b/],
  ["bloqueada", /\bbloquead[ao]\b|\bicloud\b|\bclave\s*(?:de\s*)?(?:la\s*)?bios\b/],
  ["sin-disco", /\bsin\s*(?:disco|ssd|hdd|almacenamiento)\b/],
  ["sin-cargador", /\bsin\s*cargador\b/],
  // «con detalles», «c/detalle», «detalles estéticos», «único detalle: …»: el vendedor avisa que
  // algo no está bien, aunque no diga qué.
  [
    "falla",
    new RegExp(
      String.raw`(?:\b(?:con|tiene|presenta)|\bc/)\s*(?:una\s*|un\s*|algunas?\s*|algunos?\s*|pequenos?\s*|leves?\s*|minimos?\s*)?(?:fallas?|detalles?)\b${DESIGN_DETAIL}` +
        String.raw`|\bdetalles?\s*(?:en|de)\s*(?:la\s*|el\s*)?(?:pantalla|carcasa|teclado|bateria|bisagra|placa|tapa)\b` +
        String.raw`|\bdetalles?\s*estetic[oa]s?\b|\bunico\s*detalle\b` +
        // «Rtx 3050 6gb averiada en caja original»: salió como oportunidad el 22/12/2026.
        String.raw`|(?<!\bno\s*esta\s*)\baveriad[oa]s?\b` +
        String.raw`|\bcarpeta\s*con\s*signo\b|\bpara\s*revisar\b` +
        // Dichas con todas las letras en la descripción de avisos que abrían «Mejor oportunidad» el
        // 23/12/2026: «la motherboard se me rompió», «tiene el disco roto», «no le anda la a».
        String.raw`|${BROKEN}`,
    ),
  ],
];

/** Sólo en el TÍTULO de un usado: «… (detalles)» al final y «detalles en fotos» avisan que algo no
 * está bien. En una descripción «más detalles por privado» es otra cosa, así que ahí no se lee. */
const TITLE_FAULT = /\bdetalles?[\s.,!:-]*$|\bdetalles?\s*en\s*(?:las?\s*)?(?:fotos?|imagenes)\b/;
/** «MacBook Pro a2338 repuestos»: el título termina ahí. Es el equipo para piezas o lo que queda de él. */
const TITLE_SPARE = /\b(?:repuestos?|respuestos?)[\s.,!:-]*$/;
const NEGATED = /\b(?:no|sin|nunca|ningun|ninguna|cero)\s*$/;
const MORE_INFO = /\b(?:mas|ver|leer|consultar|consulte|por|preguntar|pregunte|pedir)\s*$/;

/** `title`: el título ya normalizado, para la regla que sólo vale ahí. */
export function readFaults(text: string, title = ""): Fault[] {
  const found: Fault[] = [];
  for (const [fault, pattern] of FAULTS) {
    // Todas las apariciones: «sin detalles … con fallas en la bisagra» declara una falla aunque la
    // primera coincidencia esté negada.
    const all = new RegExp(pattern.source, "g");
    for (const match of text.matchAll(all)) {
      const before = text.slice(Math.max(0, match.index - 10), match.index);
      if (NEGATED.test(before)) continue;
      found.push(fault);
      break;
    }
  }
  if (!found.includes("falla")) {
    const match = TITLE_FAULT.exec(title);
    if (match) {
      const before = title.slice(Math.max(0, match.index - 12), match.index);
      if (!NEGATED.test(before) && !MORE_INFO.test(before)) found.push("falla");
    }
  }
  if (!found.includes("para-repuesto")) {
    const match = TITLE_SPARE.exec(title);
    if (match && !NEGATED.test(title.slice(Math.max(0, match.index - 12), match.index))) found.push("para-repuesto");
  }
  return found;
}

// ---------------------------------------------------------------------------------------------
// Marca y estado

const BRANDS: Array<[RegExp, string]> = [
  [/\b(alienware)\b/, "Alienware"],
  [/\b(dell|optiplex|latitude|inspiron|vostro|xps)\b/, "Dell"],
  [/\b(hp|hewlett|compaq|elitebook|probook|elitedesk|prodesk|pavilion|omen|victus|envy)\b/, "HP"],
  [/\b(lenovo|thinkpad|thinkcentre|ideapad|legion|yoga|loq)\b/, "Lenovo"],
  [/\b(asus|vivobook|zenbook|rog|tuf\s*gaming|expertbook|expertcenter)\b/, "Asus"],
  [/\b(acer|aspire|nitro|predator|swift|travelmate)\b/, "Acer"],
  [/\b(msi|katana)\b/, "MSI"],
  [/\b(apple|macbook|imac|mac\s*mini|mac\s*studio)\b/, "Apple"],
  [/\b(samsung)\b/, "Samsung"],
  [/\b(toshiba)\b/, "Toshiba"],
  [/\b(gigabyte|aorus)\b/, "Gigabyte"],
  [/\b(huawei|matebook)\b/, "Huawei"],
  [/\b(xiaomi)\b/, "Xiaomi"],
  [/\b(microsoft|surface)\b/, "Microsoft"],
  [/\b(razer)\b/, "Razer"],
  [/\b(chuwi)\b/, "Chuwi"],
  [/\b(sony|vaio)\b/, "Sony"],
  [/\b(lg)\b/, "LG"],
  [/\b(gateway)\b/, "Gateway"],
];

export function readBrand(text: string, fbBrand?: string | null): string | null {
  const found = BRANDS.find(([pattern]) => pattern.test(text))?.[1];
  if (found) return found;
  const fb = String(fbBrand ?? "").trim();
  return fb && fb.length <= 24 ? fb : null;
}

function conditionOf(fbAttributes?: Record<string, string> | null, mlCondition?: string | null): Condition | null {
  const fb = String(fbAttributes?.Condition ?? "").toLowerCase();
  if (fb === "new") return "new";
  if (fb === "used_like_new") return "like-new";
  if (fb === "used_good") return "good";
  if (fb === "used_fair") return "fair";
  const ml = String(mlCondition ?? "").toLowerCase();
  if (ml === "nuevo" || ml === "new") return "new";
  return null;
}

// ---------------------------------------------------------------------------------------------

const RAM_FROM_CPU = (cpu: ComputerSpecs["cpu"]): RamType | null => cpu?.ramType ?? null;

// Marketplace a veces entrega el texto con `+` por espacios («Computadora+para+respuesto+»).
// Un solo «+» sí es una suma («Motherboard+cpu»), salvo que la descripción venga entera así.
const plusForSpace = (text: string, least = 2): boolean => !/\s/.test(text.trim()) && (text.match(/\+/g) ?? []).length >= least;
const spaced = (text: string, least?: number): string => (plusForSpace(text, least) ? text.replace(/\+/g, " ") : text);

/** Todo lo que dice un aviso. */
export function readComputerSpecs(input: SpecsInput): ComputerSpecs {
  const title = norm(spaced(input.title, plusForSpace(input.description ?? "") ? 1 : 2));
  const description = withoutSought(norm(spaced(input.description ?? "")));
  const { kind, reject } = classifyKind(title, description, input.mlCategory, input.fbAttributes);
  const empty: ComputerSpecs = {
    kind,
    rejectReason: reject,
    brand: null,
    cpu: null,
    gpu: null,
    ramGb: null,
    ramType: null,
    ramTypeInferred: false,
    ramSodimm: kind === "ram" && readSodimm(title, description),
    storage: [],
    psuWatts: null,
    chipset: null,
    screenInches: null,
    includes: { monitor: false, monitorInches: null, peripherals: false },
    faults: [],
    condition: conditionOf(input.fbAttributes, input.mlCondition),
    basis: {},
  };
  if (!kind) return empty;

  const machine = kind === "notebook" || kind === "desktop" || kind === "all-in-one" || kind === "mini-pc";
  const notebookish = kind === "notebook";
  const both = `${title} | ${description}`;
  const specs: ComputerSpecs = { ...empty, brand: machine ? readBrand(title, input.fbAttributes?.Brand) : null };
  // Las fotos sólo completan una MÁQUINA: en una pieza suelta la foto es de la pieza, y el título ya la nombra.
  const photo = machine ? input.photos?.(kind) ?? null : null;
  const fromPhotos: PhotoSpecField[] = [];
  if (kind === "notebook") {
    const line = readNotebookLine(title);
    if (line) {
      specs.line = line.line;
      specs.lineLabel = line.lineLabel;
      specs.model = line.model;
      specs.modelYear = line.modelYear;
      if (!specs.brand && line.brand) specs.brand = line.brand;
    }
  }

  // El procesador y la placa se leen sin las piezas ajenas («rendimiento similar a RTX 5060 Ti»).
  const ownTitle = withoutForeignParts(title);
  const ownDescription = withoutForeignParts(description);

  // Procesador: el del título; la descripción completa un título que sólo dice la familia.
  const wantsCpu = machine || kind === "cpu" || kind === "combo";
  if (wantsCpu) {
    const picked = pickCpu(readCpu(ownTitle), description ? readCpu(ownDescription) : null);
    if (picked) specs.cpu = { ...picked.cpu, basis: picked.basis };
    // La foto pone el procesador que el texto no nombra, o el modelo de uno que sólo dice la familia
    // («i5» en el título, «i5-10400» en la captura). Si nombran familias distintas manda el texto.
    if (photo?.cpu && (!specs.cpu || (!specs.cpu.slug && !!photo.cpu.slug && photo.cpu.family === specs.cpu.family))) {
      specs.cpu = { ...photo.cpu, basis: "photo" };
      fromPhotos.push("cpu");
    }
  }

  // Placa de video.
  const wantsGpu = machine || kind === "gpu" || kind === "combo";
  if (wantsGpu) {
    const fromTitle = readGpu(ownTitle, notebookish);
    // En una placa suelta la descripción habla de muchas («sirve igual que una 3060»): sólo si el título no dice cuál es.
    const fromDescription = description && !(kind === "gpu" && fromTitle?.model) ? readGpu(ownDescription, notebookish) : null;
    const found = pickGpu(fromTitle, fromDescription);
    const picked = found && !found.gpu.integrated && kind !== "gpu" && cardIsGone(both) ? null : found;
    const pick = picked && { ...picked.gpu, basis: picked.basis as Basis };
    const seen = photo?.gpu ?? null;
    // Una placa dedicada leída en una foto le gana a «no dice» y a una integrada del texto.
    if (seen && !seen.integrated && (!pick || pick.integrated)) {
      specs.gpu = { ...seen, basis: "photo" };
      fromPhotos.push("gpu");
    } else if (pick) specs.gpu = pick;
    else if (seen) {
      // Una integrada en la foto no prueba que no haya dedicada (dxdiag muestra una por pestaña):
      // vale lo mismo que deducirla del procesador.
      specs.gpu = { ...seen, basis: "photo", inferred: true };
      fromPhotos.push("gpu");
    } else if (machine) {
      // La integrada del procesador existe; si además hay una dedicada que el aviso no nombra, no se
      // sabe: `inferred` hace que el catálogo publique `gpuDedicated: null` y no `false`.
      const integrated = integratedFor(specs.cpu);
      if (integrated) specs.gpu = { ...integrated, basis: specs.cpu!.basis, inferred: true };
    }
    // En una placa suelta la memoria es parte de lo que se vende: si el aviso no la dice, no se supone.
    if (specs.gpu && machine) specs.gpu = withFactoryVram(specs.gpu);
    else if (specs.gpu && kind === "gpu" && specs.gpu.basis === "title") specs.gpu = withTitleVram(specs.gpu, title);
  }

  // RAM y discos, sobre el texto sin la placa de video.
  const cleanTitle = withoutCards(input.mlCategory ? title : withoutWanted(title));
  const cleanDescription = withoutCards(description);
  if (machine || kind === "ram" || kind === "combo") {
    // «RAM: 16 GB» en la descripción le gana a un «12gb» suelto del título, que suele ser de la placa.
    const fromTitle = readRam(cleanTitle);
    const fromDescription = readRam(cleanDescription);
    const ram = fromTitle && (fromTitle.labeled || !fromDescription?.labeled || !(GPU_WORD.test(title) || readGpu(title)?.slug)) ? fromTitle : fromDescription;
    if (ram) {
      specs.ramGb = ram.gb;
      specs.basis.ram = ram === fromTitle ? "title" : "description";
    } else if (photo?.ramGb) {
      specs.ramGb = photo.ramGb;
      specs.basis.ram = "photo";
      fromPhotos.push("ram");
    }
    // El tipo que dice la foto vale si habla de la misma memoria que quedó.
    const declared = readRamType(cleanTitle) ?? readRamType(cleanDescription) ?? (photo?.ramGb && photo.ramGb === specs.ramGb ? photo.ramType : null);
    if (declared) specs.ramType = declared;
    else if (specs.ramGb && kind === "desktop" && RAM_FROM_CPU(specs.cpu)) {
      specs.ramType = RAM_FROM_CPU(specs.cpu);
      specs.ramTypeInferred = true;
    }
  }
  if (machine || kind === "storage" || kind === "combo") {
    const read = machineDrives(cleanTitle, cleanDescription);
    if (read) {
      specs.storage = kind === "storage" ? looseDrive(read.drives, title) : read.drives;
      specs.basis.storage = read.basis;
    } else if (photo?.storage.length) {
      specs.storage = dedupeDrives(photo.storage);
      specs.basis.storage = "photo";
      fromPhotos.push("storage");
    }
  }

  if (kind === "desktop" || kind === "psu" || kind === "combo") {
    const watts = readPsuWatts(title, kind === "psu") ?? readPsuWatts(description, kind === "psu");
    if (watts) {
      specs.psuWatts = watts;
      specs.basis.psu = readPsuWatts(title, kind === "psu") ? "title" : "description";
    } else if (kind === "desktop" && photo?.psuWatts) {
      specs.psuWatts = photo.psuWatts;
      specs.basis.psu = "photo";
      fromPhotos.push("psu");
    }
  }
  if (kind === "desktop" || kind === "motherboard" || kind === "combo") {
    const chipset = chipsetOf(title) ?? chipsetOf(description);
    if (chipset) {
      specs.chipset = chipset;
      specs.basis.chipset = chipsetOf(title) ? "title" : "description";
    } else if (kind === "desktop" && photo?.chipset) {
      specs.chipset = photo.chipset;
      specs.basis.chipset = "photo";
      fromPhotos.push("chipset");
    }
  }
  if (kind === "notebook" || kind === "all-in-one") {
    const inches = readScreenInches(title, kind) ?? readScreenInches(description, kind);
    if (inches) {
      specs.screenInches = inches;
      specs.basis.screen = readScreenInches(title, kind) ? "title" : "description";
    } else if (photo?.screenInches) {
      specs.screenInches = photo.screenInches;
      specs.basis.screen = "photo";
      fromPhotos.push("screen");
    }
  }
  if (kind === "desktop") specs.includes = readIncludes(both);
  specs.faults = uniq(readFaults(both, title));
  if (photo && fromPhotos.length) specs.photoRead = { fields: fromPhotos, photo: mainPhoto(fromPhotos, photo.photos) };
  return specs;
}

/** La foto que sostiene más de los campos que se usaron: la que la ficha invita a mirar. */
function mainPhoto(fields: readonly PhotoSpecField[], photos: PhotoSpecs["photos"]): string | null {
  const votes = new Map<string, number>();
  for (const field of fields) {
    const name = photos[field];
    if (name) votes.set(name, (votes.get(name) ?? 0) + 1);
  }
  return [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Cuántos datos se leyeron: ordena «los más completos». */
export function specCount(specs: ComputerSpecs): number {
  return [specs.cpu, specs.gpu, specs.ramGb, specs.storage.length ? 1 : null, specs.psuWatts, specs.chipset, specs.screenInches].filter((value) => value !== null && value !== undefined).length;
}

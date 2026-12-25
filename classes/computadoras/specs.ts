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
import { exactCpu, readCpu } from "./cpu";
import { integratedFor, readGpu } from "./gpu";
import { withoutForeignParts } from "./mentions";
import { readNotebookLine } from "./notebook";
import { norm, num, uniq } from "./text";
import type { Basis, ComputerKind, ComputerSpecs, Condition, Drive, DriveType, Fault, PhotoSpecField, PhotoSpecs, RamType } from "./types";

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
// Tipo de aviso

const ML_KIND: Record<string, ComputerKind | "reject"> = {
  MLU1649: "desktop",
  MLU1652: "notebook",
  MLU407379: "mini-pc",
  MLU443594: "all-in-one",
  MLU1693: "cpu",
  MLU1658: "gpu",
  MLU1694: "ram",
  MLU3582: "ram",
  MLU1672: "storage",
  MLU430802: "storage",
  MLU39130: "storage",
  MLU1692: "motherboard",
  MLU1695: "psu",
};

// Sin «portátil»: «PC de torre … por una CONSOLA PORTÁTIL» (Facebook, 23/11/2026).
const NOTEBOOK = /\b(notebooks?|laptops?|macbook|mac\s*book|mc\s*book|mackbook|ultrabook|chromebook|netbook|thinkpad|ideapad|vivobook|zenbook|elitebook|probook|latitude|surface\s*(?:laptop|pro|book)|zephyrus|rog\s*(?:strix\s*g\d|flow)|tuf\s*(?:gaming\s*)?f[ax]\d|nitro\s*(?:5|v\d*|an\d+)|predator\s*helios|legion\s*(?:5|7|pro|slim)|\bloq\b|katana|thin\s*gf|gf6\d|omen\s*1[567]|victus|galaxy\s*book|matebook|expertbook|travelmate|stream\s*1[14]|aspire\s*[357]\b|swift\s*[gx135]|yoga\s*(?:slim|\d)|xps\s*1[3-7])\b/;
const AIO_WORD = /\b(all\s*-?\s*in\s*-?\s*one|todo\s*en\s*uno|aio|imac)\b/;
// «Pioneer DJ XDJ-RX All-in-One», «Impresora all in one»: la frase también es de otros rubros.
const AIO = { test: (text: string): boolean => AIO_WORD.test(text) && !/\b(dj|pioneer|impresora|multifuncion|mixer|controlador|parlante|amplificador|consola)\b/.test(text) };
const MINI = /\b(mini\s*-?\s*pc|minipc|nuc\d*|mac\s*mini|mac\s*studio|micro\s*pc|thin\s*client|tiny)\b/;
const DESKTOP = /\b(pc|pcs|computadora|computadoras|computador|ordenador|torre|equipo|desktop|workstation|optiplex|thinkcentre|elitedesk|prodesk|vostro|setup|sobremesa)\b/;

const GPU_WORD = /\b(placa\s*de\s*video|placa\s*grafica|tarjeta\s*(?:de\s*)?(?:video|grafica)|grafica|gpu|aceleradora)\b/;
const CPU_WORD = /\b(procesador|microprocesador|micro\s*procesador)\b/;
const RAM_WORD = /\b(memoria\s*ram|memorias?\s*ram|memoria|memorias|ram|sodimm|so-dimm|udimm|dimm)\b/;
const STORAGE_WORD = /\b(ssd|nvme|disco\s*(?:duro|solido|rigido|externo|interno)?|hdd|m\.?2)\b/;
const MOBO_WORD = /\b(mother\s*board|motherboard|mother|motherboards|placa\s*madre|tarjeta\s*madre|placa\s*base|board)\b/;
const PSU_WORD = /\b(fuente(?:\s*de\s*(?:poder|alimentacion))?|psu)\b/;

/** Lo que no es este directorio, aunque Marketplace lo traiga en las mismas búsquedas. */
const NOT_COMPUTER = /\b(smart\s*tv|televisor|television|tv|tele|playstation|ps[2-5]|play\s*[2-5]|xbox|nintendo|switch|consola|celular|iphone|ipone|ipad|tablet|redmi\s*pad|galaxy\s*tab|impresora|proyector|parlantes?|silla|camara|drone|smartwatch|reloj|router|modem|heladera|lavarropas)\b/;
/** Un accesorio que nombra la computadora a la que va («Cargador Laptop Toshiba»). */
const ACCESSORY_LEAD = /^(?:vendo\s+|se\s+vende\s+)?(mesa|escritorio|mueble|silla|sillon|rack|parlantes?|auricular|microfono|impresora|mousepad|caja\s+de|cargador|cargadores|bateria|baterias|pantalla|display|teclado|teclados|mouse|carcasa|bisagras?|cooler|disipador|ventilador|fan|fans|cables?|adaptador|hub|soporte|base|funda|mochila|bolso|maletin|webcam|auriculares|monitor|monitores|gabinete|gabinetes|joystick|control|pad|alfombrilla|kit\s*de\s*limpieza|lector|grabadora|lectora)\b/;
const ACCESSORY_FOR = /\b(funda|mochila|bolso|maletin|cargador|bateria|pantalla|display|teclado|bisagras?|carcasa|soporte|cooler|protector|repuestos?)\s+(?:de\s+|para\s+)?(?:notebooks?|laptops?|macbook)\b/;
const PART_LEAD = /^(?:vendo\s+|se\s+vende\s+)?(?:\d+\s+)?(memorias?|ram|discos?|ssd|hdd|nvme|placa\s*de\s*video|tarjeta\s*(?:de\s*)?(?:video|grafica)|grafica|procesador|microprocesador|fuente|mother\w*|placa\s*madre)\b/;
const MACHINE_LEAD = /^(?:vendo\s+|oferta\s+|kit\s+|combo\s+)?(?:pc|computadora|computador|notebook|laptop|torre|equipo|macbook|imac|mini\s*pc)\b/;
// «Torre funcionando, 3 notebook y 2 mini PC para repuesto», «Variedad de notebook»: muchos equipos
// por un precio que no es de ninguno.
const MULTI = /\bdesde\s*(?:\$|u\$?s|usd|\d)|\bmodelos?\s+disponibles\b|\bvarios\s+modelos\b|\bstock\b|\bpor\s+partes\b|\blote\b|\bcompro\b|\bbusco\b|\bvariedad\b|\b(?:[2-9]|dos|tres|cuatro|cinco|varias|varios)\s+(?:notebooks?|laptops?|pcs?|computadoras?|torres?|mini\s*pcs?)\b/;

// «Vital 125 … vendo o permuto x PC gamer», «Kayak … o permuto por notebook gamer», «PC gamer permuto
// por laptop»: lo que el vendedor QUIERE recibir no es lo que vende. La frase se saca antes de
// clasificar (24/11/2026: una moto, un kayak y una bicicleta publicados como computadoras, y siete
// PC de escritorio como notebooks). «Permuto PC gamer por PS5» no cambia: ahí la PC es lo ofrecido.
const SWAP_CLAUSE = /\b(?:permut\w*|cambio|canjeo?)\s*(?:x|por)\s+([^,.(|/]*)/g;
/** Lo pedido a cambio ES de computación: toda la frase es lo que se quiere, no lo que se vende. */
const WANTED_COMPUTER = /^(?:una?\s+|algun[ao]?\s+|otr[ao]\s+)?(?:pcs?|computadoras?|compu|notebooks?|laptops?|macbook|torre|equipo|componentes|partes|piezas|placa|tarjeta|grafica|procesador|mother|memoria|ram|monitor)\b/;
/** «Permuto por PS5 y plata NOTEBOOK GAMER RTX 4060»: después de lo pedido vuelve lo que se vende. */
const SOLD_AFTER = /\b(?:pc|computadora|notebook|laptop|macbook|imac|torre)\b/;
const withoutWanted = (text: string): string =>
  text.replace(SWAP_CLAUSE, (_match, clause: string) => {
    if (WANTED_COMPUTER.test(clause)) return " ";
    const sold = SOLD_AFTER.exec(clause);
    return sold ? ` ${clause.slice(sold.index)}` : " ";
  });

export function classifyKind(title: string, description: string, mlCategory?: string | null, fbAttributes?: Record<string, string> | null): { kind: ComputerKind | null; reject: string | null } {
  const t = mlCategory ? title : withoutWanted(title);
  const machineWords = NOTEBOOK.test(t) || AIO.test(t) || MINI.test(t) || DESKTOP.test(t);

  if (MULTI.test(t)) return { kind: null, reject: "multi" };
  if (/^(compro|busco)\b/.test(t)) return { kind: null, reject: "compra" };
  // «Combo … + Funda Notebook 15.6», «Repuestos Notebook Olidata X300c»: el accesorio nombra la
  // máquina a la que va. También en las categorías de ML, donde se publican como notebooks. Un título
  // que además declara procesador o memoria es la máquina con su accesorio.
  // «Notebook Acer Aspire 3620 - Carcasa Y Partes»: el despiece de una máquina tampoco es la máquina.
  if ((ACCESSORY_FOR.test(t) || /^repuestos?\b/.test(t) || /\b(carcasa\s+y\s+partes|despiece|desarme|en\s+partes)\b/.test(t)) && !/\b\d{1,3}\s*gb\b/.test(t) && !readCpu(t)) return { kind: null, reject: "accesorio" };

  if (mlCategory) {
    const mapped = ML_KIND[mlCategory];
    if (!mapped || mapped === "reject") return { kind: null, reject: "categoria" };
    if (mapped === "desktop") {
      if (NOTEBOOK.test(t) && !/\b(torre|gabinete)\b/.test(t)) return { kind: "notebook", reject: null };
      if (AIO.test(t)) return { kind: "all-in-one", reject: null };
      if (MINI.test(t)) return { kind: "mini-pc", reject: null };
      if (/^(?:vendo\s+)?monitor(es)?\b/.test(t)) return { kind: null, reject: "monitor" };
      return { kind: "desktop", reject: null };
    }
    if (mapped === "all-in-one" && MINI.test(t)) return { kind: "mini-pc", reject: null };
    if (["cpu", "gpu", "ram", "storage", "motherboard", "psu"].includes(mapped)) {
      // «Memoria Ram 16gb Ddr4 … Para Pc» es una pieza: la categoría manda salvo que el título
      // ABRA con una máquina («Pc Gamer …» publicado en Procesadores).
      if (MACHINE_LEAD.test(t)) return { kind: null, reject: "pc-en-categoria-de-pieza" };
      if ((mapped === "motherboard" || mapped === "cpu") && exactCpu(t) && chipsetOf(t)) return { kind: "combo", reject: null };
      return { kind: mapped as ComputerKind, reject: null };
    }
    return { kind: mapped as ComputerKind, reject: null };
  }

  // Facebook: sólo palabras. La ficha decide únicamente cuando el título no dice nada.
  if (ACCESSORY_LEAD.test(t) && !(/^gabinete/.test(t) && (exactCpu(t) || /\b\d{1,2}\s*gb\b/.test(t)))) {
    return { kind: null, reject: "accesorio" };
  }
  // La pieza que ABRE el título es lo que se vende, aunque después nombre la máquina a la que va:
  // «Memoria notebook 8gb ddr4», «Disco Duro Interno Toshiba 1TB 2.5" SATA (Notebook / PS4 / PC)»,
  // «motherboard pc y notebook», «Fuente para computadora» (publicadas como notebooks el 24/11/2026).
  const partLead = PART_LEAD.exec(t)?.[1];
  if (partLead) {
    if (readCpu(t) && chipsetOf(t)) return { kind: "combo", reject: null };
    if (/memoria|ram/.test(partLead)) return /\d\s*(?:gb|g\b)|ddr\s*[345]/.test(t) ? { kind: "ram", reject: null } : { kind: null, reject: "sin-identidad" };
    if (/disco|ssd|hdd|nvme/.test(partLead)) return /\d\s*(?:gb|tb|tera)|ssd|hdd|nvme|sata/.test(t) ? { kind: "storage", reject: null } : { kind: null, reject: "sin-identidad" };
    return { kind: /fuente/.test(partLead) ? "psu" : /procesador/.test(partLead) ? "cpu" : /mother|madre/.test(partLead) ? "motherboard" : "gpu", reject: null };
  }
  if (/\bpara\s+(?:notebook|laptop|pc|computadora|macbook|mac)\b/.test(t) && !machineWordsBefore(t)) return { kind: null, reject: "accesorio" };
  if (NOT_COMPUTER.test(t) && !(NOTEBOOK.test(t) || /\b(pc|computadora|torre|cpu)\b/.test(t))) return { kind: null, reject: "otro-producto" };
  if (/\b\d{2,3}\s*hz\b/.test(t) && !machineWords && !readGpu(t)?.slug) return { kind: null, reject: "monitor" };

  if (NOTEBOOK.test(t) || (fbAttributes?.["Laptop Type"] && !DESKTOP.test(t))) return { kind: "notebook", reject: null };
  if (AIO.test(t)) return { kind: "all-in-one", reject: null };
  if (MINI.test(t)) return { kind: "mini-pc", reject: null };
  // «Partes de Computadora», «Componentes de pc de entrada»: piezas sueltas vendidas juntas.
  if (/\bcombo\b|\b(?:partes|componentes)\b/.test(t) && !DESKTOP.test(t.replace(/\b(?:partes|componentes)\s*de\s*(?:una\s*)?(?:pc|computadora)\b/, ""))) {
    return { kind: "combo", reject: null };
  }
  if (DESKTOP.test(t) || /\bcpu\b/.test(t) && /\b\d{1,2}\s*(?:gb|g)\b|\bram\b|\bssd\b|\bhdd\b/.test(t)) return { kind: "desktop", reject: null };

  const gpu = readGpu(t);
  const cpu = readCpu(t);
  if (GPU_WORD.test(t) || (gpu?.slug && !cpu)) return gpu?.slug || GPU_WORD.test(t) ? { kind: "gpu", reject: null } : { kind: null, reject: "sin-identidad" };
  if (cpu && chipsetOf(t)) return { kind: "combo", reject: null };
  if (MOBO_WORD.test(t) || (chipsetOf(t) && !cpu)) return { kind: "motherboard", reject: null };
  if (CPU_WORD.test(t) || (cpu?.slug && !RAM_WORD.test(t))) return cpu ? { kind: "cpu", reject: null } : { kind: null, reject: "sin-identidad" };
  if (cpu && gpu?.slug) return { kind: "desktop", reject: null };
  if (PSU_WORD.test(t)) return { kind: "psu", reject: null };
  if (RAM_WORD.test(t) && /\d{1,2}\s*(?:gb|g)\b/.test(t)) return { kind: "ram", reject: null };
  if (STORAGE_WORD.test(t) && /\d\s*(?:gb|tb|tera)/.test(t)) return { kind: "storage", reject: null };
  if (/\bgamer\b/.test(t) && (cpu || gpu)) return { kind: "desktop", reject: null };

  // Título sin nada («Vendo», «Pc»): la ficha.
  if (description) {
    const d = withoutWanted(description);
    if (MULTI.test(d.slice(0, 200))) return { kind: null, reject: "multi" };
    if (NOTEBOOK.test(d.slice(0, 160))) return { kind: "notebook", reject: null };
    if (/\b(pc|computadora|torre|equipo)\b/.test(d.slice(0, 160)) && (readCpu(d) || readGpu(d))) return { kind: "desktop", reject: null };
  }
  return { kind: null, reject: "no-computadora" };
}

const machineWordsBefore = (t: string): boolean => {
  const cut = t.search(/\bpara\s+(?:notebook|laptop|pc|computadora|macbook|mac)\b/);
  const head = cut > 0 ? t.slice(0, cut) : "";
  return NOTEBOOK.test(head) || DESKTOP.test(head);
};

// ---------------------------------------------------------------------------------------------
// Chipset

const CHIPSETS = "a320|a520|a620|b350|b450|b550|b650e|b650|b840|b850|x370|x470|x570|x670e|x670|x870e|x870|h61|h81|h110|h310c|h310|h410|h510|h610|h810|b75|b85|b150|b250|b360|b365|b460|b560|b660|b760|b860|z77|z87|z97|z170|z270|z370|z390|z490|z590|z690|z790|z890|h55|h67|h77|h87|h97|h170|h270|h370|h470|h570|h670|h770|q170|q270|q370|x99|x299";
const CHIPSET = new RegExp(`(?<![a-z0-9])(${CHIPSETS})(?:m|-[a-z]+)?(?![0-9])`);

export function chipsetOf(text: string): string | null {
  const match = CHIPSET.exec(text);
  return match ? match[1]!.replace(/c$/, "").replace(/e$/, "") : null;
}

const CHIPSET_SOCKET: Array<[RegExp, string]> = [
  [/^(a320|a520|b350|b450|b550|x370|x470|x570)$/, "AM4"],
  [/^(a620|b650|b840|b850|x670|x870)$/, "AM5"],
  [/^(h61|h67|h77|b75|z77)$/, "LGA1155"],
  [/^(h81|h87|h97|b85|z87|z97)$/, "LGA1150"],
  [/^(h110|b150|h170|z170|q170|b250|h270|z270|q270|h310|b360|b365|h370|z370|z390|q370)$/, "LGA1151"],
  [/^(h410|b460|h470|z490|h510|b560|h570|z590)$/, "LGA1200"],
  [/^(h610|b660|h670|z690|b760|h770|z790)$/, "LGA1700"],
  [/^(h810|b860|z890)$/, "LGA1851"],
];

export function socketOfChipset(chipset: string | null): string | null {
  if (!chipset) return null;
  return CHIPSET_SOCKET.find(([pattern]) => pattern.test(chipset))?.[1] ?? null;
}

// ---------------------------------------------------------------------------------------------
// Blanqueo: lo que ya se leyó como placa de video no puede volver a leerse como RAM o disco

// La VRAM pegada al modelo se blanquea con él, salvo que el número siga con «ram»/«ddr4»: «Rtx 3070
// 16gb Ram» son 16 GB de RAM, no de video (medido en ML el 23/11/2026).
const NOT_SYSTEM_RAM = "(?!\\s*(?:de\\s*)?(?:ram|ddr|memoria(?!\\s*de\\s*video)))";
const GPU_SPAN = new RegExp(
  `(?<![a-z])(?:rtx|gtx|gt|rx|arc|quadro|mx|nvidia|geforce)\\s*-?\\s*[a-z]?\\d{3,4}\\s*(?:ti|super|xtx|xt|gre|s)?(?:\\s*(?:oc|edition|strix|ventus|eagle|windforce|dual|gaming|twin|x2|2x|3x|trio|aorus|tuf|phoenix|pulse|nitro\\+?)\\b)*\\s*(?:de\\s*)?(?:\\d{1,2}\\s*(?:gb|g)\\b${NOT_SYSTEM_RAM}(?:\\s*(?:de\\s*)?(?:g?ddr\\d|vram|de\\s*vram|de\\s*memoria\\s*de\\s*video))?)?|(?<![0-9])\\d{4}\\s*(?:ti|super)?\\s*(?:rtx|gtx)(?![a-z])`,
  "g"
);
const VRAM_SPAN = /\b\d{1,2}\s*(?:gb|g)\s*(?:de\s*)?(?:vram|gddr\d|de\s*video|de\s*memoria\s*de\s*video)\b/g;

/** Lo leído se cambia por `#`: ningún `\s*` lo cruza, así dos piezas no se pegan a través del hueco. */
const blank = (text: string, pattern: RegExp): string => text.replace(pattern, (m) => "#".repeat(m.length));

// ---------------------------------------------------------------------------------------------
// RAM

// Sin 1: «1 Ram 4gb ddr3» es UNA memoria de 4 GB.
const RAM_SIZES = new Set([2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 32, 36, 40, 48, 64, 96, 128, 192, 256]);
const UNITLESS_RAM = new Set([2, 4, 6, 8, 12, 16, 24, 32, 64]);
const NEAR_STORAGE = /(ssd|hdd|nvme|m\.?2|emmc|disco|almacenamiento|rom|storage|sata)/;

export function readRam(text: string): { gb: number; span: [number, number] } | null {
  const tries: RegExp[] = [
    /(?<![0-9])(\d)\s*x\s*(\d{1,2})\s*(?:gb|g)(?![a-z0-9])/,
    /(?<![0-9.,x])(\d{1,3})\s*(?:gb|g|gigas?)?\s*(?:de\s*)?(?:memoria\s*)?(?:ram\b|lpddr\s*[345]x?|d{2,3}r\s*[345])/,
    /(?:\bram|memoria(?:\s*ram)?)\s*(?:instalada\s*)?(?:d{2,3}r\s*[345]\s*)?:?\s*(?:de\s*)?(\d{1,3})\s*(?:gb|g)?(?![0-9])/,
  ];
  for (const [index, pattern] of tries.entries()) {
    const match = pattern.exec(text);
    if (!match) continue;
    const gb = index === 0 ? Number(match[1]) * Number(match[2]) : Number(match[1]);
    // «ram 4 emmc» sin unidad vale; «ram 1tdisk» no: sin unidad, sólo los tamaños de siempre.
    const unitless = index === 2 && !/\d\s*(?:gb|g)$/.test(match[0]);
    if (unitless ? UNITLESS_RAM.has(gb) : RAM_SIZES.has(gb)) return { gb, span: [match.index, match.index + match[0].length] };
  }
  // Sin rótulo: «32gb» suelto es RAM si es un tamaño de RAM y la palabra que lo sigue (o lo precede)
  // no es de disco. «32gb 1tb ssd»: el ssd es del 1tb, no del 32.
  for (const match of text.matchAll(/(?<![0-9.,x])(\d{1,3})\s*(?:gb|g)(?![a-z0-9])/g)) {
    const gb = Number(match[1]);
    if (!RAM_SIZES.has(gb) || gb > 128) continue;
    const before = text.slice(Math.max(0, match.index! - 16), match.index!);
    const after = text.slice(match.index! + match[0].length, match.index! + match[0].length + 16);
    if (new RegExp(`^\\s*(?:de\\s*)?${NEAR_STORAGE.source}`).test(after) || /(ssd|hdd|nvme|m\.?2|emmc|disco|almacenamiento|rom)\s*(?:de\s*|:\s*)?$/.test(before)) continue;
    return { gb, span: [match.index!, match.index! + match[0].length] };
  }
  return null;
}

export function readRamType(text: string): RamType | null {
  const match = /(?<![a-z])(?:lp)?d{2,3}r\s*([345])(?![0-9])/.exec(text);
  return match ? (`ddr${match[1]}` as RamType) : null;
}

// ---------------------------------------------------------------------------------------------
// Discos

const driveTypeOf = (word: string, context: string): DriveType => {
  if (/nvme|m\.?2|nv\d/.test(word) || /nvme/.test(context)) return "nvme";
  if (/ssd|solido/.test(word)) return "ssd";
  if (/hdd|duro|rigido|mecanico/.test(word)) return "hdd";
  if (/emmc/.test(word)) return "emmc";
  return "unknown";
};

function capacityGb(raw: string, unit: string | undefined, type: DriveType): number | null {
  const value = num(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  // Un terabyte se escribe con su unidad: «disco 1» sin unidad no se adivina (medido: «Vega 11 …
  // Ssd» se leía 11 TB).
  const tb = !!unit && /^(tb|t|tera|teras|terabytes?)$/.test(unit);
  const written = tb ? Math.round(value * 1000) : Math.round(value);
  // «1TB … HS-SSD-FUTURE 1024G» es el mismo disco escrito dos veces: 1024 GB es 1 TB.
  const gb = written >= 1024 && written % 1024 === 0 ? (written / 1024) * 1000 : written;
  if (type === "emmc" ? gb < 16 || gb > 512 : gb < 64 || gb > 16_000) return null;
  return gb;
}

const STORAGE_UNIT = "(gb|g|tb|t|tera|teras|terabytes?|gigas?)";
// Número primero: «480ssd», «512gb ssd», «1tb nvme», «500 de disco», «1.5 tb ssd». Sin `g` suelta
// como unidad («3200g» es un Ryzen) y, sin unidad, el número tiene que estar pegado a la palabra.
const NUMBER_FIRST = /(?<![0-9.,x])(\d{1,4}(?:[.,]\d{1,2})?)(\s*(?:gb|tb|t|tera|teras|terabytes?|gigas?)\s*|\s?)(?:de\s*)?(?:disco\s*)?(ssd|nvme|m\.?2|hdd|emmc|disco\s*(?:duro|solido|rigido|mecanico)?|sata|solido|de\s*almacenamiento|almacenamiento)(?![a-z])/g;
// Palabra primero: «ssd 240gb», «hdd 1tb», «disco: hdd 1tb», «almacenamiento: m.2 nv3 1tb».
//
// Entre la palabra y la capacidad va lo que el vendedor quiera escribir del disco: el bus («nvme
// m.2 pcie gen 4») y hasta tres palabras de marca o modelo («hiksemi wave», «kingston a400», «wd
// blue sn570»). Una lista cerrada de marcas dejaba afuera cualquier otra: «SSD NVMe M.2 HIKSEMI
// WAVE 1 TB + HDD 1 TB» se leía como un solo disco rígido (3/12/2026). Una palabra de otra pieza
// («ssd y 8gb ram», «hdd placa 4gb») o una conjunción corta el disco: la capacidad que sigue es
// de otra cosa.
const DRIVE_BUS = "(?:nvme|m\\.?2|ssd|hdd|sata|nv\\d|interno|solido|pcie|gen\\s*\\d)";
const NOT_A_DRIVE_WORD =
  "(?:y|e|o|u|con|mas|and|ademas|tambien|ram|memorias?|ddr\\d?|placas?|video|graficas?|gpu|rtx|gtx|rx|fuente|procesador|cpu|ryzen|intel|core|i[3579]|monitor|pantalla|gb|tb|de|para|incluye|precio|usd|us)(?![a-z0-9])";
// Un punto sólo dentro de la palabra («m.2», «2.5»): «ssd crucial. 1 tb de almacenamiento» es otra frase.
const DRIVE_MODEL = `(?!${NOT_A_DRIVE_WORD})[a-z][a-z0-9+-]{0,14}(?:\\.[a-z0-9+-]{1,6})?`;
const WORD_FIRST = new RegExp(`(ssd|nvme|m\\.?2|hdd|emmc|disco\\s*(?:duro|solido|rigido|mecanico|ssd|hdd)?|almacenamiento)\\s*(?:de\\s*|:\\s*|-\\s*)?(?:${DRIVE_BUS}\\s*)*((?:${DRIVE_MODEL}\\s+){0,3})(?:${DRIVE_BUS}\\s*)*(\\d{1,4}(?:[.,]\\d{1,2})?)\\s*${STORAGE_UNIT}?(?![a-z0-9])`, "g");

type DriveAt = Drive & { at: number };

function storagePass(text: string, order: "number-first" | "word-first"): DriveAt[] {
  const drives: DriveAt[] = [];
  const taken: Array<[number, number]> = [];
  const free = (start: number, end: number): boolean => !taken.some(([a, b]) => start < b && end > a);
  const push = (type: DriveType, gb: number | null, start: number, end: number): void => {
    if (!gb || !free(start, end)) return;
    taken.push([start, end]);
    drives.push({ type, gb, at: start });
  };
  const numberFirst = (): void => {
    for (const match of text.matchAll(NUMBER_FIRST)) {
      const word = match[3]!;
      const type = driveTypeOf(word, text.slice(match.index!, match.index! + match[0].length + 8));
      const unit = match[2]!.trim().replace(/^gigas?$/, "gb") || undefined;
      if (!unit && !/ssd|nvme|hdd|m\.?2|emmc|disco|almacenamiento/.test(word)) continue;
      push(type === "unknown" && /sata/.test(word) ? "ssd" : type, capacityGb(match[1]!, unit, type), match.index!, match.index! + match[0].length);
    }
  };
  const wordFirst = (): void => {
    for (const match of text.matchAll(WORD_FIRST)) {
      const segment = match[0];
      const type = driveTypeOf(segment, segment);
      const unit = match[4]?.replace(/^gigas?$/, "gb");
      // «Macbook Air M2 2022»: el chip y el año, no un disco. Sin unidad, un año no es una
      // capacidad, y «m2» suelto sin unidad tampoco. Después de una marca o un modelo, un número
      // sin unidad es el modelo: «Legend 710», «Micron 5300», «Kioxia M.2 2230», «Samsung 860 evo».
      const value = num(match[3]!);
      if (!unit && ((value >= 1990 && value <= 2035) || /^m\.?2/.test(match[1]!) || match[2]!.trim())) continue;
      push(type, capacityGb(match[3]!, unit, type), match.index!, match.index! + match[0].length);
    }
  };
  if (order === "number-first") {
    numberFirst();
    wordFirst();
  } else {
    wordFirst();
    numberFirst();
  }
  // Con unidad y sin palabra: «1tb», «2tb+512gb», «500gb» (≥ 120 GB, que no es RAM).
  for (const match of text.matchAll(/(?<![0-9.,x])(\d{1,4}(?:[.,]\d{1,2})?)\s*(gb|tb|tera|teras)(?![a-z0-9])/g)) {
    const unit = match[2]!;
    const gb = capacityGb(match[1]!, unit, "unknown");
    if (!gb || (unit === "gb" && gb < 120)) continue;
    push("unknown", gb, match.index!, match.index! + match[0].length);
  }
  return drives;
}

/**
 * Los discos que nombra el texto. «1tb Nvme 2tb Hdd» se lee número→palabra; «Almacenamiento ssd 256
 * gb / Ssd 240gb» palabra→número, y leído al revés le roba al segundo disco su palabra. Las dos
 * lecturas compiten y gana la que deja menos discos sin tipo (empate: número→palabra, la de los títulos).
 */
export function readStorage(text: string): Drive[] {
  const a = storagePass(text, "number-first");
  const b = storagePass(text, "word-first");
  const unknowns = (drives: DriveAt[]): number => drives.filter((drive) => drive.type === "unknown").length;
  const best = unknowns(b) < unknowns(a) ? b : a;
  return best.sort((x, y) => x.at - y.at).map(({ type, gb }) => ({ type, gb }));
}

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

/** Todo lo que dice un aviso. */
export function readComputerSpecs(input: SpecsInput): ComputerSpecs {
  // Marketplace a veces entrega el título con `+` por espacios («Computadora+para+respuesto+»).
  const title = norm(/\s/.test(input.title.trim()) ? input.title : input.title.replace(/\+/g, " "));
  const description = norm(input.description ?? "");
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
    const fromTitle = readCpu(ownTitle);
    const fromDescription = description ? readCpu(ownDescription) : null;
    if (fromTitle && (fromTitle.slug || !fromDescription?.slug || fromDescription.family !== fromTitle.family)) specs.cpu = { ...fromTitle, basis: "title" };
    else if (fromDescription) specs.cpu = { ...fromDescription, basis: "description" };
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
    const fromDescription = description && kind !== "gpu" ? readGpu(ownDescription, notebookish) : null;
    const pick = fromTitle && !(fromTitle.integrated && fromDescription && !fromDescription.integrated) ? { ...fromTitle, basis: "title" as Basis } : fromDescription ? { ...fromDescription, basis: "description" as Basis } : null;
    // El título nombra la placa y la descripción dice además su memoria: es la misma, con más datos.
    if (pick && pick.basis === "title" && !pick.vramGb && fromDescription?.vramGb && fromDescription.model === pick.model) Object.assign(pick, fromDescription);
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
  }

  // RAM y discos, sobre el texto sin la placa de video.
  const clean = (text: string): string => blank(blank(text, GPU_SPAN), VRAM_SPAN);
  const cleanTitle = clean(title);
  const cleanDescription = clean(description);
  if (machine || kind === "ram" || kind === "combo") {
    const fromTitle = readRam(cleanTitle);
    const fromDescription = fromTitle ? null : readRam(cleanDescription);
    const ram = fromTitle ?? fromDescription;
    if (ram) {
      specs.ramGb = ram.gb;
      specs.basis.ram = fromTitle ? "title" : "description";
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
    const withoutRam = (text: string): string => {
      const ram = readRam(text);
      return ram ? text.slice(0, ram.span[0]) + "#".repeat(ram.span[1] - ram.span[0]) + text.slice(ram.span[1]) : text;
    };
    const fromTitle = readStorage(withoutRam(cleanTitle));
    const drives = fromTitle.length ? fromTitle : readStorage(withoutRam(cleanDescription));
    specs.storage = dedupeDrives(drives);
    if (specs.storage.length) specs.basis.storage = fromTitle.length ? "title" : "description";
    else if (photo?.storage.length) {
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

/** Un mismo disco nombrado dos veces («ssd 240gb» y «240 ssd») cuenta una vez. */
function dedupeDrives(drives: Drive[]): Drive[] {
  const out: Drive[] = [];
  for (const drive of drives) {
    const twin = out.find((other) => other.gb === drive.gb && (other.type === drive.type || other.type === "unknown" || drive.type === "unknown"));
    if (twin) {
      if (twin.type === "unknown") twin.type = drive.type;
      continue;
    }
    out.push({ ...drive });
  }
  return out.slice(0, 4);
}

/** Cuántos datos se leyeron: ordena «los más completos». */
export function specCount(specs: ComputerSpecs): number {
  return [specs.cpu, specs.gpu, specs.ramGb, specs.storage.length ? 1 : null, specs.psuWatts, specs.chipset, specs.screenInches].filter((value) => value !== null && value !== undefined).length;
}

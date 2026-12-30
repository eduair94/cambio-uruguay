// La RAM y los discos que declara un aviso, sobre `norm()`.
//
// Vivían en `specs.ts` como cuatro expresiones que tomaban el primer número parecido. La auditoría del
// catálogo entero (25/12/2026) encontró dos familias de error, y las dos salen de leer el número sin
// mirar qué es:
//  · «I7 16gb Ssd 512gb» dejaba la máquina sin RAM (el 16 «tocaba» la palabra ssd), «2x8 3200» y
//    «2 memorias de 8» se leían como 2 GB, y la VRAM del título le ganaba a la «RAM: 16 GB» rotulada
//    de la descripción;
//  · «1.5 TB en total», «141 GB de 477», «m.2 2280» o «ampliable hasta 4 TB» se publicaban como un
//    disco más.
// Por eso primero se unifica cómo se escribe una cantidad (`memoryText`), después se borran las que no
// son del equipo (`OPTIONAL`, `FREE_SPACE`) y recién ahí se lee, con un orden: lo rotulado le gana a lo
// suelto, y un disco sólo puede medir lo que miden los discos.
import { num } from "./text";
import type { Drive, DriveType, RamType } from "./types";

// ---------------------------------------------------------------------------------------------
// Las cantidades, escritas siempre igual

const WORD_NUMBER: Record<string, string> = { dos: "2", cuatro: "4", ocho: "8", doce: "12", dieciseis: "16" };
const DRIVE_WORD = "(?:ssd|hdd|nvme|m\\.?2|emmc|sata|disco|almacenamiento|solido|rom)";
const RAM_LABEL = "(?:rams?|memorias?|(?:lp)?d{2,3}r\\s*[2-5]|so-?dimm)";

const UNITS: ReadonlyArray<[RegExp, string | ((...match: string[]) => string)]> = [
  [/\b(dos|cuatro|ocho|doce|dieciseis)(?=\s*(?:gb|gigas?)\b)/g, (_all, word) => WORD_NUMBER[word!]!],
  [/\bmedio\s*(?:tb|terabyte|tera)\b/g, "500gb"],
  [/\b(?:un|una)\s*(?:tb|terabyte|tera)\b/g, "1tb"],
  [/\bmil\s*(?:gb|gigas?)\b/g, "1000gb"],
  // «8 giga bites», «32gbs». «GIGABYTE» entero es además una marca («H510 Gigabyte»): sólo tras un tamaño de memoria.
  [/(\d)\s*(?:gigas?\s*b[iy]tes|gigab[iy]tes|gigas?|gbs|gib)(?![a-z])/g, "$1gb"],
  [/(?<![a-z0-9.,])(4|8|12|16|32|64|120|128|240|250|256|480|500|512|1000)\s*(?:gigab[iy]te|giga\s*b[iy]te)(?![a-z])/g, "$1gb"],
  [/(\d)\s*(?:terabytes?|terab[iy]tes?|terras?|teras?|tbs|tib|(?:to|td)(?!\s*\d))(?![a-z0-9])/g, "$1tb"],
  [/(\d)\s*tera(?=hdd|ssd|nvme)/g, "$1tb "],
  [/(?<![a-z0-9.,/])([1-8](?:[.,]\d)?)\s*t(?![a-z0-9'])/g, "$1tb"],
  // «16,0 GB» y «3.00 GB» de la pantalla de Windows.
  [/(?<![0-9.,])(\d{1,3})[.,]0{1,2}(?=\s*(?:gb|tb|ddr))/g, "$1"],
  // Errores de tipeo de la unidad, sólo pegados a la palabra que dice qué se mide.
  [new RegExp(`(?<!\\d|(?<!ram)[a-z])(\\d{1,3})\\s*(?:gm|gr|grs|bg|gp|g|gv)(?=\\s*[/.,-]?\\s*(?:de?\\s*)?(?:${RAM_LABEL}|${DRIVE_WORD})(?![a-z]))`, "g"), "$1gb"],
  [/(\brams?[\s:/-]{0,3}\d{1,3})\s*(?:gm|gr|bg|g)(?![a-z0-9])/g, "$1gb"],
  [/(?<![0-9.,])(\d{1,2})\s*(?:gb?)?\s*rm(?![a-z0-9])/g, "$1gb ram"],
  // Una «g» sola es la unidad sólo en un tamaño de memoria: «3200g» es un Ryzen y «4g» una antena.
  [/(?<![a-wyz0-9.,])(8|12|16|24|32|64|120|128|160|180|240|250|256|320|480|500|512|640|960|1000|1024)\s*g(?![a-z0-9])/g, "$1gb"],
  // «16gbram», «500gbssd», «4gbr».
  [/(\d)\s*(gb|tb)r(?![a-z0-9])/g, "$1$2 ram"],
  [/(\d)\s*(gb|tb)(?=(?:de)?(?:ram|ssd|hdd|nvme|d{2,3}r\d|m\.?2|memoria|disco|rtx|gtx|rx\d))/g, "$1$2 "],
  // «sdd 240», «hd 500gb», «estado sólido», «memoria interna 256gb».
  [/\b(?:sdd|ssdd|sssd|solid\s*state|(?:disco\s*(?:de\s*)?)?estado\s*solido)\b/g, "ssd"],
  // «Disco duro sólido» es un SSD.
  [/\b(disco|unidad)\s+(?:duro|rigido)\s+(?=solido)/g, "$1 "],
  [/\bhd(?=\s*(?:de\s*|:\s*)?\d+(?:[.,]\d)?\s*(?:gb|tb))/g, "hdd"],
  [/\bmemorias?\s*(?:interna|rom|de\s*almacenamiento)\b/g, "almacenamiento"],
  [/\bmemorias?\s*(?=ssd|nvme|m\.?2|emmc)/g, ""],
];

/** Lo que se suma, se cambia o se admite no es lo que el equipo trae: «ampliable a 32 GB», «+ $2500 512gb». */
const AMOUNT = "(?:\\d{1,2}\\s*x\\s*)?\\d{1,4}(?:[.,]\\d)?\\s*(?:gb|tb)(?![a-z0-9])";
const TO_ADD = "(?:ampliar|aumentar|agregar|sumar|poner|colocar|subir|expandir|extender|actualizar|upgradear|llevar|anadir|instalar|cambiar|pasar)(?:l[aeo]s?|se)?(?![a-z])";
const OPTIONAL_LEAD =
  // «M1 Max 32GB» y «B450 Tomahawk Max» son nombres; «max. 32 GB» es el tope de la mother.
  "(?:hasta|maxim[oa]s?(?=\\s*(?:(?:de|soportad[oa]|compatible|admitid[oa]|ram|memoria|capacidad)\\s*)*:?\\s*\\d)|soporta|admite|sumandole|agregandole|poniendole|(?<!(?:m\\d|pro|a|tomahawk|mortar|plus)\\s)max(?![a-z-])\\.?(?=\\s*(?:de\\s*)?\\d)|" +
  "(?:ampli|expandi|expansi|actualiza|escala|extendi)[a-z]*bles?(?=\\s*(?:(?:la\\s*)?(?:ram|memoria|almacenamiento)\\s*)?(?:a|en)\\s*\\d)|" +
  `(?:(?:se\\s+)?(?:le\\s+)?(?:puede[ns]?|podes|podria[ns]?|posibilidad\\s+de|opcion\\s+(?:de|a)|recomiendo|queres|quieres|si\\s+quer\\w+)\\s+)${TO_ADD}|` +
  "opcional(?:es)?\\s*:?|opcion\\s+(?:de|a|con)|(?:por|\\+)\\s*(?:\\$|usd|u\\$s)\\s*\\d[\\d.]*(?:\\s*mas)?)";
/** Entre la frase y la cantidad, hasta 30 letras de la misma frase. */
const SAME_PHRASE = "(?:(?! y )[^.,:;/#+0-9]|\\.(?=\\d)|(?<=m\\.?)2|\\d(?=\\s*(?:mas|slots?|modulos?|bancos?)\\b)){0,30}?";
const OPTIONAL = new RegExp(`(?<![a-z0-9])${OPTIONAL_LEAD}${SAME_PHRASE}${AMOUNT}(?:\\s*(?:de\\s*|y\\s*|o\\s*|u\\s*|\\+\\s*)?(?:${RAM_LABEL}|${DRIVE_WORD}|en)?\\s*(?:y|o|u)\\s*(?:de\\s*)?${AMOUNT})*`, "g");
/** Lo que puede ir entre «se le puede agregar» y el disco que se agrega. */
const TO_THE_DRIVE = /^\s*(?:(?:un|otro|mas|el|al?|de|en|con|por|hasta|segundo)\s+)*$/;
/**
 * «4 GB RAM (se puede ampliar) / SSD 128 GB»: lo ampliable es la memoria y el disco es del equipo. Un
 * disco es opcional si es lo que se agrega («agregar un ssd de 1tb») o hasta dónde se lleva («a 1tb»).
 */
function isOptional(found: string): boolean {
  const lead = new RegExp(`^${OPTIONAL_LEAD}`).exec(found)![0];
  const between = found.slice(lead.length).split(/\d+(?:[.,]\d)?\s*(?:gb|tb)/)[0]!;
  const drive = new RegExp(`(?<![a-z])${DRIVE_WORD}(?![a-z])`).exec(between);
  if (!drive || /\b(?:a|hasta)\s*$/.test(between)) return true;
  const toDrive = between.slice(0, drive.index);
  if (/\b(?:a|hasta)\s+(?:un\s+)?$/.test(toDrive)) return true;
  return !/(?:ampli|aument|expand|extend|upgrade)\w*$/.test(lead) && TO_THE_DRIVE.test(toDrive);
}
/** «La mayoría de las que se venden son de 512 GB»: las de otros. */
const OF_OTHERS = new RegExp(`\\b(?:la\\s+mayoria\\s+de\\s+l[ao]s|l[ao]s\\s+(?:otr[ao]s|demas)\\s+que)\\b[^.;|]{0,80}?${AMOUNT}`, "g");
const OPTIONAL_AFTER = new RegExp(`${AMOUNT}\\s*(?:de\\s*)?(?:ram|ssd|hdd|nvme)?\\s*(?:max(?:im[oa])?(?=\\s*(?:[.,;/#-]|$))|opcional)`, "g");

/** «141 GB de 477 GB»: lo ocupado contra lo que mide. */
const USED_OF = /(?<![0-9.,])\d{1,3}(?:[.,]\d{1,2})?\s*gb(?=\s*(?:usad[oa]s?|ocupad[oa]s?|libres?|disponibles?)?\s*(?:de|\/)\s*(?:111|119|22[2-9]|23[2-9]|446|447|46[4-9]|47[4-7]|893|894|93[01]|95[34])\s*gb)/g;
const FREE_SPACE = /(?<![0-9.,])(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:gb|tb)\s*(?:de\s*(?:espacio|disco|almacenamiento|capacidad)\s*)?(?:libres?|disponibles?|usad[oa]s|ocupad[oa]s|escritos|de\s*datos)(?![a-z])/g;

const hide = (text: string): string => "#".repeat(text.length);

/**
 * El texto con las cantidades escritas de una sola forma («16 gigas», «16gm ram» → `16gb`; «1 tera» →
 * `1tb`) y sin las que no son del equipo. Volver a pasarlo no cambia nada.
 */
export function memoryText(text: string): string {
  let out = text;
  for (const [pattern, to] of UNITS) out = typeof to === "string" ? out.replace(pattern, to) : out.replace(pattern, to as (...args: string[]) => string);
  // «16384 MB» de dxdiag; «3500 MB/s» es la velocidad de un disco.
  out = out.replace(/(?<![0-9.,])(\d{4,6})\s*mb(?![a-z0-9]|\s*\/|\s*(?:por|x)\s*seg)/g, (all, raw: string) => {
    const gb = Number(raw) / 1024;
    return gb >= 3.9 && Math.abs(gb - Math.round(gb)) < 0.16 ? `${Math.round(gb)}gb` : all;
  });
  return out
    .replace(OPTIONAL, (found) => (isOptional(found) ? hide(found) : found))
    .replace(OF_OTHERS, hide)
    .replace(OPTIONAL_AFTER, hide)
    .replace(USED_OF, hide)
    .replace(FREE_SPACE, (all, raw: string, at: number, whole: string) => {
      // «512 GB (446 GB disponibles)»: el disco ya se dijo. «446 GB disponibles» solo es uno de 480.
      // Con otro disco nombrado en el medio son dos: «ssd 480gb y hdd 465 GB libres».
      const said = /(\d{3,4})\s*gb((?:(?!ssd|hdd|nvme|disco)[^;|]){0,40})$/.exec(whole.slice(0, at));
      return formattedSize(num(raw)) && !(said && Number(said[1]) >= num(raw)) ? all : hide(all);
    });
}

// ---------------------------------------------------------------------------------------------
// RAM

const RAM_SIZES = new Set([1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 64, 96, 128, 192, 256]);
/** Sin unidad, sólo los tamaños de siempre: «ram 4 emmc» vale, «ram 1tdisk» no. */
const UNITLESS_RAM = new Set([4, 6, 8, 12, 16, 20, 24, 32, 64]);
/** Un módulo: «2x8», «dos de 16». */
const MODULE_SIZES = new Set([1, 2, 4, 8, 16, 24, 32, 48, 64]);

const RAM_WORDS =
  "(?:kingston|hyper\\s*x|fury|beast|renegade|corsair|vengeance|lpx|dominator|xpg|adata|spectrix|gammix|crucial|ballistix|hiksemi|hikvision|patriot|viper|g\\.?\\s*skill|trident|ripjaws|team\\s*group|team|t-?\\s*force|delta|netac|lexar|samsung|hynix|micron|markvision|pny|geil|neo|rgb|pro|dual|channel|canal|doble|cl\\d{2}|udimm|gamer|total(?:es)?|unificada|marca|expandida|ampliada|servidor|notebook|laptop|pc|escritorio)";
const RAM_KIND = "(?:(?:lp)?d{2,3}r\\s*[2-5][lx]?x?|so-?dimm|dimm|sdram)";
const SPEED = "(?:a\\s*)?\\d{4}\\s*(?:mhz|mt\\s*\\/?\\s*s?)";

const RAM_AFTER = new RegExp(`(?<![0-9.,x])(\\d{1,3})\\s*(gb)?\\s*(?:[/.,-]\\s*(?=ddr))?(?:de?\\s+)?(?:memorias?\\s*(?:de\\s*)?)?(?:${RAM_WORDS}\\s*){0,3}(?:${SPEED}\\s*)?(?:rams?(?![a-z])|${RAM_KIND})`, "g");
const RAM_BEFORE = new RegExp(
  `(?<![a-z])(?:rams?|memorias?(?:\\s*(?:de\\s*)?rams?)?)(?:[\\s:=,/-]|(?:instalada|total|fisica|capacidad|principal|sistema|tipo|con|tiene|de|del|es|son)(?![a-z])|${RAM_KIND}|${SPEED}|${RAM_WORDS}(?![a-z])){0,9}?(?<![a-z0-9.,])(\\d{1,3})\\s*(gb)?(?![0-9]|[.,]\\d)`,
  "g"
);
/** Lo que sigue a un número sin unidad y dice que no es una cantidad de memoria. */
const NOT_A_SIZE = /^\s*(?:x|slots?|ranuras?|modulos?|memorias?|rams?|sticks?|zocalos?|canales|bancos?|nucleos|puertos|mhz|mt|mb|kb|tb|%|gen|er|ta|va|hs|meses|anos?|de\s*\d{1,2}\s*(?:gb|cada)|\+)/;

const RAM_TOTAL = /(?<![0-9.,x])(\d{1,3})\s*gb\s*(?:de\s*(?:memoria\s*)?ram\s*)?(?:en\s*)?total(?:es)?(?![a-z])|(?<![a-z])total\s*(?:de\s*|:\s*|=\s*)?(\d{1,3})\s*gb/g;

const KIT = /(?<![a-z0-9.,])([1-8])\s*x\s*(\d{1,2})\s*(gb)?(?:\s*(?:\+|y)\s*([1-4])\s*x\s*(\d{1,2})\s*(?:gb)?)?(?![a-z0-9]|[.,]\d|\s*(?:mm|cm|"|usb|fan|cooler|tb))/g;
const KIT_REVERSED = /(?<![a-z0-9.,])(\d{1,2})\s*(gb)?\s*x\s*([1-4])(?![a-z0-9]|[.,]\d|\s*(?:mm|cm|"|gb|tb))/g;
/** El número de antes es de otra cosa: «Ryzen 3 RAM 16gb», «DLSS 3 memoria», «A520M-A 2». */
const NOT_A_COUNT = "(?<!(?:ryzen|core|ultra|[ir]|gen|ddr|dlss|fsr|windows|win|intel|v|-\\s*[a-z]|[a-z]*\\d{3,4}[a-z]*)\\s*-?\\s*)";
const COUNTED = new RegExp(
  `(?<![a-z0-9.,])${NOT_A_COUNT}([2-4]|dos|tres|cuatro)\\s*(?:x\\s*)?(?:modulos?|memorias?|rams?|sticks?|placas?|barras?|so-?dimms?|dimms?)\\s*(?:(?:de\\s*)?rams?\\s*)?(?:(?:${RAM_KIND}|${RAM_WORDS}|${SPEED}|de)\\s*){0,4}(\\d{1,2})\\s*(gb)?(?![0-9]|\\s*(?:mhz|slots?))`,
  "g"
);
const EACH = /(?<![a-z0-9.,])([2-4]|dos|tres|cuatro)\s*de\s*(\d{1,2})\s*(?:gb)?\s*(?:cada|c\/u)|(?<=(?:rams?|memorias?|ddr\s*[345])\s*:?\s*)([2-4]|dos|tres|cuatro)\s*de\s*(\d{1,2})(?![0-9])/g;
const SUM = /(?<![a-z0-9.,])(\d{1,2})\s*(gb)?\s*(?:ram\s*)?\+\s*(\d{1,2})\s*(gb)?(?![a-z0-9.,]|\s*(?:tb|x))/g;
const COUNT_WORD: Record<string, number> = { dos: 2, tres: 3, cuatro: 4 };

const NEAR_RAM = /(?<![a-z])(?:rams?|memorias?|(?:lp)?d{2,3}r\s*[2-5]|so-?dimm|mhz|mt\/s)(?![a-z])/;
const NO_RAM = /(?<![a-z])(?:sin|no\s*(?:incluye[n]?|trae[n]?|tiene[n]?|lleva[n]?|viene\s*con|posee))\s*(?:las?\s*)?(?:memorias?\s*(?:de\s*)?rams?|rams?|memorias)(?![a-z])|(?<![a-z])(?:rams?|memorias?)\s*no\s*(?:incluid|esta[n]?\s*incluid)/;

type Span = [number, number];
export interface RamReading {
  gb: number;
  /** El texto la rotula («16 GB de RAM», «2x8 DDR4»); suelta («16gb 1tb») vale menos. */
  labeled: boolean;
  /** Lo que ocupan todas las cantidades leídas como RAM: no pueden volver a leerse como disco. */
  spans: Span[];
}

/** El que sigue ya trae su propia cantidad: en «3060 12gb RAM: 8gb» los 12 son de la placa. */
const OWN_AMOUNT = new RegExp(`^(?:[\\s:=,-]|${RAM_KIND}|${SPEED}|${RAM_WORDS}(?![a-z])){0,8}(?:[1-9]|[1-4]\\d)\\s*gb(?!\\s*(?:x|\\+|(?:de\\s*)?(?:video|vram|grafica|dedicad|integrad|nvidia|radeon|[rg]tx|g?ddr\\s*[67]|${DRIVE_WORD})))|^\\s*[:=]`);

const spanOf = (match: RegExpMatchArray): Span => [match.index!, match.index! + match[0].length];
const around = (text: string, [start, end]: Span, width: number): string => `${text.slice(Math.max(0, start - width), start)} # ${text.slice(end, end + width)}`;

/** La cantidad rotulada como RAM: la primera que diga RAM o DDR, o la primera que diga «memoria». */
function labeledRam(text: string): { gb: number; spans: Span[] } | null {
  const found: Array<{ gb: number; span: Span; sure: boolean }> = [];
  const add = (gb: number, match: RegExpMatchArray): void => void found.push({ gb, span: spanOf(match), sure: /ram|ddr|dimm/.test(match[0]) });
  for (const match of text.matchAll(RAM_AFTER)) {
    const gb = Number(match[1]);
    const rest = text.slice(match.index! + match[0].length);
    if (!match[2]) {
      // «2 ram de 8gb», «4 memorias»: cuántas hay, no cuánto suman; «tiene 2 de ram», sí. Y «am4 ddr4» no son 4 GB.
      const spoken = /^\d\s*de\s*ram$/.test(match[0]) && gb >= 2;
      if (!(spoken || UNITLESS_RAM.has(gb)) || /[a-z]$/.test(text.slice(0, match.index!))) continue;
      if (gb <= 4 && (/memorias|rams/.test(match[0]) || /^\s*(?:de\s*|:\s*)?(?:(?:lp)?ddr\s*\d\s*)?(?:de\s*)?\d{1,2}\s*(?:gb|x)/.test(rest))) continue;
    } else if (!RAM_SIZES.has(gb) || OWN_AMOUNT.test(rest)) continue;
    add(gb, match);
  }
  for (const match of text.matchAll(RAM_BEFORE)) {
    const gb = Number(match[1]);
    const rest = text.slice(match.index! + match[0].length);
    // «8gb ram 256gb»: la palabra ya es de los 8.
    if (found.some(({ span }) => match.index! < span[1] && match.index! >= span[0])) continue;
    if (match[2] ? !RAM_SIZES.has(gb) || (gb > 64 && new RegExp(`^\\s*(?:de\\s*)?${DRIVE_WORD}(?![a-z])`).test(rest)) : !UNITLESS_RAM.has(gb) || NOT_A_SIZE.test(rest)) continue;
    // «memoria 256gb» sin la palabra RAM es el almacenamiento de una MacBook.
    if (gb >= 128 && !/\bram/.test(match[0])) continue;
    add(gb, match);
  }
  if (!found.length) return null;
  found.sort((a, b) => Number(b.sure) - Number(a.sure) || a.span[0] - b.span[0]);
  return { gb: found[0]!.gb, spans: found.map(({ span }) => span) };
}

/** Los módulos escritos uno por uno: «2x8gb», «16gb x2», «2 memorias de 8», «8 + 8 ddr4». */
function kitRam(text: string): { gb: number; module: number; span: Span } | null {
  const pick = (match: RegExpMatchArray, count: number, module: number, unit: boolean, extra = 0): { gb: number; module: number; span: Span } | null => {
    const span = spanOf(match);
    const gb = count * module + extra;
    if (!MODULE_SIZES.has(module) || !RAM_SIZES.has(gb) || (!unit && module === 64)) return null;
    const near = around(text, span, 24);
    if (!unit && !NEAR_RAM.test(near)) return null;
    // «2 x 32gb ssd» son discos.
    if (new RegExp(`^\\s*(?:de\\s*)?${DRIVE_WORD}`).test(text.slice(span[1]))) return null;
    return { gb, module, span };
  };
  for (const match of text.matchAll(KIT)) {
    const kit = pick(match, Number(match[1]), Number(match[2]), !!match[3], match[4] ? Number(match[4]) * Number(match[5]) : 0);
    if (kit) return kit;
  }
  for (const match of text.matchAll(KIT_REVERSED)) {
    const module = Number(match[1]);
    const count = Number(match[3]);
    const detail = /^\s*(?:de\s*)?(\d{1,2})\s*gb/.exec(text.slice(match.index! + match[0].length));
    // «16gb x2 de 8gb»: el 16 ya era el total.
    const kit = detail && Number(detail[1]) * count === module ? pick(match, 1, module, true) : pick(match, count, module, !!match[2]);
    if (kit) return kit;
  }
  for (const match of [...text.matchAll(COUNTED), ...text.matchAll(EACH)]) {
    const count = match[1] ?? match[3]!;
    const kit = pick(match, COUNT_WORD[count] ?? Number(count), Number(/^\d+$/.test(match[2] ?? "") ? match[2] : match[4]), true);
    if (kit && kit.gb <= 64 && kit.module !== 24) return kit;
  }
  for (const match of text.matchAll(SUM)) {
    const [a, b] = [Number(match[1]), Number(match[3])];
    if (!MODULE_SIZES.has(a) || !MODULE_SIZES.has(b) || a < 2 || b < 2 || !NEAR_RAM.test(around(text, spanOf(match), 12))) continue;
    // «R7 250 2gb + 8gb ram» suma una placa y la memoria: distintos, sólo si el aviso da la suma.
    if (a !== b && !new RegExp(`(?<![0-9])${a + b}\\s*gb`).test(text)) continue;
    const kit = pick(match, 1, a, false, b);
    if (kit) return kit;
  }
  return null;
}

/** «16/512», «16gb 512», «8 256gb»: la memoria y el disco, uno al lado del otro. */
const PAIR = /(?<![a-z0-9.,/$-])(4|6|8|12|16|24|32|64)\s*(gb)?\s*([\s/+-])\s*(120|128|240|250|256|480|500|512|1000|[1248](?=\s*tb))\s*(gb|tb)?(?![a-z0-9/]|[.,]\d)/g;
/** Una Chromebook o una tablet con teclado: «4gb 32gb». */
const SMALL_PAIR = /(?<![a-z0-9.,])([234])\s*gb\s*[\s/+-]\s*(32|64)\s*gb(?![a-z0-9]|\s*(?:de\s*)?(?:ram|ddr|memoria))/;

function bareRam(text: string): { gb: number; span: Span } | null {
  const small = SMALL_PAIR.exec(text);
  if (small) return { gb: Number(small[1]), span: [small.index, small.index + small[1]!.length + 2] };
  // «8gb ssd» sin más: son los 8 de RAM y un disco que no dice cuánto mide, salvo que haya otro mejor.
  let doubtful: { gb: number; span: Span } | null = null;
  for (const match of text.matchAll(/(?<![0-9.,x])(\d{1,3})\s*gb(?![a-z0-9])/g)) {
    const gb = Number(match[1]);
    if (!RAM_SIZES.has(gb) || gb < 2) continue;
    const span = spanOf(match);
    const before = text.slice(Math.max(0, span[0] - 18), span[0]);
    const after = text.slice(span[1], span[1] + 48);
    // «128gb» suelto es el disco de una MacBook; de RAM sólo si al lado hay otro de un tera.
    if (gb > 64 && !/^\s*[\s/+-]\s*[1-8]\s*tb/.test(after)) continue;
    if (new RegExp(`${DRIVE_WORD}\\s*(?:de\\s*|:\\s*)?$`).test(before)) continue;
    const drive = new RegExp(`^\\s*(?:de\\s*)?(${DRIVE_WORD})(?![a-z])\\s*`).exec(after);
    if (drive) {
      if (/emmc|rom|almacenamiento/.test(drive[1]!)) continue;
      // «I7 16gb Ssd 512gb»: el ssd es del 512. No existe un SSD de 8 o 16 GB; de 32 o 64 sí, y ahí
      // hace falta que lo que sigue sea una capacidad sin su propia palabra («64gb ssd 1tb hdd»).
      const next = /^(?:(?:nvme|m\.?2|ssd|sata|de|solido|duro|rigido|mecanico|hdd)\s*)*(?:[1-9]\d{2,3}\s*(?:gb)?|[1-8](?:[.,]\d)?\s*tb)\s*(ssd|hdd|nvme|m\.?2|disco|mecanico)?/.exec(after.slice(drive[0].length));
      if (gb >= 32 && (!next || next[1])) continue;
      if (!next) {
        doubtful ??= { gb, span };
        continue;
      }
    }
    return { gb, span };
  }
  for (const match of text.matchAll(PAIR)) {
    // Sin ninguna unidad sólo con la barra: «16/512» sí, «8 256» no.
    if (!match[2] && !match[5] && match[3] !== "/") continue;
    return { gb: Number(match[1]), span: [match.index!, match.index! + (match[2] ? match[0].indexOf("gb") + 2 : match[1]!.length)] };
  }
  return doubtful;
}

/** La RAM del equipo, o `null`. */
export function readRam(raw: string): RamReading | null {
  const text = memoryText(raw);
  if (NO_RAM.test(text)) return null;
  const labeled = labeledRam(text);
  const kit = kitRam(text);
  const spans = [...(labeled?.spans ?? []), ...(kit ? [kit.span] : [])];
  for (const match of text.matchAll(RAM_TOTAL)) {
    const gb = Number(match[1] ?? match[2]);
    if (!RAM_SIZES.has(gb) || gb > 128 || gb < 4 || /(?:grafica|video|disco|almacenamiento|vram)[\s:]*$/.test(text.slice(0, match.index!))) continue;
    return { gb, labeled: true, spans: [...spans, spanOf(match)] };
  }
  if (labeled || kit) {
    // «RAM 8gb x2» suma 16 y «RAM: 32 GB (2 x 16)» ya lo sumó.
    const gb = !kit ? labeled!.gb : !labeled || labeled.gb === kit.module ? kit.gb : labeled.gb;
    return { gb, labeled: true, spans };
  }
  const bare = bareRam(text);
  return bare ? { gb: bare.gb, labeled: false, spans: [bare.span] } : null;
}

export function readRamType(text: string): RamType | null {
  const match = /(?<![a-z])(?:lp)?d{2,3}r\s*([345])(?![0-9])/.exec(text);
  return match ? (`ddr${match[1]}` as RamType) : null;
}

// ---------------------------------------------------------------------------------------------
// Discos

/** Lo que mide un disco que se vende. Un número que no está acá no es una capacidad: es un modelo, una suma o lo que queda libre. */
export const DRIVE_SIZES = [
  16, 32, 60, 64, 80, 120, 128, 160, 180, 200, 240, 250, 256, 300, 320, 400, 480, 500, 512, 525, 600, 640, 750, 800, 900, 960, 1000, 1200, 1500, 1920, 2000, 3000, 4000, 5000, 6000, 8000, 10000, 12000,
  14000, 16000,
];

/** Lo que macOS muestra de un disco de 128, 256, 512 y 1000. */
const MAC_SIZES: Record<number, number> = { 121: 128, 245: 256, 251: 256, 494: 512, 994: 1000, 995: 1000 };

/** Los tamaños que se reconocen por lo que muestra el sistema. «1.35 TB» no es un disco de 1,5: es la suma de dos. */
const SHOWN_BY_SYSTEM = [120, 128, 160, 240, 250, 256, 320, 480, 500, 512, 750, 960, 1000, 2000, 3000, 4000, 8000];

/** Windows muestra 238 GB en un disco de 256 y 931 en uno de un tera. */
function formattedSize(gb: number): number | null {
  if (MAC_SIZES[gb]) return MAC_SIZES[gb]!;
  const shown = gb * 1.073741824;
  const size = SHOWN_BY_SYSTEM.reduce((best, nominal) => (Math.abs(nominal - shown) < Math.abs(best - shown) ? nominal : best));
  return gb >= 100 && (gb === 930 || !Number.isInteger(gb / 10)) && Math.abs(size - shown) / size <= (size >= 1000 ? 0.025 : 0.008) ? size : null;
}

const driveTypeOf = (word: string): DriveType => {
  if (/nvme|m\.?2|nv\d/.test(word)) return "nvme";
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
  const written = unit === "tb" ? Math.round(value * 1000) : value;
  // «1TB … HS-SSD-FUTURE 1024G» es el mismo disco escrito dos veces: 1024 GB es 1 TB.
  const rounded = written >= 1024 && written % 1024 === 0 ? (written / 1024) * 1000 : written;
  const nominal = DRIVE_SIZES.includes(rounded) ? rounded : formattedSize(unit === "tb" ? value * 1024 : written);
  // Con su unidad vale lo que el vendedor dice («ssd 456gb»), aunque ningún disco mida eso.
  const gb = unit ? nominal ?? Math.round(written) : written <= 1024 ? nominal : null;
  return gb === null || gb < (type === "emmc" ? 16 : 60) || gb > 16_000 ? null : gb;
}

const STORAGE_UNIT = "(gb|tb)";
// Número primero: «480ssd», «512gb ssd», «1tb nvme», «500 de disco», «1.5 tb ssd». Sin unidad, el
// número tiene que ser un tamaño de disco y no venir pegado a una letra («h610 m2»).
const NUMBER_FIRST =
  /(?<![0-9.,x])(\d{1,4}(?:[.,]\d{1,2})?)(\s*(?:gb|tb)\s*|\s?)(?:de\s*)?(?:espacio\s*(?:de\s*|en\s*)?)?((?:disco\s*)?(?:ssd|nvme|m\.?2|hdd|emmc|sata|solido|mecanico|(?:de\s*)?almacenamiento)|disco(?:\s*(?:duro|rigido|solido|mecanico))?(?:\s*(?:ssd|nvme|hdd|m\.?2))?)(?![a-z])/g;
// Palabra primero: «ssd 240gb», «hdd 1tb», «disco: hdd 1tb», «almacenamiento: m.2 nv3 1tb».
//
// Entre la palabra y la capacidad va lo que el vendedor quiera escribir del disco: el bus («nvme
// m.2 pcie gen 4») y hasta tres palabras de marca o modelo («hiksemi wave», «kingston a400», «wd
// blue sn570»). Una lista cerrada de marcas dejaba afuera cualquier otra: «SSD NVMe M.2 HIKSEMI
// WAVE 1 TB + HDD 1 TB» se leía como un solo disco rígido (3/12/2026). Una palabra de otra pieza
// («ssd y 8gb ram», «hdd placa 4gb») o una conjunción corta el disco: la capacidad que sigue es
// de otra cosa.
const DRIVE_BUS = "(?:nvme|m\\.?2|ssd|hdd|sata|nv\\d|interno|solido|pcie|gen\\s*\\d|22(?:30|42|80))";
const NOT_A_DRIVE_WORD =
  "(?:y|e|o|u|con|mas|and|ademas|tambien|ram|memorias?|ddr\\d?|placas?|video|grafic[ao]s?|gpu|rtx|gtx|rx|fuente|procesador|cpu|ryzen|intel\\s*core|core|i[3579]|monitor|pantalla|gb|tb|de|para|incluye|precio|usd|us)(?![a-z0-9])";
// Un punto sólo dentro de la palabra («m.2», «2.5»): «ssd crucial. 1 tb de almacenamiento» es otra frase.
const DRIVE_MODEL = `(?!${NOT_A_DRIVE_WORD})[a-z][a-z0-9+-]{0,14}(?:\\.[a-z0-9+-]{1,6})?`;
const WORD_FIRST = new RegExp(
  `(ssd|nvme|m\\.?2|hdd|emmc|discos?\\s*(?:duros?|solidos?|rigidos?|mecanicos?|ssd|hdd)?|almacenamiento)\\s*(?:de\\s*|:\\s*|-\\s*)?(?:${DRIVE_BUS}\\s*){0,6}(?:de\\s*)?((?:${DRIVE_MODEL}\\s+){0,3})(?:${DRIVE_BUS}\\s*){0,6}(?:de\\s*)?(\\d{1,4}(?:[.,]\\d{1,2})?)\\s*${STORAGE_UNIT}?(?![a-z0-9])`,
  "g"
);
/** «Samsung 750 evo», «Crucial MX 500 1TB»: el número es del modelo. */
const MODEL_TAIL = new RegExp(`^\\s*(?:(?:evo|pro|qvo|plus|w|watts?)(?![a-z])|(?:(?!${DRIVE_WORD})[a-z.-]{1,10}\\s*)?\\d{1,4}(?:[.,]\\d)?\\s*(?:gb|tb))`);

/** El segundo de dos iguales: «2 x 1tb» se escribe «1tb ~ 1tb». */
const TWIN = "~";
/** «2 ssd (120gb + 480gb)», «2 discos: 240gb ssd y 1tb hdd»: son los dos que se nombran, no dos del primero. */
const NEXT_SIZE = new RegExp(`^(\\s*${DRIVE_WORD})?\\s*(?:\\+|/|,|y|e)\\s*(?:otro\\s*(?:de\\s*)?|de\\s*)?\\d{1,4}(?:[.,]\\d)?\\s*(?:gb|tb)(?![a-z0-9])(\\s*(?:de\\s*)?${DRIVE_WORD}(?![a-z]))?`);
function listsEach(word: string, rest: string): boolean {
  const next = NEXT_SIZE.exec(rest);
  // «2 ssd 240gb + 1tb hdd»: el rígido trae su palabra y es aparte.
  return !!next && (!/ssd|hdd|nvme|m\.?2/.test(word) || !next[2]);
}
const COPIES: ReadonlyArray<[RegExp, (count: string, size: string, word: string, rest: string) => string | null]> = [
  // «2x1tb nvme», «2 x 240gb ssd».
  [new RegExp(`(?<![a-z0-9.,])([2-4])\\s*x\\s*(\\d{1,4}\\s*(?:gb|tb))(?![a-z0-9])(\\s*(?:de\\s*)?${DRIVE_WORD})?`, "g"), (count, size, word) => Array(Number(count)).fill(`${size}${word}`).join(` ${TWIN} `)],
  // «2 discos ssd de 240gb», «dos hdd 500gb», «2x ssd 1tb».
  [
    new RegExp(`(?<![a-z0-9.,])([2-4]|dos|tres|cuatro)\\s*x?\\s*((?:discos?|ssds?|hdds?|nvmes?|m\\.?2)(?:\\s*(?:duros?|solidos?|rigidos?|ssds?|hdds?|nvmes?|m\\.?2|sata|de|kingston|wd|seagate|samsung))*)\\s*(\\d{1,4}\\s*(?:gb|tb))(?![a-z0-9])`, "g"),
    (count, word, size, rest) => listsEach(word, rest) ? null : Array(COUNT_WORD[count] ?? Number(count)).fill(`${word} ${size}`).join(` ${TWIN} `),
  ],
  // «ssd 240gb x2».
  [new RegExp(`(?<![0-9.,x])(\\d{1,4}\\s*(?:gb|tb))(\\s*${DRIVE_WORD})?\\s*x\\s*([2-4])(?![a-z0-9.,]|\\s*(?:puertos?|usb|slots?|salidas?|entradas?|ventiladores|fans?|coolers?|hdmi))`, "g"), (size, word, count) => Array(Number(count)).fill(`${size}${word}`).join(` ${TWIN} `)],
];

const isDriveAmount = (raw: string): boolean => /tb$/.test(raw) || Number.parseFloat(raw) >= 120;

/** Los discos repetidos escritos uno por uno, y sin el total cuando ya están sus partes. */
function drivesText(text: string): string {
  // «MacBook Air M2 256GB»: el M2 es el chip.
  let out = /(?<![a-z])(?:mac|macbook|imac|apple|chip)(?![a-z])/.test(text) ? text.replace(/(?<![a-z0-9.-])m2(?![a-z0-9.])/g, hide) : text;
  for (const [pattern, write] of COPIES) {
    out = out.replace(pattern, (all: string, a: string, b: string, c: string, at: number, whole: string) => {
      const size = /\d{1,4}\s*(?:gb|tb)/.exec(all)![0];
      return isDriveAmount(size.replace(/\s/g, "")) ? write(a, b ?? "", c ?? "", whole.slice(at + all.length)) ?? all : all;
    });
  }
  const amounts = [...out.matchAll(/(?<![0-9.,x])\d{1,4}(?:[.,]\d{1,2})?\s*(?:gb|tb)(?![a-z0-9])/g)].filter(([raw]) => isDriveAmount(raw.replace(/\s/g, "")));
  if (amounts.length < 2) return out;
  return out.replace(/\d{1,4}(?:[.,]\d{1,2})?\s*(?:gb|tb)\s*(?:de\s*almacenamiento\s*)?(?:en\s*)?total(?:es)?(?![a-z])|(?<![a-z])total(?:es)?\s*(?:de\s*|:\s*|=\s*)?\d{1,4}(?:[.,]\d{1,2})?\s*(?:gb|tb)|=\s*\d{1,4}(?:[.,]\d{1,2})?\s*(?:gb|tb)/g, hide);
}

interface DriveAt extends Drive {
  at: number;
  end: number;
  /** El texto lo suma al anterior («1tb + 1tb»): aunque mida igual, es otro disco. */
  another: boolean;
}

/** Lo que va entre dos discos de una misma lista: «480gb + 480gb», «500 y otro de 500». */
const LISTED = /^[\s)]*(?:~|\+|mas|y)\s*(?:una?|otr[oa])?\s*(?:discos?|kingston|de|ssd|hdd|\s)*$/;
const isFlash = (drive: Drive): boolean => drive.type === "ssd" || drive.type === "nvme";

function storagePass(text: string, order: "number-first" | "word-first"): DriveAt[] {
  const drives: DriveAt[] = [];
  const free = (start: number, end: number): boolean => !drives.some(({ at, end: to }) => start < to && end > at);
  const push = (type: DriveType, gb: number | null, start: number, end: number): void => {
    if (gb && free(start, end)) drives.push({ type, gb, at: start, end, another: false });
  };
  const numberFirst = (): void => {
    for (const match of text.matchAll(NUMBER_FIRST)) {
      const word = match[3]!;
      const unit = match[2]!.trim() || undefined;
      const start = match.index!;
      if (!unit && (word === "sata" || word === "solido" || /[a-z]$/.test(text.slice(0, start)))) continue;
      const end = start + match[0].length;
      const type = /nvme/.test(text.slice(end, end + 8)) ? "nvme" : driveTypeOf(word);
      push(type === "unknown" && /sata/.test(word) ? "ssd" : type, capacityGb(match[1]!, unit, type), start, end);
    }
  };
  const wordFirst = (): void => {
    for (const match of text.matchAll(WORD_FIRST)) {
      const type = driveTypeOf(match[0]);
      const unit = match[4];
      const end = match.index! + match[0].length;
      if (/^\s*bits?(?![a-z])/.test(text.slice(end))) continue;
      // «m2» suelto sin unidad es un chip de Apple, y un número sin unidad detrás de una marca puede
      // ser el modelo: «Samsung 750 evo», «Crucial MX 500 1TB».
      if (!unit && (/^m\.?2/.test(match[1]!) || MODEL_TAIL.test(text.slice(end)))) continue;
      push(type, capacityGb(match[3]!, unit, type), match.index!, end);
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
  for (const match of text.matchAll(/(?<![0-9.,x])(\d{1,4}(?:[.,]\d{1,2})?)\s*(gb|tb)(?![a-z0-9])/g)) {
    const gb = capacityGb(match[1]!, match[2], "unknown");
    if (gb && gb >= 120) push("unknown", gb, match.index!, match.index! + match[0].length);
  }
  for (const match of text.matchAll(PAIR)) {
    if (match[5] || (!match[2] && match[3] !== "/")) continue;
    const end = match.index! + match[0].length;
    push("unknown", capacityGb(match[4]!, undefined, "unknown"), end - match[4]!.length, end);
  }
  const small = SMALL_PAIR.exec(text);
  if (small) push("emmc", Number(small[2]), small.index + small[0].lastIndexOf(small[2]!), small.index + small[0].length);
  drives.sort((x, y) => x.at - y.at);
  for (const [index, drive] of drives.entries()) {
    const previous = drives[index - 1];
    drive.another = !!previous && (LISTED.test(text.slice(previous.end, drive.at)) || (drive.at - previous.end < 40 && isFlash(previous) && isFlash(drive) && previous.type !== drive.type));
  }
  return drives;
}

/**
 * Los discos que nombra el texto. «1tb Nvme 2tb Hdd» se lee número→palabra; «Almacenamiento ssd 256
 * gb / Ssd 240gb» palabra→número, y leído al revés le roba al segundo disco su palabra. Las dos
 * lecturas compiten y gana la que deja menos discos sin tipo (empate: número→palabra, la de los títulos).
 */
function drivesIn(raw: string, ram: RamReading | null): DriveAt[] {
  let text = memoryText(raw);
  for (const [start, end] of ram?.spans ?? []) text = text.slice(0, start) + "#".repeat(end - start) + text.slice(end);
  text = drivesText(text);
  const a = storagePass(text, "number-first");
  const b = storagePass(text, "word-first");
  const unknowns = (drives: DriveAt[]): number => drives.filter((drive) => drive.type === "unknown").length;
  return unknowns(b) < unknowns(a) ? b : a;
}

export const readStorage = (text: string): Drive[] => drivesIn(text, null).map(({ type, gb }) => ({ type, gb }));

/** Puede ser el mismo disco: un NVMe también se llama SSD, y sin tipo puede ser cualquiera. */
const sameDrive = (a: Drive, b: Drive): boolean => a.gb === b.gb && (a.type === b.type || a.type === "unknown" || b.type === "unknown" || (isFlash(a) && isFlash(b)));
const morePrecise = (a: DriveType, b: DriveType): DriveType => (a === "unknown" || (a === "ssd" && b === "nvme") ? b : a);

/**
 * Los discos del equipo, cada uno una vez. El aviso repite la misma lista («ssd 240gb» en el título y
 * «240 ssd» abajo): dentro de una lista dos iguales son dos discos, y entre dos listas son el mismo.
 */
export function dedupeDrives(drives: ReadonlyArray<Drive & { another?: boolean }>): Drive[] {
  const out: Drive[] = [];
  let list = new Set<Drive>();
  for (const { type, gb, another } of drives) {
    if (!another) list = new Set();
    let twin = out.find((other) => !list.has(other) && sameDrive(other, { type, gb }));
    if (twin) twin.type = morePrecise(twin.type, type);
    else out.push((twin = { type, gb }));
    list.add(twin);
  }
  // Lo que queda sin tipo puede ser el total («SSD 480 + SSD 120, 559 GB») o el mismo disco como lo
  // muestra el sistema («512 GB … 456 GB»).
  const spare = (drive: Drive): boolean => {
    const others = out.filter((other) => other !== drive);
    const sum = others.reduce((total, { gb }) => total + gb, 0);
    // «2 TB SSD NVMe (1 TB + 1 TB)»: dos iguales que suman el tercero.
    if (others.length === 2 && others[0]!.gb === others[1]!.gb && drive.gb === sum && drive.type !== "hdd") return true;
    if (drive.type !== "unknown") return false;
    if (others.length > 1 && drive.gb <= sum * 1.03 && drive.gb >= sum * 0.9) return true;
    return !DRIVE_SIZES.includes(drive.gb) && others.some(({ gb }) => drive.gb < gb && drive.gb >= gb * 0.88);
  };
  return out.filter((drive) => !spare(drive)).slice(0, 4);
}

/** «NOT for NVMe Slots», «no es NVMe», «no compatible con NVMe»: nombra justo lo que ese disco no es. */
const NOT_NVME = /(?<![a-z])(?:no|not|non|sin)(?:[\s-]+(?:es|son|sirven?|funciona|soporta|apto|supported|compatibles?|for|para|with|con|en|an?|un|pcie)){0,4}[\s-]+nvme(?![a-z])/g;

/** El disco de un aviso que vende UNO: la palabra que dice el tipo puede estar lejos de la capacidad. */
export function looseDrive(drives: Drive[], title: string): Drive[] {
  const [only] = drives;
  if (!only || drives.length > 1) return drives;
  const own = title.replace(NOT_NVME, " ");
  // «Pcle» y «Nve» son como lo escriben varios avisos.
  if (/(?<![a-z])(?:nvme|nve|pci\s*-?\s*e|pcle)(?![a-z])/.test(own)) return [{ ...only, type: "nvme" }];
  return only.type === "nvme" && (own !== title || /(?<![a-z])(?:sata|ngff)(?![a-z])/.test(own)) ? [{ ...only, type: "ssd" }] : drives;
}

const NOTEBOOK = "(?:notebooks?|laptops?|netbooks?|portatil(?:es)?)";
const SODIMM = "so[\\s-]?dimms?";
const SODIMM_TITLE = new RegExp(`\\b(?:${SODIMM}|${NOTEBOOK})\\b`);
/** En la descripción «notebook» puede ser cualquier cosa: vale la memoria que se dice de o para una. */
const SODIMM_TEXT = new RegExp(`(?<!\\bno\\s[^.,;|\\n]{0,30})\\b(?:${SODIMM}|(?:memorias?|rams?|modulos?|ddr\\d)\\s+(?:[^\\s.,;|]+\\s+){0,3}?(?:de|para)\\s+${NOTEBOOK})\\b`);
const DESKTOP_TITLE = /\b(?:udimm|escritorio|desktop|pc)\b/;
/** «Permuto por 16 gb de ram para laptop»: es lo que pide a cambio. */
const IN_EXCHANGE = /\b(?:permut\w+|cambio|acepto|busco)\b[^.;|\n]*/g;

/** ¿La memoria suelta es de notebook (SO-DIMM)? Muchos títulos dicen sólo «DDR5 32GB» y el formato va en la descripción. */
export const readSodimm = (title: string, description: string): boolean =>
  SODIMM_TITLE.test(title) || (!DESKTOP_TITLE.test(title) && SODIMM_TEXT.test(description.replace(IN_EXCHANGE, " ")));

/**
 * Los discos del equipo entre el título y la descripción. Manda el título; la descripción le pone el
 * tipo a uno que el título deja sin decir («512gb»), y vale entera si nombra todos los del título y
 * alguno más («SSD 480» arriba, «SSD 480 y HDD de 1 TB» abajo).
 */
export function machineDrives(title: string, description: string): { drives: Drive[]; basis: "title" | "description" } | null {
  const fromTitle = dedupeDrives(drivesIn(title, readRam(title)));
  const fromDescription = dedupeDrives(drivesIn(description, readRam(description)));
  if (!fromTitle.length) return fromDescription.length ? { drives: fromDescription, basis: "description" } : null;
  if (fromTitle.every((drive) => fromDescription.some((other) => sameDrive(drive, other)))) {
    if (fromDescription.length > fromTitle.length) return { drives: fromDescription, basis: "description" };
    return { drives: fromTitle.map((drive) => (({ gb: drive.gb, type: morePrecise(drive.type, fromDescription.find((other) => sameDrive(drive, other))!.type) }))), basis: "title" };
  }
  return { drives: fromTitle, basis: "title" };
}

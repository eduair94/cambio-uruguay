// El procesador de un aviso: marca, familia, modelo exacto y lo que se deduce del modelo (generación,
// socket, tipo de RAM, si es de notebook, año aproximado de la serie).
//
// Precisión sobre recall: «i7» sin número es una familia, no un procesador, y no se valúa como
// ninguno (`slug: null`). Los hechos deducidos son de la SERIE y públicos (Intel y AMD los publican
// por generación); el año es el de lanzamiento de la serie, no el del modelo exacto, y la página lo
// dice con «~».
//
// Todo corre sobre `norm()`.
import type { CpuIdentity, RamType } from "./types";

const INTEL_YEAR: Record<number, number> = {
  1: 2010, 2: 2011, 3: 2012, 4: 2013, 5: 2015, 6: 2015, 7: 2017, 8: 2017, 9: 2018,
  10: 2020, 11: 2021, 12: 2021, 13: 2022, 14: 2023,
};

/** Las placas de video se llaman igual que un Core («i7 5060 y 16ram»): ningún Intel lleva estos números. */
const GPU_NUMBER = /^(?:10[5-8]0|16[356]0|20[5-8]0|30[5-9]0|40[5-9]0|50[5-9]0)$/;

/** «Intel 8700K», «Ultra 245K»: la gama que el vendedor no escribió sale del número, que es como Intel los nombra. */
const coreTier = (digits: string, suffix: string): string => {
  const step = Number(digits.slice(-3)[0]);
  // En notebook la escala corre más abajo: 5350U es un i5 y 6600U un i7.
  if (/^u/.test(suffix) || (/^h/.test(suffix) && digits.length === 4)) return step <= 1 ? "3" : step <= 4 ? "5" : step <= 8 ? "7" : "9";
  return step <= 3 ? "3" : step <= 6 ? "5" : step <= 8 ? "7" : "9";
};
const ultraTier = (digits: string): string => (Number(digits) < 255 ? "5" : Number(digits) < 275 ? "7" : "9");

const GENERATION_WORD: ReadonlyArray<[RegExp, string]> = [
  [/\bsegunda(?=\s*gen)/g, "2da"], [/\btercera(?=\s*gen)/g, "3ra"], [/\bcuarta(?=\s*gen)/g, "4ta"], [/\bquinta(?=\s*gen)/g, "5ta"],
  [/\bsexta(?=\s*gen)/g, "6ta"], [/\bseptima(?=\s*gen)/g, "7ma"], [/\boctava(?=\s*gen)/g, "8va"], [/\bnovena(?=\s*gen)/g, "9na"], [/\bdecima(?=\s*gen)/g, "10ma"],
  [/\b(?:undecima|onceava|decimo\s*primera)(?=\s*gen)/g, "11va"], [/\b(?:duodecima|doceava|decimo\s*segunda)(?=\s*gen)/g, "12va"],
  [/\b(?:treceava|decimo\s*tercera)(?=\s*gen)/g, "13va"], [/\b(?:catorceava|decimo\s*cuarta)(?=\s*gen)/g, "14va"],
];

/** Cómo se escribe un procesador en un aviso, llevado a una sola forma. Medido sobre el catálogo entero (25/12/2026). */
const CPU_SPELLING: ReadonlyArray<[RegExp, string | ((...match: string[]) => string)]> = [
  // «Intel(R) Core(TM) i5», que `norm` deja en «intel r core tm i5».
  [/\bintel\s+r\b/g, "intel"], [/\b(core|ryzen|radeon|pentium|celeron)\s+(?:tm|r)\b/g, "$1"],
  [/\b(?:r[ae]?[yi][szc]e[nm]|razen|rzen|ryzn)(?=\d|\b)/g, "ryzen"],
  [/\b(?:atlhon|ahtlon|athloon|athlom|atlon|athon)\b/g, "athlon"], [/\b(?:pentiun|pentiu|pentiumm)\b/g, "pentium"], [/\b(?:celaron|seleron|celerom|celeroon)\b/g, "celeron"],
  // «ci5», «corei7», «icore7», «i510th», «intel3», «core 19 11900f», «core 15-6400».
  [/(?<![a-z0-9])ci(?=[3579](?![0-9]))/g, "i"], [/(?<=[a-z])core\s*(?=i[3579])/g, " core "], [/\bicore\s*(?=[3579](?![0-9]))/g, "core i"],
  [/(?<![a-z])(i[3579])(?=(?:1[0-4]|[2-9])(?:th|va|ma|na|ta|gen))/g, "$1 "],
  [/\bintel(?=[3579](?![0-9]))/g, "intel i"],
  [/(?<=\b(?:core|intel|procesador|cpu)\s*:?\s*)1([3579])(?=\s*-?\s*\d{4,5}[a-z]{0,2}(?![a-z0-9]))/g, "i$1"],
  [/(?<=\b(?:core|intel)\s*)([3579])\s*-\s*(?=\d{4,5}[a-z]{0,2}(?![a-z0-9]))/g, "i$1-"],
  [/(?<=(?<![a-z])i[3579]\s*,?\s*)(?:modelo|processor|vpro)\s*:?\s*(?=\d{4,5})/g, ""],
  // «i7 ultra 265k», «ultra 245k», «intel 250k plus», «core 9 275hx». «Core 7 Ultra 240H» no es un Ultra: es un Core 7.
  [/\bcore\s*([3579])\s*ultra\s*(?=(?:100|120|150|210|220|240|250|270)[uh](?![a-z0-9]))/g, "core $1 "],
  [/\bi\s?([579])\s*ultra(?=\s*\d{3}(?![0-9]))/g, "ultra $1"],
  [/\b(?:ultra|intel)\s*(2[2-9][05])(?=kf?(?![a-z0-9]))/g, (_all, digits) => `ultra ${ultraTier(digits!)} ${digits}`],
  [/\bcore\s*([579])\s*(?=2\d5(?:hx|kf?|v)(?![a-z0-9]))/g, "ultra $1 "],
  // «amd 5 5600», «ryzen 7000 series 5», «ryzen 3000g» (que es un Athlon), «5700x 3d».
  [/\bamd\s*([3579])\s+(?=\d{4}(?:x3d|xt|x|ge?|gt|f|u|hs?|hx)?(?![a-z0-9]))/g, "amd ryzen $1 "],
  [/\bryzen\s*\d000\s*series\s*(?=[3579](?![0-9]))/g, "ryzen "],
  [/\bryzen\s*(?:3\s*)?3000\s?g(?![a-z0-9])(?:\s*athlon\b)?/g, "athlon 3000g"],
  [/(\d{4})x\s+3d(?![a-z0-9])/g, "$1x3d"],
  ...GENERATION_WORD,
];

const cpuText = (text: string): string =>
  CPU_SPELLING.reduce((out, [pattern, to]) => (typeof to === "string" ? out.replace(pattern, to) : out.replace(pattern, to as (...args: string[]) => string)), text);

/** Socket y RAM de un Core de escritorio por generación. La 12–14 acepta DDR4 y DDR5: sin dato, null. */
function intelDesktop(generation: number): { socket: string | null; ramType: RamType | null } {
  if (generation <= 1) return { socket: null, ramType: "ddr3" };
  if (generation <= 3) return { socket: "LGA1155", ramType: "ddr3" };
  if (generation <= 5) return { socket: "LGA1150", ramType: "ddr3" };
  if (generation <= 9) return { socket: "LGA1151", ramType: "ddr4" };
  if (generation <= 11) return { socket: "LGA1200", ramType: "ddr4" };
  return { socket: "LGA1700", ramType: null };
}

/** Sufijos de procesador de notebook (Intel y AMD). `g1`–`g7` son los Ice/Tiger Lake de notebook. */
const MOBILE_SUFFIX = /^(u|h|hq|hk|hx|hs|hz|p|y|m|qm|mq|g[1-7]|v)$/;

/** Los Core de primera generación con número de tres cifras («i5 750», «i3-530»). */
const FIRST_GEN = new Set([
  "i3-530", "i3-540", "i3-550", "i3-560", "i5-650", "i5-660", "i5-670", "i5-680", "i5-750", "i5-760",
  "i7-860", "i7-870", "i7-880", "i7-920", "i7-930", "i7-940", "i7-950", "i7-960", "i7-970", "i7-980", "i7-990",
]);

/** Un número de modelo seguido de una unidad no es un modelo («i7 512gb», «i5 3200mhz»). */
const UNIT_AFTER = /^\s?(gb|g\b|tb|mb|mhz|ghz|hz|w\b|ram|ssd|hdd)/;

function intelGeneration(digits: string, suffix: string): number | null {
  if (digits.length === 5) return Number(digits.slice(0, 2));
  if (digits.length === 4) {
    // 1235U, 1165G7, 1035G1, 1335U: notebook de 10ª a 13ª con cuatro cifras.
    if (digits.startsWith("1")) return MOBILE_SUFFIX.test(suffix) || /^g\d$/.test(suffix) ? Number(digits.slice(0, 2)) : null;
    return Number(digits[0]);
  }
  if (digits.length === 3) return 1;
  return null;
}

const titleCase = (suffix: string): string => suffix.toUpperCase();

function readIntelCore(text: string): CpuIdentity | null {
  // «i5-12400f», «i7 8700», «core i5 9400f», «7430i7» (la i pegada al número de la línea).
  // El sufijo va pegado («12400f»), salvo K/KF/F, que a veces se escriben aparte («13600 kf»).
  const match = /(?<![a-z])(?:core\s*)?i\s?([3579])\s*-?\s*(\d{3,5})(?:\s(kf|ks|k|f)(?![a-z0-9])|([a-z]{0,2}\d?)(?![a-z0-9]))/.exec(text);
  if (match) {
    const tier = match[1]!;
    const digits = match[2]!;
    const suffix = match[3] || match[4] || "";
    const rest = text.slice(match.index + match[0].length);
    const unitless = !(suffix === "" && UNIT_AFTER.test(rest)) && !/^(gb|tb|mb|hz|g)$/.test(suffix);
    // «MacBook Pro i5 2016» dice el año, e «i7 5060» la placa.
    const other = suffix === "" && (/^20(?:0[7-9]|1\d|2[0-7])$/.test(digits) || GPU_NUMBER.test(digits));
    const plausible = digits.length === 3 ? FIRST_GEN.has(`i${tier}-${digits}`) : !other;
    const generation = unitless && plausible ? intelGeneration(digits, suffix) : null;
    if (generation && generation >= 1 && generation <= 14) {
      const mobile = MOBILE_SUFFIX.test(suffix) || (digits.length === 4 && digits.startsWith("1"));
      const model = `${digits}${titleCase(suffix)}`;
      const desktop = mobile ? { socket: null, ramType: null } : intelDesktop(generation);
      return {
        brand: "intel",
        family: `core-i${tier}`,
        model,
        slug: `cpu:i${tier}-${digits}${suffix}`,
        label: `Intel Core i${tier}-${model}`,
        generation,
        socket: desktop.socket,
        ramType: desktop.ramType,
        mobile,
        year: INTEL_YEAR[generation] ?? null,
      };
    }
  }
  // «Core i3-N305»: la serie N de notebook con nombre de Core.
  const nseries = /(?<![a-z])(?:core\s*)?i\s?3\s*-?\s*n(300|305)(?![0-9])/.exec(text);
  if (nseries) {
    return { brand: "intel", family: "core-i3", model: `N${nseries[1]}`, slug: `cpu:i3-n${nseries[1]}`, label: `Intel Core i3-N${nseries[1]}`, generation: null, socket: null, ramType: null, mobile: true, year: 2023 };
  }
  // Familia sola, con o sin generación: «i5 10ma generacion», «i7 11th», «core i3 de 5th gen».
  const family = /(?<![a-z])(?:core\s*)?i\s?([3579])(?![0-9a-z])/.exec(text);
  if (!family) return null;
  const tier = family[1]!;
  const generation = genFromText(text.slice(family.index)) ?? genFromText(text);
  const desktop = generation ? intelDesktop(generation) : { socket: null, ramType: null };
  return {
    brand: "intel",
    family: `core-i${tier}`,
    model: null,
    slug: null,
    label: generation ? `Intel Core i${tier} de ${generation}ª generación` : `Intel Core i${tier}`,
    generation,
    socket: null,
    ramType: generation ? desktop.ramType : null,
    mobile: false,
    year: generation ? (INTEL_YEAR[generation] ?? null) : null,
  };
}

/** «10ma generacion», «12va gen», «8a generacion», «11th», «3ra gen», «12agen», «10th gen». */
export function genFromText(text: string): number | null {
  // «gen» sin \b al final: Facebook escribe «12agen16gb». «2da» suelto NO es una generación (es
  // «segunda mano»), por eso la segunda forma sólo acepta th/ma/va/na.
  const match = /^(?:core\s*)?i\s?[3579]\s*[-,/]?\s*(?:de\s*)?gen(?:eracion)?\s*(1[0-4]|[2-9])(?![0-9]|\s*(?:gb?|ram|x)(?![a-z]))/.exec(text)
    ?? /(?<![0-9.,a-z])(1[0-4]|[2-9])\s?\.?\s?(?:ra|da|ta|va|ma|na|a|th|st|nd|rd|era|o)?\s?(?:gen(?![a-z])|generacion|generation)/.exec(text)
    ?? /(?<![0-9.,])(1[0-4]|[2-9])(?:th|ma|va|na)\b/.exec(text);
  if (!match) return null;
  const value = Number(match[1]);
  return value >= 2 && value <= 14 ? value : null;
}

/**
 * «Core 5 210H», «Core 7 240H», «Core 3 N355»: los Core sin la «i» de 2024 en adelante. Son la 14ª de
 * notebook con otro nombre, así que van con la gama de siempre y la etiqueta dice cómo se llaman.
 */
function readCoreSeries(text: string): CpuIdentity | null {
  const match = /(?<![a-z])core\s*([3579])\s*-?\s*(?:(?:linea|modelo|processor)\s*:?\s*)?(?:([12]\d0)\s?([uh])|n(3[05][05]))(?![a-z0-9])/.exec(text);
  // Sin número: «Intel Core 7». Un «Core 2» es otra cosa, y «core 5 5600» no dice de quién es.
  const family = match ? null : /\bintel\s*core\s*([3579])(?![0-9a-z]|\s*-?\s*\d{4}|\s*(?:th|ta|va|ma|gen))/.exec(text);
  const tier = match?.[1] ?? family?.[1];
  if (!tier) return null;
  const model = match ? (match[4] ? `N${match[4]}` : `${match[2]}${match[3]!.toUpperCase()}`) : null;
  return {
    brand: "intel",
    family: `core-i${tier}`,
    model,
    slug: model ? `cpu:core-${tier}-${model.toLowerCase()}` : null,
    label: `Intel Core ${tier}${model ? ` ${model}` : ""}`,
    generation: match?.[2] ? 14 : null,
    socket: null,
    ramType: null,
    mobile: !!model,
    year: 2024,
  };
}

/** «MacBook 12 Core M», «Core m3», «m7-6Y75»: los de las ultrafinas de 2015 a 2017. No son los M de Apple. */
function readCoreM(text: string): CpuIdentity | null {
  const match = /(?<![a-z])core\s*(m[357]?)(?![a-z0-9.])(?:\s*-?\s*(\dy\d{2}))?|(?<![a-z0-9])(m[357]?)\s*-\s*(\dy\d{2})(?![a-z0-9])/.exec(text);
  if (!match) return null;
  const name = (match[1] ?? match[3])!;
  const number = (match[2] ?? match[4])?.toUpperCase() ?? null;
  const model = number ? `${name}-${number}` : null;
  return { brand: "intel", family: "core-m", model, slug: model ? `cpu:core-${model.toLowerCase()}` : null, label: `Intel Core ${model ?? name}`, generation: null, socket: null, ramType: null, mobile: true, year: 2015 };
}

/** «Intel 8700K», «Intel 10105F», «Intel 6600U»: el número sin la gama. Un «Intel 4600» es la placa integrada. */
function readIntelBare(text: string): CpuIdentity | null {
  const match = /\bintel\s*(?:core\s*)?(1[0-4][1-9]\d{2}|[2-9][1-9]\d0)(kf|ks|k|f|t|u|hq|hk|hx|h)?(?![a-z0-9]|\s*(?:gb|mb|mhz|tb))/.exec(text);
  if (!match) return null;
  const [, digits, suffix = ""] = match;
  if (!suffix && digits!.length === 4 && !/^(?:2[45]00|2600|3470|3570|3770|44[346]0|4570|4590|4670|4690|4770|4790|6[45]00|6600|6700|7[4567]00|8[14567]00|9[14567]00|9900)$/.test(digits!)) return null;
  return readIntelCore(`i${coreTier(digits!, suffix)}-${digits}${suffix}`);
}

function readCoreUltra(text: string): CpuIdentity | null {
  const match = /(?<![a-z])(?:core\s*)?ultra\s*([579])\s*-?\s*(\d{3})([a-z]{0,2})(?![a-z0-9])/.exec(text);
  if (!match) {
    // «Legion Pro 5 – RTX 5070 – Ultra 7»: la familia sin el número.
    const family = /(?<![a-z])(?:intel\s*)?(?:core\s*)?ultra\s*([579])(?![0-9a-z])/.exec(text);
    if (!family || !/\b(intel|core|notebook|laptop|legion|rtx|pc)\b/.test(text)) return null;
    return { brand: "intel", family: `core-ultra-${family[1]}`, model: null, slug: null, label: `Intel Core Ultra ${family[1]}`, generation: null, socket: null, ramType: null, mobile: false, year: 2023 };
  }
  const [, tier, digits, suffix = ""] = match;
  const series = Number(digits![0]);
  const mobile = /^(h|u|v|hx)$/.test(suffix) || series === 1;
  return {
    brand: "intel",
    family: `core-ultra-${tier}`,
    model: `${digits}${suffix.toUpperCase()}`,
    slug: `cpu:ultra-${tier}-${digits}${suffix}`,
    label: `Intel Core Ultra ${tier} ${digits}${suffix.toUpperCase()}`,
    generation: series,
    socket: mobile ? null : "LGA1851",
    ramType: mobile ? null : "ddr5",
    mobile,
    year: series === 1 ? 2023 : 2024,
  };
}

function readIntelOther(text: string): CpuIdentity | null {
  const xeon = /\bxeon\s*(?:cpu\s*)?([ewx][3-7]?-?\s?\d{4}(?:\s?v\d|[a-uw-z])?(?:\s?v\d)?|\d{4})?/.exec(text);
  if (xeon) {
    const model = xeon[1]?.replace(/\s+/g, "").toUpperCase() ?? null;
    return { brand: "intel", family: "xeon", model, slug: model ? `cpu:xeon-${model.toLowerCase()}` : null, label: `Intel Xeon${model ? ` ${model}` : ""}`, generation: null, socket: null, ramType: null, mobile: false, year: null };
  }
  const celeron = /\bceleron\s*(?:dual core\s*)?([njgb]?\d{3,4}[a-z]?(?![a-z0-9]|\s*(?:gb|mb|mhz)))?/.exec(text);
  if (celeron) {
    const model = celeron[1]?.toUpperCase() ?? null;
    const mobile = !!model && /^N/.test(model);
    return { brand: "intel", family: "celeron", model, slug: model ? `cpu:celeron-${model.toLowerCase()}` : null, label: `Intel Celeron${model ? ` ${model}` : ""}`, generation: null, socket: null, ramType: null, mobile, year: null };
  }
  const pentium = /\bpentium\s*(?:(?:gold|silver|dual\s*-?\s*core|cpu)\s*)*([gnbejt]\d{3,4}[a-z]?(?![a-z0-9])|\d{4}[a-z]?(?![a-z0-9]|\s*(?:gb|mb|mhz)))?/.exec(text)
    // «Intel G4560», «gold g6400», «PC + G5420 + 8 GB»: el número alcanza.
    ?? /(?<![a-z0-9])(?:gold\s*)?(g(?:32[2-5]0|3258|44[0-4]0|45[026]0|46[02]0|54[0-2]0|55[0-2]0|56[02]0|64[0-2][05]|6500|6600|7400))(?![a-z0-9])/.exec(text)
    ?? /\bintel\s*(b9[4-8]0)(?![a-z0-9])/.exec(text);
  if (pentium) {
    const model = pentium[1]?.toUpperCase() ?? null;
    return { brand: "intel", family: "pentium", model, slug: model ? `cpu:pentium-${model.toLowerCase()}` : null, label: `Intel Pentium${model ? ` ${model}` : ""}`, generation: null, socket: null, ramType: null, mobile: false, year: null };
  }
  const celeronG = /(?<![a-z0-9])(g(?:16[1-3]0|18[2-5]0|39[0-5]0|49[0-5]0|59[0-2][05]))(?![a-z0-9])/.exec(text);
  if (celeronG) {
    const model = celeronG[1]!.toUpperCase();
    return { brand: "intel", family: "celeron", model, slug: `cpu:celeron-${model.toLowerCase()}`, label: `Intel Celeron ${model}`, generation: null, socket: null, ramType: null, mobile: false, year: null };
  }
  // Los números que no comparte ninguna notebook: una Dell Latitude es «E6400» y «E7440».
  if (/\bcore\s*(?:0?2|dos)?\s*(?:duo|quad|dos\s*d[iu]o)\b|\bdual\s*cuore\s*2\b|\bcore\s*2\s*(?:duo|quad)|\bquad\s*(?:core\s*)?q\d{4}\b|(?<![a-z0-9])(?:e8[2-6]00|e7[2-6]00|q6[67]00|q8[2-4]00|q9[3-6][05][05])(?![a-z0-9])/.test(text)) {
    return { brand: "intel", family: "core-2", model: null, slug: null, label: "Intel Core 2", generation: null, socket: "LGA775", ramType: "ddr3", mobile: false, year: 2008 };
  }
  // «Ideapad 1 … Intel N4020», «Asus E410ma N4020»: los Celeron/Pentium Silver de notebook sin la familia.
  const silver = /(?<![a-z0-9])(n[3456]\d{3}|j[345]\d{3})(?![a-z0-9])/.exec(text);
  if (silver && /\b(intel|cpuintel|procesador|mini\s*-?\s*pc|notebook|laptop|ideapad|vivobook|chromebook|celeron|pentium)\b/.test(text)) {
    const model = silver[1]!.toUpperCase();
    const family = /^N(?:[56]0[03]|37)/.test(model) ? "pentium" : "celeron";
    return { brand: "intel", family, model, slug: `cpu:${family}-${model.toLowerCase()}`, label: `Intel ${family === "pentium" ? "Pentium Silver" : "Celeron"} ${model}`, generation: null, socket: null, ramType: null, mobile: true, year: null };
  }
  const nseries = /\bintel\s*(?:processor\s*|de\s*12\s*gen\.?\s*|alder\s*lake\s*)?n(95|97|100|150|200|300|305)\b/.exec(text)
    ?? (/\b(?:intel|procesador|cpu|mini\s*-?\s*pc)\b/.test(text) ? /(?<![a-z0-9])n(95|97|100|150|305)(?![a-z0-9])/.exec(text) : null);
  if (nseries) {
    return { brand: "intel", family: "intel-n", model: `N${nseries[1]}`, slug: `cpu:intel-n${nseries[1]}`, label: `Intel N${nseries[1]}`, generation: null, socket: null, ramType: null, mobile: true, year: 2023 };
  }
  const atom = /(?<!fantech\s*|teclado\s*)\b(?:intel\s*)?atom\s*(?:cpu\s*)?(x[357]\s*-?\s*[a-z]?\d{4}|[nzd]?\d{3,4}(?!\s*(?:gb|mb)))?(?![a-z0-9])/.exec(text);
  if (atom) {
    const model = atom[1]?.replace(/\s+/g, "").toUpperCase() ?? null;
    return { brand: "intel", family: "atom", model, slug: model ? `cpu:atom-${model.toLowerCase()}` : null, label: `Intel Atom${model ? ` ${model}` : ""}`, generation: null, socket: null, ramType: null, mobile: true, year: null };
  }
  return null;
}

const RYZEN_YEAR: Record<number, number> = { 1: 2017, 2: 2018, 3: 2019, 4: 2020, 5: 2020, 6: 2022, 7: 2022, 8: 2024, 9: 2024 };

const ryzenFamily = (tier: string): CpuIdentity => ({
  brand: "amd", family: `ryzen-${tier}`, model: null, slug: null, label: `AMD Ryzen ${tier}`, generation: null, socket: null, ramType: null, mobile: false, year: null,
});

/** «Vivobook Go 15 R5 8gb»: la gama abreviada, si ningún otro procesador se nombra. «Radeon R5» y «R7 240» son placas. */
function readRyzenShort(text: string): CpuIdentity | null {
  const match = /(?<![a-z0-9]|(?:radeon|graphics|graficos?|grafica|video|placa|tarjeta|vga|gpu|sapphire|ati|dedicada)\s*:?\s*|alienware\s*(?:m?\d{2}\s*)?)r([3579])(?![0-9a-z]|-\d|\s*(?:graphics|m?[23]\d0|m\d|integrad|dedicad|fury|\d\s*gb\s*(?:gddr|vram|de\s*video)))/.exec(text);
  return match ? ryzenFamily(match[1]!) : null;
}

function readRyzen(text: string): CpuIdentity | null {
  const ai = /\bryzen\s*ai\s*([579])\s*(?:hx\s*|pro\s*)?(\d{3})\b/.exec(text);
  if (ai) {
    return { brand: "amd", family: `ryzen-${ai[1]}`, model: `AI ${ai[2]}`, slug: `cpu:ryzen-ai-${ai[1]}-${ai[2]}`, label: `AMD Ryzen AI ${ai[1]} ${ai[2]}`, generation: null, socket: null, ramType: null, mobile: true, year: 2024 };
  }
  const match = /\bryzen\s*([3579])\s*(?:pro\s*)?-?\s*(?!\d000(?!\d))(\d{4})\s?(x3d|xt|x|gt|ge|g|f|hs|hx|h|u)?(?![a-z0-9])/.exec(text)
    ?? /(?<![a-z0-9])r([3579])\s?-?\s?(?!\d000(?!\d))(\d{4})(x3d|xt|x|gt|ge|g|f|hs|hx|h|u)?(?![a-z0-9])/.exec(text);
  if (match) {
    const [, tier, digits, suffix = ""] = match;
    const series = Number(digits![0]);
    const mobile = /^(u|h|hs|hx)$/.test(suffix) || series === 6;
    const desktop = !mobile && series >= 7 ? { socket: "AM5", ramType: "ddr5" as const } : !mobile ? { socket: "AM4", ramType: "ddr4" as const } : { socket: null, ramType: null };
    const model = `${digits}${suffix.toUpperCase()}`;
    return {
      brand: "amd",
      family: `ryzen-${tier}`,
      model,
      slug: `cpu:ryzen-${tier}-${digits}${suffix}`,
      label: `AMD Ryzen ${tier} ${model}`,
      generation: series,
      socket: desktop.socket,
      ramType: desktop.ramType,
      mobile,
      year: RYZEN_YEAR[series] ?? null,
    };
  }
  // «Ryzen 5 220», «Ryzen 7 250»: los de notebook de 2025, con tres cifras.
  const short = /\bryzen\s*([3579])\s+(2[1-7]0)(?![a-z0-9]|\s*(?:gb|tb|w\b|ssd|hdd))/.exec(text);
  if (short) {
    const [, tier, model] = short;
    return { brand: "amd", family: `ryzen-${tier}`, model: model!, slug: `cpu:ryzen-${tier}-${model}`, label: `AMD Ryzen ${tier} ${model}`, generation: 8, socket: null, ramType: null, mobile: true, year: 2025 };
  }
  // «Amd 9800x3d», «amd 5600 g», «amd 3500u»: el número de un Ryzen con su sufijo, sin la palabra. La
  // gama sale de la segunda cifra (5600 → 5, 5700 → 7, 3200 → 3, 7950 → 9), que es como AMD los numera.
  // También «Ryzen 5500» / «Ryzen 7520u», sin la gama entre la palabra y el número. «Amd 5700 xt» es una placa.
  const bare = /\bamd\s*(?!(?:5[567]|6\d|7[6789]|9[06])\d0\s*xt)(\d{4})\s?(x3d|xt|x|gt|ge|g|f|hs|hx|h|u)(?![a-z0-9])/.exec(text)
    ?? /\bryzen\s*(?!\d000(?!\d))(\d{4})\s?(x3d|xt|x|gt|ge|g|f|hs|hx|h|u|)(?![a-z0-9])/.exec(text)
    ?? /\b(?:procesador|cpu|micro)\s*:?\s*([2-9][2-9]\d0)\s?(x3d|x|g)(?![a-z0-9])/.exec(text);
  if (bare) {
    const [, digits, suffix = ""] = bare;
    const second = Number(digits![1]);
    const series = Number(digits![0]);
    const mobile = /^(u|h|hs|hx)$/.test(suffix);
    // El 4 es un Ryzen 3 de notebook (5425U) y un Ryzen 5 de escritorio (3400G).
    const tier = second <= 3 || (mobile && second === 4) ? 3 : second <= 6 ? 5 : second <= 8 ? 7 : 9;
    if (series >= 1 && series <= 9 && (series !== 6 || mobile)) {
      const board = mobile ? { socket: null, ramType: null } : series >= 7 ? { socket: "AM5", ramType: "ddr5" as const } : { socket: "AM4", ramType: "ddr4" as const };
      const model = `${digits}${suffix.toUpperCase()}`;
      return { brand: "amd", family: `ryzen-${tier}`, model, slug: `cpu:ryzen-${tier}-${digits}${suffix}`, label: `AMD Ryzen ${tier} ${model}`, generation: series, ...board, mobile, year: RYZEN_YEAR[series] ?? null };
    }
  }
  const family = /\bryzen\s*([3579])(?![0-9]{2}(?![0-9]*\s*(?:gb|tb|ram)))/.exec(text);
  if (family) return ryzenFamily(family[1]!);
  const threadripper = /\bthreadripper\s*(?:pro\s*)?(\d{4}[a-z]{0,2})/.exec(text);
  if (threadripper) {
    const model = threadripper[1]!.toUpperCase();
    return { brand: "amd", family: "threadripper", model, slug: `cpu:threadripper-${model.toLowerCase()}`, label: `AMD Threadripper ${model}`, generation: null, socket: null, ramType: null, mobile: false, year: null };
  }
  return null;
}

function readAmdOther(text: string): CpuIdentity | null {
  const fx = /\bfx\s*-?\s*(\d{4})(p)?\b/.exec(text);
  if (fx) {
    if (fx[2]) return { brand: "amd", family: "a-series", model: `FX-${fx[1]}P`, slug: `cpu:fx-${fx[1]}p`, label: `AMD FX-${fx[1]}P`, generation: null, socket: null, ramType: null, mobile: true, year: 2015 };
    return { brand: "amd", family: "fx", model: fx[1]!, slug: `cpu:fx-${fx[1]}`, label: `AMD FX-${fx[1]}`, generation: null, socket: "AM3+", ramType: "ddr3", mobile: false, year: 2012 };
  }
  const athlon = /\bathlon\s*(?:64\s*)?(?:silver\s*|gold\s*|pro\s*|(ii|ll|11|x[234])\s*(?:x[234]\s*)?)?(\d{3,4}(?!\s*(?:gb|mb|mhz))[a-z]{0,2})?(?![a-z0-9])/.exec(text);
  if (athlon) {
    // El Athlon 64 X2 (AM2, 2005) no es un Athlon II.
    const first = /^athlon\s*64/.test(athlon[0]);
    const model = athlon[2]?.toUpperCase() ?? null;
    // «Athlon X4 640» es un II; el X4 860K (FM2) no.
    const old = !first && (/^(?:ii|ll|11)$/.test(athlon[1] ?? "") || (!!athlon[1] && /^[2-6]\d{2}$/.test(athlon[2] ?? "")));
    const am4 = !!model && !old && /^(200|220|240|300|3000|320)/.test(model);
    return { brand: "amd", family: "athlon", model, slug: model ? `cpu:athlon-${old ? "ii-" : first ? "64-" : ""}${model.toLowerCase()}` : null, label: `AMD Athlon${old ? " II" : first ? ` 64${/^x/.test(athlon[1] ?? "") ? ` ${athlon[1]!.toUpperCase()}` : ""}` : ""}${model ? ` ${model}` : ""}`, generation: null, socket: am4 ? "AM4" : null, ramType: am4 ? "ddr4" : null, mobile: false, year: am4 ? 2018 : null };
  }
  // «AMD 3020e», «3050U»: los Athlon de notebook que se venden sin la palabra.
  const small = /(?<![a-z0-9])(30[125][05]e|3050u|3150u)(?![a-z0-9])/.exec(text);
  if (small) {
    const model = small[1]!;
    return { brand: "amd", family: "athlon", model: model.toUpperCase(), slug: `cpu:athlon-${model}`, label: `AMD ${/e$/.test(model) ? model : `Athlon ${model.toUpperCase()}`}`, generation: null, socket: null, ramType: null, mobile: true, year: 2020 };
  }
  // A-series sólo con AMD/APU en el texto: «a8» suelto es demasiadas cosas. Con guion («A6-9225») no hace falta.
  const named = /\bamd\b|\bapu\b|\bradeon\b/.test(text);
  if (named || /\ba(?:4|6|8|9|10|12)-\d{4}/.test(text)) {
    const apu = /\ba(4|6|8|9|10|12)\s*-?\s*(?:pro\s*-?\s*)?(\d{4})([a-z]{0,2})\b/.exec(text);
    if (apu) {
      const [, tier, digits, suffix = ""] = apu;
      const mobile = /^(p|m)$/.test(suffix) || /^9[12]/.test(digits!);
      const am4 = !mobile && digits!.startsWith("9");
      const model = `A${tier}-${digits}${suffix.toUpperCase()}`;
      return { brand: "amd", family: "a-series", model, slug: `cpu:${model.toLowerCase()}`, label: `AMD ${model}`, generation: null, socket: am4 ? "AM4" : mobile ? null : "FM2+", ramType: am4 ? "ddr4" : mobile ? null : "ddr3", mobile, year: am4 ? 2016 : 2014 };
    }
  }
  const letter = /\bamd\s*(?:dual\s*-?\s*core\s*|quad\s*-?\s*core\s*|apu\s*)?(?:(e[12])(?:\s*-?\s*(\d{4}e?))?|(e|c)\s*-?\s*([2-4]\d0|[567]0))(?![a-z0-9])|(?<![a-z0-9])(e[12])-(\d{4}e?)(?![a-z0-9])/.exec(text);
  if (letter) {
    const line = letter[1] ?? letter[5];
    const number = line ? letter[2] ?? letter[6] : letter[4];
    const model = `${(line ?? letter[3])!.toUpperCase()}${number ? `-${number}` : ""}`;
    return { brand: "amd", family: "amd-e", model: number ? model : null, slug: number ? `cpu:amd-${model.toLowerCase()}` : null, label: `AMD ${model}`, generation: null, socket: null, ramType: null, mobile: true, year: 2013 };
  }
  // «Laptop AMD A9», «Quad core A8»: la línea sin el número.
  const line = /\b(?:amd|apu|quad\s*-?\s*core|dual\s*-?\s*core)\s*(a4|a6|a8|a9|a10|a12)(?![a-z0-9])/.exec(text);
  if (line) return { brand: "amd", family: "a-series", model: null, slug: null, label: `AMD ${line[1]!.toUpperCase()}`, generation: null, socket: null, ramType: null, mobile: false, year: 2014 };
  if (/\b(sempron|phenom)\b/.test(text)) {
    const family = /\bsempron\b/.test(text) ? "sempron" : "phenom";
    return { brand: "amd", family, model: null, slug: null, label: `AMD ${family === "sempron" ? "Sempron" : "Phenom"}`, generation: null, socket: null, ramType: "ddr3", mobile: false, year: null };
  }
  return null;
}

const APPLE_CONTEXT = /\b(macbook(?:pro|air)?|mackbook|mcbook|macbok|imac|mac|apple|chip|macos)\b/;
const APPLE_YEAR: Record<number, number> = { 1: 2020, 2: 2022, 3: 2023, 4: 2024, 5: 2025, 6: 2026 };

function readApple(text: string): CpuIdentity | null {
  if (!APPLE_CONTEXT.test(text)) return null;
  // «m2» también es un disco («1tb m2», «ssd m.2»): no si lo acompaña una palabra de disco.
  for (const match of text.matchAll(/(?<![a-z0-9]|[0-9.]\.|\bm\.)m([1-6])(?:\s*(pro|max|ultra))?(?![a-z0-9.])/g)) {
    const before = text.slice(Math.max(0, match.index! - 8), match.index!);
    const after = text.slice(match.index! + match[0].length, match.index! + match[0].length + 8);
    if (/(?:ssd|nvme|disco|tb|\d{3,4}\s?gb|sata)\s*$/.test(before) || /^\s*(ssd|nvme|sata|2280|pcie|\.)/.test(after)) continue;
    // …ni el final de un número de parte: «placa h310ch5-m2» en un lote con un MacBook de 2009 se
    // leyó como un Apple M2 (18/12/2026).
    if (/\d[a-z0-9]*-$/.test(before)) continue;
    const generation = Number(match[1]);
    const variant = match[2] ? ` ${match[2][0]!.toUpperCase()}${match[2].slice(1)}` : "";
    return {
      brand: "apple",
      family: "apple-m",
      model: `M${generation}${variant}`,
      slug: `cpu:apple-m${generation}${match[2] ? `-${match[2]}` : ""}`,
      label: `Apple M${generation}${variant}`,
      generation,
      socket: null,
      ramType: null,
      mobile: false,
      year: APPLE_YEAR[generation] ?? null,
    };
  }
  // La MacBook Neo (2026) lleva el chip de un iPhone.
  const neo = /(?<![a-z0-9])a(18)\s*pro(?![a-z0-9])/.exec(text);
  if (neo && /\bmac/.test(text)) {
    return { brand: "apple", family: "apple-a", model: "A18 Pro", slug: "cpu:apple-a18-pro", label: "Apple A18 Pro", generation: null, socket: null, ramType: null, mobile: true, year: 2024 };
  }
  return null;
}

/**
 * El número de modelo de Apple («A2337») cuando el título no nombra el chip. Sólo los que tienen UN
 * chip: A2338 es la MacBook Pro 13" con M1 (2020) y con M2 (2022), así que no está.
 */
const APPLE_MODEL_CHIP: Record<string, string> = {
  a2337: "m1", // MacBook Air 13" 2020
  a2348: "m1", // Mac mini 2020
  a2438: "m1", // iMac 24" 2021
  a2439: "m1", // iMac 24" 2021
  a2681: "m2", // MacBook Air 13" 2022
  a2941: "m2", // MacBook Air 15" 2023
  a2686: "m2", // Mac mini 2023
  a3113: "m3", // MacBook Air 13" 2024
  a3114: "m3", // MacBook Air 15" 2024
  a2918: "m3", // MacBook Pro 14" 2023
  a2873: "m3", // iMac 24" 2023
  a2874: "m3", // iMac 24" 2023
};

function readAppleModelNumber(text: string): CpuIdentity | null {
  if (!APPLE_CONTEXT.test(text)) return null;
  const code = /\b(a\d{4})\b/.exec(text)?.[1];
  if (code === "a2338") {
    // La familia sin el modelo: no se valúa como ninguno de los dos, pero se sabe que es Apple Silicon.
    return { brand: "apple", family: "apple-m", model: null, slug: null, label: "Apple M1 o M2", generation: null, socket: null, ramType: null, mobile: false, year: 2020 };
  }
  const chip = code ? APPLE_MODEL_CHIP[code] : undefined;
  return chip ? readApple(`apple ${chip}`) : null;
}

/** El procesador que nombra el texto (ya normalizado), o null. Apple primero: «macbook pro i7» es Intel. */
export function readCpu(raw: string): CpuIdentity | null {
  const text = cpuText(raw);
  const intel = readCoreUltra(text) ?? readIntelCore(text) ?? readCoreSeries(text);
  const ryzen = intel?.slug ? null : readRyzen(text);
  // «i7 Asus Vivobook AMD Ryzen 7 5800H»: el que dice el modelo le gana al que sólo dice la gama.
  if (intel && !(!intel.slug && ryzen?.slug)) return intel;
  return ryzen ?? readCoreM(text) ?? readApple(text) ?? readAppleModelNumber(text) ?? readAmdOther(text) ?? readIntelOther(text) ?? readIntelBare(text) ?? readRyzenShort(text);
}

/**
 * El procesador de un aviso entre el título y la descripción: manda el título, y la descripción lo
 * completa si habla del mismo («i9-13900» arriba y «i9 13900H» abajo, «M3» y «M3 Pro», «i7» e «i7 13ª»).
 */
export function pickCpu(title: CpuIdentity | null, description: CpuIdentity | null): { cpu: CpuIdentity; basis: "title" | "description" } | null {
  if (!title) return description && { cpu: description, basis: "description" };
  if (!description || description.family !== title.family) return { cpu: title, basis: "title" };
  if (!title.slug) return description.slug || (!title.generation && description.generation) ? { cpu: description, basis: "description" } : { cpu: title, basis: "title" };
  const longer = !!description.model && description.model !== title.model && description.model.startsWith(title.model!);
  return { cpu: longer ? description : title, basis: "title" };
}

/** El procesador con modelo exacto de un texto, si lo hay: lo que se busca en un título de pieza. */
export function exactCpu(text: string): CpuIdentity | null {
  const cpu = readCpu(text);
  return cpu?.slug ? cpu : null;
}

// La placa de video de un aviso: NVIDIA (GTX/RTX/GT/MX/Quadro), AMD (RX, Radeon HD/R7/R9), Intel
// Arc, o integrada (Vega, Iris, UHD, la de un Apple M). Todo sobre `norm()`.
//
// Un modelo que se vende con dos memorias (RTX 3060 de 8 y 12 GB, RX 580 de 4 y 8) lleva la VRAM en
// la identidad cuando el texto la dice (`gpu:rtx-3060-12gb`) y además una identidad base sin VRAM
// (`gpu:rtx-3060`) que junta a las dos: la que se usa cuando el aviso no dice cuál es.
import type { GpuIdentity } from "./types";

/** Modelos con dos (o más) memorias en el mercado. */
const DUAL_VRAM = new Set([
  "gtx-1050", "gtx-1060", "rtx-3050", "rtx-3060", "rtx-4060-ti", "rtx-5060-ti", "rx-470", "rx-480", "rx-570", "rx-580", "rx-560", "rx-550",
  "gt-730", "gt-1030", "gtx-960", "gtx-750-ti", "rx-7600-xt", "rx-9060-xt",
]);

/**
 * The most memory each model was ever sold with, desktop or notebook. «GF63 i5 RTX 3050 16GB 512GB
 * SSD» names the machine's RAM right after the card, and no RTX 3050 has 16 GB: a figure above this
 * is not the card's. «4070 Ti Super» (16 GB) is read as a 4070 Ti, hence its 16. A model that is not here keeps the general rule of `build`.
 */
const MAX_VRAM_GB: Readonly<Record<string, number>> = {
  "rtx-2050": 4, "rtx-2060": 12, "rtx-2060-super": 8, "rtx-2070": 8, "rtx-2070-super": 8, "rtx-2080": 8, "rtx-2080-super": 8, "rtx-2080-ti": 11,
  "rtx-3050": 8, "rtx-3050-ti": 4, "rtx-3060": 12, "rtx-3060-ti": 8, "rtx-3070": 8, "rtx-3070-ti": 8, "rtx-3080": 16, "rtx-3080-ti": 16,
  "rtx-4050": 6, "rtx-4060": 8, "rtx-4060-ti": 16, "rtx-4070": 12, "rtx-4070-super": 12, "rtx-4070-ti": 16,
  "rtx-5050": 8, "rtx-5060": 8, "rtx-5060-ti": 16, "rtx-5070": 12,
  "gtx-1050": 4, "gtx-1050-ti": 4, "gtx-1060": 6, "gtx-1070": 8, "gtx-1070-ti": 8, "gtx-1080": 8, "gtx-1080-ti": 11,
  "gtx-1630": 4, "gtx-1650": 4, "gtx-1650-super": 4, "gtx-1650-ti": 4, "gtx-1660": 6, "gtx-1660-super": 6, "gtx-1660-ti": 6,
  "rx-5500": 8, "rx-5500-xt": 8, "rx-5600": 6, "rx-5600-xt": 6, "rx-5700": 8, "rx-5700-xt": 8, "rx-6400": 4, "rx-6500-xt": 8, "rx-6600": 8, "rx-6600-xt": 8, "rx-6650-xt": 8,
};

const NVIDIA_NUMBER = "(1050|1060|1070|1080|1630|1650|1660|2060|2070|2080|3050|3060|3070|3080|3090|4060|4070|4080|4090|5050|5060|5070|5080|5090)";
/** Marcas y líneas que un vendedor pega al modelo: «3070msi», «rx580xfx», «gtx1070strix», «gt1030ddr4». */
const GLUED = "(?=(?:msi|asus|xfx|evga|zotac|gigabyte|sapphire|galax|palit|pny|strix|nitro|rog|tuf|gaming|ventus|ddr|gddr|ram|de\\s))";
const GPU_LABEL = "(?:(?:placa|tarjeta|targeta)\\s*(?:de\\s*)?(?:video|grafica)|gg?rafica|gpu|nvidia|geforce)";

/** Cómo se escribe una placa en un aviso, llevado a una sola forma. Medido sobre el catálogo entero (25/12/2026). */
const GPU_SPELLING: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:nvidea|nvida|nvdia|nividia|nvidida|invidia|envidia|nvidiia)\b/g, "nvidia"], [/\b(?:geoforce|geforge|gforce|geforcee|gefforce|geforse|g[et]\s+force)\b/g, "geforce"],
  [/\brxt(?=\s*\d{4})/g, "rtx"], [/\bgtx\s+geforce(?=\s*\d)/g, "gtx"], [/(?<=\b(?:msi|xfx)\s*)r(?=7[79][05]0(?!\d))/g, "hd "],
  [/\b(?:radeom|readon|raedon|radion|radeonn|redeon|raderon)\b/g, "radeon"], [/\b(radeon|geforce)\s+(?:tm|r)\b/g, "$1"],
  [/(?<=\d\s?gb?)(?=(?:rtx|gtx|rx)\s*\d)/g, " "], [/\brx\s*[.:]\s*(?=\d{3,4}(?!\d))/g, "rx "], [/\brk\s*(?=[56][5-9]\d{1,2}(?!\d))/g, "rx "],
  [new RegExp(`\\b(rtx|gtx|rx|gt)\\s*-?\\s*(\\d{3,4})\\s*(ti|super|xt)?${GLUED}`, "g"), "$1 $2 $3 "],
  [new RegExp(`(?<![0-9a-z.,])${NVIDIA_NUMBER}\\s*(ti|super)?(?=(?:msi|asus|evga|zotac|gigabyte|galax|palit|pny)\\b)`, "g"), "$1 $2 "],
  // «RTX EVGA 2060 6gb»: la marca entre la serie y el número.
  [/\b(rtx|gtx|rx)\s+(?:(?:evga|msi|asus|gigabyte|zotac|palit|pny|galax|gainward|sapphire|xfx|asrock|powercolor)\s+)+(?=\d{3,4}(?!\d))/g, "$1 "],
  // «2060 rtx super»; una serie equivocada («GTX 3060», «RTX 1660 Ti») no cambia de qué placa se habla.
  [/(?<![0-9])(\d{4})\s*(rtx|gtx)\s*(super|ti)(?![a-z])/g, "$2 $1 $3"],
  [/\bgtx\s*-?\s*(?=(?:20[5-8]0|30[5-9]0|40[5-9]0|50[5-9]0)(?!\d))/g, "rtx "], [/\brtx\s*-?\s*(?=(?:10[5-8]0|16[356]0|750\s*ti|9[5-8]0)(?!\d))/g, "gtx "],
  // «Radeon RX 560X» es la RX 560 de las notebooks; «RX 6600S» y «RX 7700S» también son de notebook.
  [/\brx\s*-?\s*(5[4-9]0)x(?![a-z0-9])/g, "rx $1"], [/\brx\s*-?\s*([67][67]00)s(?![a-z0-9])/g, "rx $1m"],
  // «placa de video 710 2gb», «gráfica 1030 de 2 GB», «GeForce 210», «G210»: la serie GT sin decirla.
  [new RegExp(`(${GPU_LABEL}\\s*:?\\s*(?:nvidia\\s*|geforce\\s*|asus\\s*|msi\\s*|gigabyte\\s*|evga\\s*|zotac\\s*)*)(?=(?:210|610|710|720|730|1030)(?![a-z0-9]))`, "g"), "$1 gt "],
  [new RegExp(`(${GPU_LABEL}\\s*:?\\s*(?:nvidia\\s*|geforce\\s*|asus\\s*|msi\\s*|gigabyte\\s*|evga\\s*|zotac\\s*)*)(?=(?:760|770|780|9[5-8]0)(?![a-z0-9]))`, "g"), "$1 gtx "],
  [/\bgeforce\s*(8[1-4]0|9[1-4]0)(?![a-z0-9])/g, "geforce $1m"],
  [/(?<![a-z0-9]|logitech\s*|mouse\s*)[gn]\s?210(?![a-z0-9])/g, "gt 210"],
  // «650 ti», «780 ti» sin serie: el «ti» no lo lleva otra cosa.
  [/(?<![0-9a-z.,$-])(?<!gtx\s*)((?:6[5-7]0|750|780)\s*ti)(?![a-z0-9])/g, "gtx $1"],
];
const gpuText = (text: string): string => GPU_SPELLING.reduce((out, [pattern, to]) => out.replace(pattern, to), text).replace(/ {2,}/g, " ");

function nvidiaYear(series: string, number: number): number | null {
  if (series === "rtx") return number >= 5000 ? 2025 : number >= 4000 ? 2022 : number >= 3000 ? 2020 : 2018;
  if (series === "gtx") return number >= 1600 ? 2019 : number >= 1000 ? 2016 : number >= 900 ? 2014 : number >= 700 ? 2013 : null;
  return null;
}

function amdYear(number: number): number | null {
  if (number >= 9000) return 2025;
  if (number >= 7000) return 2022;
  if (number >= 6000) return 2020;
  if (number >= 5000) return 2019;
  if (number >= 500) return 2017;
  if (number >= 400) return 2016;
  return null;
}

/**
 * La VRAM escrita cerca del modelo («rtx 3060 12gb», «rx 580 8gb»). Un número seguido de «ram» o
 * «ddr4» es la memoria del sistema («Rtx 4050 16gb Ram»), y más de 16 GB sólo existe en la gama x90
 * y la RX 7900 («Legion Pro 5 – RTX 5070 – 32GB» son 32 GB de RAM). «RTX 2060 6gb / Ram: 32gb» en dos
 * renglones: con dos puntos, «ram» es el rótulo de lo que sigue.
 */
function vramNear(text: string, start: number, end: number): number | null {
  const after = text.slice(end, end + 24);
  const match = /^\s*(?:ti\b|super\b|xt\b|oc\b|de\b|\s)*\s*(\d{1,2})\s*(?:gb|g\b)(?!\s*(?:de\s*)?(?:ram(?!\s*:)|ddr|memoria(?!\s*de\s*video|\s*(?:ram\s*)?:)))/.exec(after)
    ?? /^[^,/+]{0,14}?\b(\d{1,2})\s*gb\s*(?:gddr\d|vram|de\s*video)/.exec(after);
  const value = match ? Number(match[1]) : NaN;
  return [1, 2, 3, 4, 6, 8, 10, 11, 12, 16, 20, 24, 32].includes(value) ? value : null;
}

const validRtx = (n: number): boolean => [2050, 2060, 2070, 2080, 3050, 3060, 3070, 3080, 3090, 4050, 4060, 4070, 4080, 4090, 5050, 5060, 5070, 5080, 5090].includes(n);
const validGtx = (n: number): boolean => (n >= 450 && n <= 1080 && n % 10 === 0) || [1630, 1650, 1660].includes(n);
const validGt = (n: number): boolean => [210, 220, 240, 430, 440, 520, 530, 545, 610, 620, 630, 640, 710, 720, 730, 740, 1030].includes(n);
const validRx = (n: number): boolean =>
  [460, 470, 480, 540, 550, 560, 570, 580, 590, 640, 5300, 5500, 5600, 5700, 6300, 6400, 6500, 6550, 6600, 6650, 6700, 6750, 6800, 6900, 6950, 7600, 7700, 7800, 7900, 9060, 9070].includes(n);

/**
 * El número sin su serie cuando algo dice que es una placa: el rótulo («Gráfica ASUS ROG STRIX 3070 Ti»,
 * «GPU: MSI 1660 Super», «RTX MSI 3060») o, en NVIDIA, el sufijo «Ti»/«Super», que ninguna otra cosa
 * lleva («pc gamer 3060ti»). Sin nada de eso un «1080» es una resolución.
 */
const labeled = (series: string, number: string, brands = ""): RegExp =>
  new RegExp(
    `(?<![a-z])(?:(?:placa|tarjeta|targeta)\\s*(?:de\\s*)?video|(?:(?:placa|tarjeta|targeta)\\s*)?gg?rafica|gpu|${series})\\s*[:\\-]?\\s*` +
      `(?:(?:de|dedicada|nvidia|amd|${brands}asus|msi|gigabyte|zotac|evga|palit|pny|galax|inno3d|gainward|colorful|sapphire|powercolor|xfx|asrock|rog|tuf|strix|ventus|gaming|aorus|eagle|windforce|dual|phoenix|suprim|trio|nitro\\+?|pulse)\\s+){0,5}` +
      `${number}(?![a-z0-9])`
  );
const NVIDIA_LABELED = labeled("rtx|gtx|nvidia|geforce|gforce", `${NVIDIA_NUMBER}\\s*(ti|super)?`, "geforce|gforce|rtx|gtx|");
/** «Con una 3080 EVGA FTW»: la marca después del número. Sin la 1080, que es también una resolución. */
const NVIDIA_BRANDED = new RegExp(`(?<![0-9a-z.,$])(?!1080)${NVIDIA_NUMBER}\\s*(ti|super)?(?=\\s+(?:evga|msi|zotac|gigabyte|palit|pny|galax|gainward|founders)\\b)`);
/** Una lista («5070 / 5070 Ti / 5080») es un catálogo de tienda: no dice cuál es la del aviso. */
const NVIDIA_SUFFIXED = new RegExp(`(?<![0-9a-z.,$])(?<!\\d{4}\\s*/\\s*)${NVIDIA_NUMBER}\\s*(ti|super)(?![a-z0-9])(?!\\s*/\\s*\\d{4}(?!\\d))`);
// «Radeon 7700» a secas es la HD 7700 de 2012, y «RTX 570» puede ser una GTX o una RX: ésas no alcanzan.
const AMD_SERIES = "(5500|5600|5700|6400|6500|6600|6650|6700|6750|6800|6900|6950|7600|7700|7800|7900|9060|9070)";
const AMD_LABELED = [
  labeled("rx|radeon|rtx|gtx", `${AMD_SERIES}\\s*(xtx|xt|gre)`, "radeon|rx|rtx|gtx|"),
  labeled("rx(?:\\s*radeon)?", `${AMD_SERIES}()`, "rx|"),
  labeled("rx|radeon", "(470|480|550|560|570|580|590)()", "radeon|rx|"),
];

function build(
  brand: GpuIdentity["brand"],
  base: string,
  model: string,
  vramGb: number | null,
  year: number | null,
  mobile: boolean
): GpuIdentity {
  if (vramGb && vramGb > 16 && !/90|7900|titan|quadro/i.test(model)) vramGb = null;
  if (vramGb && vramGb > (MAX_VRAM_GB[base] ?? Infinity)) vramGb = null;
  const dual = DUAL_VRAM.has(base);
  const slug = dual && vramGb ? `gpu:${base}-${vramGb}gb` : `gpu:${base}`;
  return {
    brand,
    model,
    slug: mobile ? null : slug,
    baseSlug: mobile ? null : `gpu:${base}`,
    label: `${brand === "nvidia" ? "NVIDIA " : brand === "amd" ? "AMD " : "Intel "}${model}${vramGb ? ` ${vramGb} GB` : ""}${mobile ? " (de notebook)" : ""}`,
    vramGb,
    integrated: false,
    mobile,
    year,
  };
}

/** Una placa que sólo existe en notebooks, o que nunca tuvo pieza suelta con precio: modelo sí, identidad de pieza no. */
const namedOnly = (brand: "nvidia" | "amd", model: string, vramGb: number | null, mobile: boolean): GpuIdentity => ({
  brand, model, slug: null, baseSlug: null, label: `${brand === "nvidia" ? "NVIDIA" : "AMD"} ${model}${vramGb ? ` ${vramGb} GB` : ""}${mobile ? " (de notebook)" : ""}`,
  vramGb, integrated: false, mobile, year: null,
});
/** Las GeForce de notebook sin GTX: «Nvidia 940MX», «GeForce 830M», «GT750M». */
const GEFORCE_MOBILE = /(?:(?<![a-z])(?:geforce\s*|nvidia\s*)?gt\s*-?\s*|\bgeforce\s*|\bnvidia\s*)([2-9]\d[05]mx?)(?![a-z0-9]|\.\s?2)|(?<![0-9a-z.,]|radeon\s*|\ba\s*)((?:8[1-4]0|9[1-4]0)mx?)(?![a-z0-9]|\.\s?2)/;
/** Placas de trabajo: «Quadro K4000M», «Nvidia T1200», «RTX A2000». */
const QUADRO = /\bquadro\s*(?:series\s*|nvidia\s*)?((?:nvs|rtx|fx)?\s*[kpmt]?\d{3,4}m?)(?![a-z0-9])/;
const WORKSTATION = /\bnvidia\s*(?:geforce\s*)?([kmpt]\d{3,4}m?|nvs\s*\d{3,4}m?)(?![a-z0-9]|\s*(?:gb|mb))|(?<![a-z0-9])(p[1246]\d00m?|p6[02]0|k[1-6][16]00m?|t(?:500|550|600|1000|1200|2000))(?=\s*(?:de\s*)?\d\s*gb)/;
const RTX_PRO = /\brtx\s*-?\s*(a\d{3,4}|pro\s*\d{4}|[2-6]000)(?:\s*ada)?(?![a-z0-9])/;

/** `suffixed`: aceptar también un «3060ti» suelto, sin serie ni rótulo. Es la última lectura de `readGpu`. */
function readNvidia(text: string, suffixed = false): GpuIdentity | null {
  const direct = /(?<![a-z])(?!gt\s*-?\s*\d{3}mx?(?![a-z0-9]))(rtx|gtx|gt)\s*-?\s*(\d{3,4})\s*(ti|super|s)?(m(?!\.\s?2))?(?![a-z0-9])/.exec(text);
  // «2070rtx», «3060 rtx»: el número antes de la serie.
  const reversed = direct ? null : new RegExp(`(?<![0-9])${NVIDIA_NUMBER}\\s*(ti|super)?\\s*(rtx|gtx)(?![a-z])`).exec(text);
  // «Nvidia 4070ti 12gb», «geforce 1660 super», y el número pelado con su VRAM («1060 6gb»).
  const named = direct || reversed ? null : /\b(?:nvidia|geforce)\s*(?:geforce\s*)?(\d{4})\s*(ti|super)?(?![a-z0-9])/.exec(text)
    ?? /(?<![0-9a-z.,])(1050|1060|1070|1080|1650|1660|2060|2070|2080|3050|3060|3070|3080|3090|4060|4070|4080|4090|5060|5070|5080|5090)\s*(ti|super)?\s*(?=\d{1,2}\s*gb\b)/.exec(text)
    ?? NVIDIA_BRANDED.exec(text) ?? NVIDIA_LABELED.exec(text) ?? (suffixed ? NVIDIA_SUFFIXED.exec(text) : null);
  if (named) {
    const number = Number(named[1]);
    const series = number >= 2000 ? "rtx" : "gtx";
    if (series === "rtx" ? validRtx(number) : validGtx(number)) {
      const variant = named[2] ?? "";
      const base = `${series}-${number}${variant ? `-${variant}` : ""}`;
      const model = `${series.toUpperCase()} ${number}${variant ? ` ${variant === "ti" ? "Ti" : "Super"}` : ""}`;
      return build("nvidia", base, model, vramNear(text, named.index, named.index + named[0].length), nvidiaYear(series, number), false);
    }
  }
  let series: string, number: number, variant: string, mobileSuffix: boolean, start: number, end: number;
  if (direct) {
    [series, number, variant, mobileSuffix] = [direct[1]!, Number(direct[2]), direct[3] ?? "", !!direct[4]];
    [start, end] = [direct.index, direct.index + direct[0].length];
  } else if (reversed) {
    [series, number, variant, mobileSuffix] = [reversed[3]!, Number(reversed[1]), reversed[2] ?? "", false];
    [start, end] = [reversed.index, reversed.index + reversed[0].length];
  } else {
    const mx = /(?<![a-z0-9]|cougar\s*)mx\s*-?\s*(110|130|150|230|250|330|350|450|550|570)(?![0-9])/.exec(text);
    if (mx) {
      return { brand: "nvidia", model: `MX${mx[1]}`, slug: null, baseSlug: null, label: `NVIDIA MX${mx[1]} (de notebook)`, vramGb: null, integrated: false, mobile: true, year: null };
    }
    const geforceMobile = GEFORCE_MOBILE.exec(text);
    if (geforceMobile) return namedOnly("nvidia", (geforceMobile[1] ?? geforceMobile[2])!.toUpperCase(), vramNear(text, geforceMobile.index, geforceMobile.index + geforceMobile[0].length), true);
    const quadro = QUADRO.exec(text) ?? WORKSTATION.exec(text);
    if (quadro) {
      const number = (quadro[1] ?? quadro[2])!.replace(/\s+/g, " ").trim();
      return build("nvidia", `quadro-${number.replace(/ /g, "-")}`, `Quadro ${number.toUpperCase()}`, vramNear(text, quadro.index, quadro.index + quadro[0].length), null, /m$/.test(number));
    }
    const pro = RTX_PRO.exec(text);
    if (pro) {
      const number = pro[1]!.replace(/\s+/g, " ");
      return build("nvidia", `rtx-${number.replace(/ /g, "-")}`, `RTX ${number.toUpperCase()}`, vramNear(text, pro.index, pro.index + pro[0].length), null, false);
    }
    // «GeForce 9500 GT», «8400 GS», «GTS 450»: las de antes de 2011.
    const gts = /\bgts\s*-?\s*(150|240|250|450)(?![0-9])/.exec(text);
    if (gts) return namedOnly("nvidia", `GTS ${gts[1]}`, null, false);
    const old = /(?<![0-9a-z.,$])([6789][2-8]00)\s*(gt|gs|gtx|gso)(?![a-z0-9])/.exec(text) ?? /\b(?:geforce|nvidia)\s*([6789][2-8]00)(m)?(?![a-z0-9])/.exec(text);
    if (old) return namedOnly("nvidia", `GeForce ${old[1]}${old[2] === "m" ? "M" : old[2] ? ` ${old[2].toUpperCase()}` : ""}`, null, old[2] === "m");
    const geforce = /\bgeforce\s*(\d{3})\b/.exec(text);
    if (geforce && validGt(Number(geforce[1]))) return build("nvidia", `gt-${geforce[1]}`, `GT ${geforce[1]}`, null, null, false);
    return null;
  }
  const valid = series === "rtx" ? validRtx(number) : series === "gtx" ? validGtx(number) : validGt(number);
  if (!valid) return null;
  const variantSlug = variant === "s" ? "super" : variant;
  const base = `${series}-${number}${variantSlug ? `-${variantSlug}` : ""}`;
  const model = `${series.toUpperCase()} ${number}${variantSlug ? ` ${variantSlug === "ti" ? "Ti" : "Super"}` : ""}${mobileSuffix ? "M" : ""}`;
  return build("nvidia", base, model, vramNear(text, start, end), nvidiaYear(series, number), mobileSuffix);
}

/** Las Radeon HD que fueron placas. Las de una APU (HD 6310, 7340, 8330…) son integradas. */
const RADEON_HD = /^(?:4[356]50|4670|4680|4[78][5-7]0|5[45][57]0|5450|5[678][57]0|6[34]50|6370|64[79]0|65[57]0|6[67][3579]0|68[57]0|69[579]0|74[57]0|75[057]0|76[57]0|77[579]0|7700|78[57]0|79[57]0|8[34][579]0|85[57]0|86[79]0|87[3579]0|88[57]0)$/;

function readAmd(text: string): GpuIdentity | null {
  // «Radeon RX 500 series RX 570»: el primero que es un modelo.
  const rx = [...text.matchAll(/(?<![a-z])rx\s*(?:radeon\s*)?-?\s*(\d{3,4})(?:(m)|\s*(xtx|xt|gre))?(?![a-z0-9])/g)].find((match) => validRx(Number(match[1])));
  if (rx) {
    const number = Number(rx[1]);
    const mobile = !!rx[2];
    const variant = rx[3] ?? "";
    const base = `rx-${number}${variant ? `-${variant}` : ""}`;
    const model = `RX ${number}${mobile ? "M" : ""}${variant ? ` ${variant.toUpperCase()}` : ""}`;
    return build("amd", base, model, vramNear(text, rx.index, rx.index + rx[0].length), amdYear(number), mobile);
  }
  // «Amd 9070», «radeon 6600 xt»: sin «rx», con la marca delante y un número que sólo es de RX
  // (5600/7600/7700… también son Ryzen: «Amd 5600» es casi siempre el procesador).
  const bare = /\b(?:amd|radeon)\s*(?:radeon\s*)?(6400|6500|6650|6700|6750|6800|6900|6950|9060|9070)\s*(xtx|xt|gre)?(?![a-z0-9])/.exec(text);
  if (bare) {
    const number = Number(bare[1]);
    const variant = bare[2] ?? "";
    return build("amd", `rx-${number}${variant ? `-${variant}` : ""}`, `RX ${number}${variant ? ` ${variant.toUpperCase()}` : ""}`, vramNear(text, bare.index, bare.index + bare[0].length), amdYear(number), false);
  }
  const vega = /\brx\s*vega\s*(56|64)\b/.exec(text);
  if (vega) return build("amd", `rx-vega-${vega[1]}`, `RX Vega ${vega[1]}`, null, 2017, false);
  if (/\bradeon\s*vii(?![a-z])/.test(text)) return build("amd", "radeon-vii", "Radeon VII", 16, 2019, false);
  const near = (match: RegExpExecArray): number | null => vramNear(text, match.index, match.index + match[0].length);
  const pro = /\bradeon\s*pro\s*(4[56][05]|5[568]0|555|5[3-7]00|wx?\s*\d{4})(x|m|xt)?(?![a-z0-9])|\bradeon\s*(5[3-6]00)(m)(?![a-z0-9])|(?<![a-z0-9])(5[356]00)(m)\s*(?=\d\s*gb)/.exec(text);
  if (pro) return namedOnly("amd", `Radeon Pro ${(pro[1] ?? pro[3] ?? pro[5])!.toUpperCase()}${(pro[2] ?? pro[4] ?? pro[6] ?? "").toUpperCase()}`, near(pro), !/^w/.test(pro[1] ?? ""));
  // «Radeon R7 240», «R9 380X», «R7 M360»: la serie R con su número. «Radeon R5» a secas es la integrada de una APU.
  const r = /(?<![a-z0-9])r([579])\s*-?\s*(m\s?[2-4]\d[05]x?|2[3-9][05]x?|3[4-9]0x?|43[05]|450|[234]00(?=\s*(?:series?|serie|de)?\b)|fury\s*x?|nano)(?![a-z0-9])/.exec(text);
  if (r) {
    const raw = `R${r[1]} ${r[2]!.replace(/\s+/g, "").toUpperCase()}`;
    const mobile = /\sM/.test(raw);
    return mobile ? namedOnly("amd", `Radeon ${raw}`, near(r), true) : build("amd", `radeon-${raw.toLowerCase().replace(" ", "-")}`, `Radeon ${raw}`, near(r), null, false);
  }
  const hd = /(?<!intel\s*)\b(?:radeon\s*(?:hd\s*)?|(?:ati\s*)?hd\s*)(\d{4})(m)?(?![a-z0-9])/.exec(text);
  if (hd && RADEON_HD.test(hd[1]!)) {
    if (hd[2]) return namedOnly("amd", `Radeon ${hd[1]}M`, near(hd), true);
    return build("amd", `radeon-${hd[1]}`, `Radeon ${hd[1]}`, near(hd), null, false);
  }
  // «Radeon 530 2GB»: la dedicada de las notebooks de 2017 a 2019.
  const mobile = /\bradeon\s*(5[234][05]x?|6[1-3][05]|3[46]0x)(?![a-z0-9])/.exec(text);
  if (mobile) return namedOnly("amd", `Radeon ${mobile[1]!.toUpperCase()}`, near(mobile), true);
  for (const pattern of AMD_LABELED) {
    const match = pattern.exec(text);
    if (!match) continue;
    const variant = match[2] ?? "";
    return build("amd", `rx-${match[1]}${variant ? `-${variant}` : ""}`, `RX ${match[1]}${variant ? ` ${variant.toUpperCase()}` : ""}`, vramNear(text, match.index, match.index + match[0].length), amdYear(Number(match[1])), false);
  }
  const firepro = /\bfirepro\s*([wv]\d{4})\b/.exec(text);
  if (firepro) return build("amd", `firepro-${firepro[1]}`, `FirePro ${firepro[1]!.toUpperCase()}`, null, null, false);
  return null;
}

function readIntelArc(text: string): GpuIdentity | null {
  // Sólo los que existen: «Socket Intel B760» es el chipset de una mother.
  const arc = /\b(?:arc\s*|intel\s*)(a(?=[357][1357]0|[35]80)|b(?=5[78]0))(\d{3})\b/.exec(text);
  if (!arc) return null;
  const model = `Arc ${arc[1]!.toUpperCase()}${arc[2]}`;
  return build("intel", `arc-${arc[1]}${arc[2]}`, model, vramNear(text, arc.index, arc.index + arc[0].length), arc[1] === "b" ? 2024 : 2022, false);
}

const INTEGRATED = new RegExp(
  "\\b(" +
    [
      "(?:rx\\s*)?vega\\s*(?:3|6|7|8|10|11|graphics|integrad[oa]s?)(?![0-9])", "radeon\\s*(?:graphics|vega|integrad[oa]s?|r[2-7](?!\\s*-?\\s*m?\\d{3})|[6-8]\\d0m|hd\\s*(?:graphics|[678]\\d{3}[dg]?))",
      "iris\\s*(?:xe|plus|pro)?", "uhd\\s*(?:graphics|\\d{3})?", "intel\\s*(?:r\\s*)?(?:u?hd|graphics|arc\\s*(?:1[34]0[vt]|graphics|integrad[oa]))", "(?:u?hd|arc)\\s*graphics(?:\\s*\\d{3,4})?",
      "(?:graficos?|video|gpu|(?:tarjeta|placa)\\s*(?:de\\s*video|grafica)?|grafica)\\s*:?\\s*(?:de\\s*video\\s*)?(?:son\\s*|es\\s*)?(?:amd\\s*|intel\\s*)?integrad[oa]s?", "graficos?\\s*:?\\s*(?:amd\\s*)?radeon(?!\\s*(?:pro|rx|r?\\s*-?\\d{3}))",
      "amd\\s*radeon(?!\\s*(?:pro|rx|r?\\s*-?\\d|vii))",
    ].join("|") +
    ")(?![a-z])"
);

/** Una integrada nombrada en el texto. */
function readIntegrated(text: string): GpuIdentity | null {
  const match = INTEGRATED.exec(text);
  if (!match) return null;
  const raw = match[1]!;
  const brand = /vega|radeon/.test(raw) ? "amd" : "intel";
  const vega = /vega\s*(\d*)/.exec(raw);
  const label = vega ? `Radeon Vega${vega[1] ? ` ${vega[1]}` : ""}` : /radeon/.test(raw) ? "AMD Radeon" : /arc/.test(raw) ? "Intel Arc" : /intel\s*(?:r\s*)?graphics/.test(raw) ? "Intel Graphics" : /iris/.test(raw) ? "Intel Iris" : /uhd|hd/.test(raw) ? "Intel HD/UHD" : "Gráficos integrados";
  return { brand, model: null, slug: null, baseSlug: null, label: `${label} (integrada)`, vramGb: null, integrated: true, mobile: false, year: null };
}

/** «Notebook Asus TUF Gaming F15 i5 16gb 512gb 3050»: en una notebook para jugar ese número es la placa. */
function readGamingNotebook(text: string): GpuIdentity | null {
  if (!/\b(?:gamer|gaming|rog|tuf|nitro|victus|omen|legion|loq|predator|katana|cyborg?|alienware)\b/.test(text)) return null;
  const match = new RegExp(`(?<![0-9a-z.,$-])(?!1080)${NVIDIA_NUMBER}\\s*(ti|super)?(?![0-9a-z%]|\\s*(?:usd|dolares|pesos|mah|rpm|mhz|x\\s))`).exec(text);
  return match ? readNvidia(`${Number(match[1]) >= 2000 ? "rtx" : "gtx"} ${match[1]} ${match[2] ?? ""}${text.slice(match.index + match[0].length, match.index + match[0].length + 24)}`) : null;
}

/**
 * Una dedicada que el aviso no llama por su modelo («Acer Nitro con RTX», «tarjeta Nvidia de 2 GB»,
 * «video dedicada»): se sabe que está y no cuál es. Sin esto se publicaba la integrada del procesador.
 */
const VIDEO = "(?:(?:placa|tarjeta|targeta)s?\\s*(?:de\\s*)?(?:video|graficas?)|(?<!interfaz\\s*)graficas?|gpu)";
const MAKER = "(?:msi|asus|gigabyte|evga|zotac|sapphire|shappire|xfx|palit|pny|galax|asrock)";
/** De la más clara a la más vaga: una marca de placas, una Radeon con su memoria, la palabra con la suya. */
const UNNAMED: readonly RegExp[] = [
  /\b(rtx|gtx|geforce|nvidia|quadro)(?!\s*-?\s*\d{3,4}(?!\s*(?:mb|gb))|[a-z])/g,
  /\bradeon\s*(?:(?:rx\s*|pro\s*)?(?:de\s*)?(?:[4-9]|1[026])\s*gb(?!\s*(?:de\s*)?(?:ram|ddr|memoria|ssd))|(?:pro|rx)(?!\s*-?\s*\d|[a-z]|\s*vega))/g,
  new RegExp(
    [
      `\\b(?:${VIDEO}|graficos?|video)\\s*:?\\s*(?:[a-z0-9]+\\s+){0,3}?dedicad[oa]s?\\b`,
      `\\b${VIDEO}\\s*:?\\s*(?:de\\s*|con\\s*)?[1-9]\\d?\\s*gb?(?![a-z0-9])(?!\\s*(?:de\\s*)?(?:ram|memoria\\s*ram|compartid|integrad))`,
      `(?<![0-9])[1-9]\\d?\\s*gb\\s*(?:de\\s*)?(?:vram|${VIDEO})(?!\\s*:?\\s*(?:integrad|compartid|dedicada\\s*:))\\b`,
      `\\b${VIDEO}\\s*:?\\s*${MAKER}\\b`,
    ].join("|"),
    "g"
  ),
];
/** «Admite placas Nvidia», «para agregar una gráfica dedicada», «necesita placa»: la que NO está. */
const HYPOTHETICAL =
  /\b(?:(?:agrega[rn]|suma[rn]|incorpora[rn]|coloca[rn]|poner|poniendo|instala[rn]|actualiza[rn])\w*|agregale|ponele|instalale|soport\w*|admite\w*|acept\w*|permite\w*|necesi\w*|requier\w*|quier\w*|falta\w*|futur\w*|upgrade|posibilidad|opcion\w*|compatible\w*|(?:permut\w*|cambio)\s+(?:solo\s+)?por|sin|no|ni|busco|adaptador)\b[^.;/,()|]{0,45}$|\bpara\b[^.;/,()|]{0,20}$/;

/** «Tarjeta gráfica dedicada: no tiene». «Gráfica nvidia no cuenta con batería» habla de otra cosa. */
const DENIED = /^\s*(?:[:-]\s*(?:no(?!\s+(?:es\s+)?(?:integrad|compartid))|sin|ningun[ao]?)(?![a-z])|no(?:\s+(?:tiene|trae|posee|viene|incluye|incluid[ao]))?\s*(?:[.,;|]|$))/;
/** «La vendo porque voy a cambiar a una notebook gamer … con gráfica dedicada»: es la próxima. */
const NEXT_MACHINE = /\b(?:cambi\w+|pas(?:ar(?:me)?|o|e))\s+a\s+(?:una?|otr[ao])\b[^.;|]*$/;

function readUnnamed(text: string): GpuIdentity | null {
  const integrated = readIntegrated(text);
  for (const [clue, pattern] of UNNAMED.entries()) {
    for (const match of text.matchAll(pattern)) {
      if (HYPOTHETICAL.test(text.slice(Math.max(0, match.index - 60), match.index))) continue;
      const found = match[0];
      if (DENIED.test(text.slice(match.index + found.length)) || NEXT_MACHINE.test(text.slice(Math.max(0, match.index - 110), match.index))) continue;
      // Una integrada nombrada pesa más que una placa sin marca, salvo que se la llame dedicada.
      if (clue === 2 && integrated && (!/dedicad/.test(found) || /vram/.test(found))) continue;
      const nvidia = clue === 0 || /nvidia|geforce/.test(found);
      const amd = !nvidia && /\b(?:amd|radeon|sapphire|shappire|xfx)\b/.test(found);
      const series = match[1] === "rtx" || match[1] === "gtx" ? ` ${match[1].toUpperCase()}` : "";
      // «16gb tarjeta de video»: el número de adelante es la RAM, salvo «4 GB de video» o «4 GB VRAM».
      const inside = /^\d/.test(found) ? /^(\d{1,2})\s*gb\s*(?:de\s|vram)/.exec(found) : /([1-9]\d?)\s*gb?\b/.exec(found);
      const amount = inside ? Number(inside[1]) : /^\d/.test(found) ? null : vramNear(text, match.index, match.index + found.length);
      const vram = amount && amount <= 16 ? amount : null;
      return {
        brand: amd ? "amd" : "nvidia", model: null, slug: null, baseSlug: null,
        label: `${nvidia ? `NVIDIA${series}` : amd ? "AMD Radeon" : "Placa de video dedicada"}${vram ? ` ${vram} GB` : ""} (modelo sin indicar)`,
        vramGb: vram, integrated: false, mobile: false, year: null,
      };
    }
  }
  return null;
}

/**
 * La placa de video que nombra el texto (normalizado). `notebook` marca la dedicada como de
 * notebook: una «RTX 4050» en una laptop no se vende suelta y no se valúa como la de escritorio.
 */
export function readGpu(raw: string, notebook = false): GpuIdentity | null {
  // «No tiene gráficos integrados, necesita placa»: no es una integrada.
  const text = gpuText(raw).replace(/\b(?:no\s+(?:tiene|trae|posee|incluye|cuenta\s+con)|sin)\s+(?:graficos?|graficas?|video)\s*integrad[oa]s?/g, "#");
  const dedicated = readNvidia(text) ?? readAmd(text) ?? readIntelArc(text) ?? readNvidia(text, true) ?? (notebook ? readGamingNotebook(text) : null);
  if (dedicated) {
    if (!notebook || dedicated.mobile) return dedicated;
    return { ...dedicated, slug: null, baseSlug: null, mobile: true, label: dedicated.label.includes("(de notebook)") ? dedicated.label : `${dedicated.label} (de notebook)` };
  }
  return readUnnamed(text) ?? readIntegrated(text);
}

/**
 * La placa de un aviso entre el título y la descripción: la que dice su modelo le gana a la que no, una
 * dedicada a una integrada, y a igualdad manda el título. La descripción le agrega la memoria a la misma placa.
 */
export function pickGpu(title: GpuIdentity | null, description: GpuIdentity | null): { gpu: GpuIdentity; basis: "title" | "description" } | null {
  const rank = (gpu: GpuIdentity | null): number => (!gpu ? 0 : gpu.integrated ? 1 : gpu.model ? 3 : 2);
  if (!title && !description) return null;
  if (rank(description) > rank(title)) return { gpu: description!, basis: "description" };
  const same = !!description?.vramGb && !title!.vramGb && !title!.integrated && description.model === title!.model;
  return { gpu: same ? description! : title!, basis: "title" };
}

/** Con qué memorias salió de fábrica cada modelo de escritorio. Uno que no está no se completa. */
const FACTORY_DESKTOP: Readonly<Record<string, readonly number[]>> = {
  "gtx-750": [1, 2, 4], "gtx-750-ti": [1, 2, 4], "gtx-760": [2, 4], "gtx-770": [2, 4], "gtx-780": [3, 6], "gtx-780-ti": [3],
  "gtx-660": [2, 3], "gtx-670": [2, 4], "gtx-680": [2, 4], "gtx-950": [2], "gtx-960": [2, 4], "gtx-970": [4], "gtx-980": [4], "gtx-980-ti": [6],
  "gt-1030": [2, 4], "gtx-1050": [2, 3], "gtx-1050-ti": [4], "gtx-1060": [3, 5, 6], "gtx-1070": [8], "gtx-1070-ti": [8], "gtx-1080": [8], "gtx-1080-ti": [11],
  "gtx-1630": [4], "gtx-1650": [4], "gtx-1650-super": [4], "gtx-1660": [6], "gtx-1660-super": [6], "gtx-1660-ti": [6],
  "rtx-2060": [6, 12], "rtx-2060-super": [8], "rtx-2070": [8], "rtx-2070-super": [8], "rtx-2080": [8], "rtx-2080-super": [8], "rtx-2080-ti": [11],
  "rtx-3050": [6, 8], "rtx-3060": [8, 12], "rtx-3060-ti": [8], "rtx-3070": [8], "rtx-3070-ti": [8], "rtx-3080": [10, 12], "rtx-3080-ti": [12], "rtx-3090": [24], "rtx-3090-ti": [24],
  // «4070 Ti Super» (16 GB) se lee como 4070 Ti.
  "rtx-4060": [8], "rtx-4060-ti": [8, 16], "rtx-4070": [12], "rtx-4070-super": [12], "rtx-4070-ti": [12, 16], "rtx-4080": [16], "rtx-4080-super": [16], "rtx-4090": [24],
  "rtx-5050": [8], "rtx-5060": [8], "rtx-5060-ti": [8, 16], "rtx-5070": [12], "rtx-5070-ti": [16], "rtx-5080": [16], "rtx-5090": [32],
  "rx-460": [2, 4], "rx-470": [4, 8], "rx-480": [4, 8], "rx-550": [2, 4], "rx-560": [2, 4], "rx-570": [4, 8], "rx-580": [4, 8], "rx-590": [8], "rx-vega-56": [8], "rx-vega-64": [8],
  "rx-5500-xt": [4, 8], "rx-5600-xt": [6], "rx-5700": [8], "rx-5700-xt": [8],
  "rx-6400": [4], "rx-6500-xt": [4, 8], "rx-6600": [8], "rx-6600-xt": [8], "rx-6650-xt": [8], "rx-6700": [10], "rx-6700-xt": [12], "rx-6750-xt": [12],
  "rx-6800": [16], "rx-6800-xt": [16], "rx-6900-xt": [16], "rx-6950-xt": [16],
  "rx-7600": [8], "rx-7600-xt": [16], "rx-7700-xt": [12], "rx-7800-xt": [16], "rx-7900-gre": [16], "rx-7900-xt": [20], "rx-7900-xtx": [24],
  "rx-9060-xt": [8, 16], "rx-9070": [16], "rx-9070-xt": [16],
  "arc-a380": [6], "arc-a580": [8], "arc-a750": [8], "arc-a770": [8, 16], "arc-b570": [10], "arc-b580": [12],
};
/** Las de notebook: el mismo nombre suele traer menos memoria que la de escritorio. */
const FACTORY_NOTEBOOK: Readonly<Record<string, readonly number[]>> = {
  mx110: [2], mx130: [2, 4], mx150: [2, 4], mx230: [2, 4], mx250: [2, 4], mx330: [2, 4], mx350: [2, 4], mx450: [2], mx550: [2, 4], mx570: [2, 4],
  "gtx-950m": [2, 4], "gtx-960m": [2, 4], "gtx-965m": [2, 4], "gtx-970m": [3, 6], "gtx-980m": [4, 8],
  "gtx-1050": [2, 3, 4], "gtx-1050-ti": [4], "gtx-1060": [3, 6], "gtx-1070": [8], "gtx-1080": [8], "gtx-1650": [4], "gtx-1650-ti": [4], "gtx-1660-ti": [6],
  "rtx-2050": [4], "rtx-2060": [6], "rtx-2070": [8], "rtx-2070-super": [8], "rtx-2080": [8], "rtx-2080-super": [8],
  "rtx-3050": [4, 6], "rtx-3050-ti": [4], "rtx-3060": [6], "rtx-3070": [8], "rtx-3070-ti": [8], "rtx-3080": [8, 16], "rtx-3080-ti": [16],
  "rtx-4050": [6], "rtx-4060": [8], "rtx-4070": [8], "rtx-4080": [12], "rtx-4090": [16],
  "rx-5500m": [4, 8], "rx-5600m": [6], "rx-6500m": [4], "rx-6600m": [8], "rx-6700m": [10], "rx-6800m": [12], "rx-7600m": [8],
  "rtx-5050": [8], "rtx-5060": [8], "rtx-5070": [8, 12], "rtx-5070-ti": [12], "rtx-5080": [16], "rtx-5090": [24],
};

/**
 * La placa con la memoria que el aviso no dice. Un modelo que salió con UNA sola la tiene (`vramInferred`);
 * de uno que salió con varias no se elige: `vramFloorGb` es la menor, el piso que tiene seguro. Va al
 * final de la lectura, después de texto y fotos, y no toca la identidad de pieza (`slug`).
 */
export function withFactoryVram<T extends GpuIdentity>(gpu: T): T {
  const model = gpu.vramGb ? null : gpuModelSlug(gpu);
  const sizes = model ? (gpu.mobile ? FACTORY_NOTEBOOK : FACTORY_DESKTOP)[model] : undefined;
  if (!sizes) return gpu;
  return sizes.length === 1 ? { ...gpu, vramGb: sizes[0]!, vramInferred: true } : { ...gpu, vramFloorGb: Math.min(...sizes) };
}

/** «8GB», «12G», «6 Gb»: una capacidad suelta, que no sea la RAM que piden a cambio («permuto por 8gb RAM»). */
const LONE_GB = /(?<![a-z0-9.,])(\d{1,2})\s*g[bd]?(?![a-z0-9])(?!\s*(?:de\s*)?(?:ram|memoria\s*ram))/g;
/**
 * En el título de una placa SUELTA la memoria puede estar lejos del modelo («RTX 3060 Gaming OC 12G»),
 * y no hay otra pieza a la que atribuirla. Vale si es una sola, y una con la que ese modelo salió.
 */
export function withTitleVram<T extends GpuIdentity>(gpu: T, title: string): T {
  const base = gpu.baseSlug?.replace(/^gpu:/, "");
  if (!base || gpu.vramGb) return gpu;
  const factory = FACTORY_DESKTOP[base];
  const said = new Set([...title.matchAll(LONE_GB)].map((match) => Number(match[1])).filter((gb) => (factory ? factory.includes(gb) : [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 32].includes(gb))));
  if (said.size !== 1) return gpu;
  const { slug, label, vramGb } = build(gpu.brand, base, gpu.model!, [...said][0]!, gpu.year, gpu.mobile);
  return { ...gpu, slug, label, vramGb };
}

/**
 * El MODELO de una placa dedicada como slug (`rtx-4060-ti`, `gtx-970m`, `mx450`, `rx-580`), o null en
 * una integrada. Es la identidad del filtro «Placa de video»: a diferencia de `baseSlug`, vale también
 * para la placa de una notebook, que no se vende suelta y por eso no tiene identidad de pieza.
 */
export function gpuModelSlug(gpu: Pick<GpuIdentity, "model" | "integrated"> | null | undefined): string | null {
  if (!gpu || gpu.integrated || !gpu.model) return null;
  return gpu.model.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || null;
}

/** La integrada de un procesador que la tiene (Ryzen G, Intel sin F, Apple M). */
export function integratedFor(cpu: { brand: string; model: string | null; family: string } | null): GpuIdentity | null {
  if (!cpu?.model) return null;
  const model = cpu.model.toUpperCase();
  if (cpu.brand === "apple") return { brand: "apple", model: null, slug: null, baseSlug: null, label: `GPU del ${cpu.model} (integrada)`, vramGb: null, integrated: true, mobile: false, year: null };
  if (cpu.brand === "amd" && /^\d{4}(G|GE|GT)$/.test(model)) return { brand: "amd", model: null, slug: null, baseSlug: null, label: "Radeon Graphics (integrada)", vramGb: null, integrated: true, mobile: false, year: null };
  if (cpu.brand === "intel" && /^core-/.test(cpu.family) && !/F$/.test(model)) return { brand: "intel", model: null, slug: null, baseSlug: null, label: "Intel HD/UHD (integrada)", vramGb: null, integrated: true, mobile: false, year: null };
  return null;
}

/** ¿Esa placa se vendió alguna vez con `gb` de memoria? Sin saber cuál es, sólo se descarta lo que no tiene ninguna. */
export function vramFits(text: string, gb: number): boolean {
  const model = readGpu(text, true)?.model;
  return gb <= (MAX_VRAM_GB[model ? model.toLowerCase().replace(/m$/, "").replace(/ /g, "-") : ""] ?? 24);
}

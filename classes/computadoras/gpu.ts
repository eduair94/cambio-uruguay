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
  "gt-730", "gt-1030", "gtx-960", "gtx-750-ti", "rx-7600-xt",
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
 * y la RX 7900 («Legion Pro 5 – RTX 5070 – 32GB» son 32 GB de RAM).
 */
function vramNear(text: string, start: number, end: number): number | null {
  const after = text.slice(end, end + 24);
  const match = /^\s*(?:ti\b|super\b|xt\b|oc\b|de\b|\s)*\s*(\d{1,2})\s*(?:gb|g\b)(?!\s*(?:de\s*)?(?:ram|ddr|memoria(?!\s*de\s*video)))/.exec(after)
    ?? /^[^,/+]{0,14}?\b(\d{1,2})\s*gb\s*(?:gddr\d|vram|de\s*video)/.exec(after);
  const value = match ? Number(match[1]) : NaN;
  return [1, 2, 3, 4, 6, 8, 10, 11, 12, 16, 20, 24, 32].includes(value) ? value : null;
}

const validRtx = (n: number): boolean => [2050, 2060, 2070, 2080, 3050, 3060, 3070, 3080, 3090, 4050, 4060, 4070, 4080, 4090, 5050, 5060, 5070, 5080, 5090].includes(n);
const validGtx = (n: number): boolean => (n >= 450 && n <= 1080 && n % 10 === 0) || [1630, 1650, 1660].includes(n);
const validGt = (n: number): boolean => [210, 610, 620, 630, 640, 710, 720, 730, 740, 1030].includes(n);
const validRx = (n: number): boolean =>
  [460, 470, 480, 550, 560, 570, 580, 590, 5500, 5600, 5700, 6400, 6500, 6600, 6650, 6700, 6750, 6800, 6900, 6950, 7600, 7700, 7800, 7900, 9060, 9070].includes(n);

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
const NVIDIA_NUMBER = "(1050|1060|1070|1080|1630|1650|1660|2060|2070|2080|3050|3060|3070|3080|3090|4060|4070|4080|4090|5050|5060|5070|5080|5090)";
const NVIDIA_LABELED = labeled("rtx|gtx|nvidia|geforce|gforce", `${NVIDIA_NUMBER}\\s*(ti|super)?`, "geforce|gforce|rtx|gtx|");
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

/** `suffixed`: aceptar también un «3060ti» suelto, sin serie ni rótulo. Es la última lectura de `readGpu`. */
function readNvidia(text: string, suffixed = false): GpuIdentity | null {
  const direct = /(?<![a-z])(rtx|gtx|gt)\s*-?\s*(\d{3,4})\s*(ti|super|s)?(m(?!\.\s?2))?(?![a-z0-9])/.exec(text);
  // «2070rtx», «3060 rtx»: el número antes de la serie.
  const reversed = direct ? null : /(?<![0-9])(\d{4})\s*(ti|super)?\s*(rtx|gtx)(?![a-z])/.exec(text);
  // «Nvidia 4070ti 12gb», «geforce 1660 super», y el número pelado con su VRAM («1060 6gb»).
  const named = direct || reversed ? null : /\b(?:nvidia|geforce)\s*(?:geforce\s*)?(\d{4})\s*(ti|super)?(?![a-z0-9])/.exec(text)
    ?? /(?<![0-9a-z.,])(1050|1060|1070|1080|1650|1660|2060|2070|2080|3050|3060|3070|3080|3090|4060|4070|4080|4090|5060|5070|5080|5090)\s*(ti|super)?\s*(?=\d{1,2}\s*gb\b)/.exec(text)
    ?? NVIDIA_LABELED.exec(text) ?? (suffixed ? NVIDIA_SUFFIXED.exec(text) : null);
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
    const mx = /(?<![a-z])mx\s*-?\s*(\d{3})(?![0-9])/.exec(text);
    if (mx && /\b(nvidia|geforce|notebook|laptop)\b/.test(text)) {
      return { brand: "nvidia", model: `MX${mx[1]}`, slug: null, baseSlug: null, label: `NVIDIA MX${mx[1]} (de notebook)`, vramGb: null, integrated: false, mobile: true, year: null };
    }
    const quadro = /\bquadro\s*([kpmt]?\d{3,4})\b/.exec(text);
    if (quadro) {
      const model = `Quadro ${quadro[1]!.toUpperCase()}`;
      return build("nvidia", `quadro-${quadro[1]}`, model, vramNear(text, quadro.index, quadro.index + quadro[0].length), null, false);
    }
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

function readAmd(text: string): GpuIdentity | null {
  const rx = /(?<![a-z])rx\s*(?:radeon\s*)?-?\s*(\d{3,4})(?:(m)|\s*(xtx|xt|gre))?(?![a-z0-9])/.exec(text);
  if (rx) {
    const number = Number(rx[1]);
    if (!validRx(number)) return null;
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
  const radeon = /\bradeon\s*(?:hd\s*)?(r[79]\s*\d{3}x?|\d{4})\b/.exec(text);
  if (radeon && !/\bradeon\s*r7\s*(?:graphics|\d\s|$)/.test(text)) {
    const raw = radeon[1]!.replace(/\s+/g, " ").toUpperCase();
    return build("amd", `radeon-${raw.toLowerCase().replace(/\s+/g, "-")}`, `Radeon ${raw}`, vramNear(text, radeon.index, radeon.index + radeon[0].length), null, false);
  }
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
  const arc = /\b(?:arc\s*|intel\s*)([ab])([3-7][0-9]0)\b/.exec(text);
  if (!arc) return null;
  const model = `Arc ${arc[1]!.toUpperCase()}${arc[2]}`;
  return build("intel", `arc-${arc[1]}${arc[2]}`, model, vramNear(text, arc.index, arc.index + arc[0].length), arc[1] === "b" ? 2024 : 2022, false);
}

const INTEGRATED = /\b(vega\s*(?:3|6|7|8|10|11)|radeon\s*(?:graphics|vega|\d{3}m)|iris\s*(?:xe|plus|pro)?|uhd\s*(?:graphics|\d{3})?|intel\s*hd|hd\s*graphics(?:\s*\d{3,4})?|graficos?\s*integrad[oa]s?|video\s*integrad[oa])\b/;

/** Una integrada nombrada en el texto. */
function readIntegrated(text: string): GpuIdentity | null {
  const match = INTEGRATED.exec(text);
  if (!match) return null;
  const raw = match[1]!;
  const brand = /vega|radeon/.test(raw) ? "amd" : "intel";
  const label = /vega/.test(raw) ? `Radeon ${raw.replace(/\s+/g, " ").replace("vega", "Vega")}` : /iris/.test(raw) ? "Intel Iris" : /uhd|hd/.test(raw) ? "Intel HD/UHD" : "Gráficos integrados";
  return { brand, model: null, slug: null, baseSlug: null, label: `${label} (integrada)`, vramGb: null, integrated: true, mobile: false, year: null };
}

/**
 * La placa de video que nombra el texto (normalizado). `notebook` marca la dedicada como de
 * notebook: una «RTX 4050» en una laptop no se vende suelta y no se valúa como la de escritorio.
 */
export function readGpu(text: string, notebook = false): GpuIdentity | null {
  const dedicated = readNvidia(text) ?? readAmd(text) ?? readIntelArc(text) ?? readNvidia(text, true);
  if (dedicated) {
    if (!notebook || dedicated.mobile) return dedicated;
    return { ...dedicated, slug: null, baseSlug: null, mobile: true, label: dedicated.label.includes("(de notebook)") ? dedicated.label : `${dedicated.label} (de notebook)` };
  }
  return readIntegrated(text);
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

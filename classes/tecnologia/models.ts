// Which model an advert sells, read from its title: «PlayStation 5 Slim», «iPad Air», «Galaxy Watch 8».
//
// It feeds the «Modelo» filter of every directory, so precision goes before recall: a title that
// names no model it knows has none, and the reader still finds it with the search box. Colours, sizes
// and memory are not the model: they are filters of their own (`tecnologiaSpecs` below), and splitting «iPad Air
// 128 GB azul» from «iPad Air 256 GB gris» would leave every option with one advert.
import { norm } from "../equipar/classify";
import { modelCode } from "../equipar/modelCode";
import { CONSOLE_NAMES, type ConsolePlatform } from "./registry";
import type { TecnologiaSpecs } from "./types";

export interface TecnologiaModel {
  /** The value of the filter in the URL: `playstation-5-slim`. */
  key: string;
  label: string;
  /** Who makes it, when the model settles it. */
  brand: string | null;
}

const slug = (label: string): string =>
  norm(label.replace(/\+/g, " plus "))
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const model = (label: string, brand: string | null): TecnologiaModel => ({ key: slug(label), label, brand });

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);
const joined = (...parts: Array<string | false | null | undefined>): string => parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();

// ------------------------------------------------------------------------------------------ consolas

const CONSOLE_LABEL: Readonly<Record<ConsolePlatform, readonly [string, string | null]>> = {
  ps5: ["PlayStation 5", "Sony"],
  ps4: ["PlayStation 4", "Sony"],
  ps3: ["PlayStation 3", "Sony"],
  ps2: ["PlayStation 2", "Sony"],
  ps1: ["PlayStation 1", "Sony"],
  psvita: ["PS Vita", "Sony"],
  psp: ["PSP", "Sony"],
  psportal: ["PlayStation Portal", "Sony"],
  "xbox-series": ["Xbox Series", "Microsoft"],
  "xbox-one": ["Xbox One", "Microsoft"],
  "xbox-360": ["Xbox 360", "Microsoft"],
  "xbox-clasica": ["Xbox (la primera)", "Microsoft"],
  "switch-2": ["Nintendo Switch 2", "Nintendo"],
  switch: ["Nintendo Switch", "Nintendo"],
  "wii-u": ["Nintendo Wii U", "Nintendo"],
  wii: ["Nintendo Wii", "Nintendo"],
  "nintendo-ds": ["Nintendo DS y 3DS", "Nintendo"],
  "steam-deck": ["Steam Deck", "Valve"],
  "pc-portatil": ["", null],
  retro: ["", null],
};

/** A Switch 2 also reads as a Switch, and «PS5 Portal» as a PS5. */
const COVERED: Partial<Record<ConsolePlatform, ConsolePlatform>> = { switch: "switch-2", wii: "wii-u", ps5: "psportal" };

function consoleModel(title: string): TecnologiaModel | null {
  const named = (Object.keys(CONSOLE_NAMES) as ConsolePlatform[]).filter((key) => CONSOLE_NAMES[key].test(title));
  const platforms = named.filter((key) => !(COVERED[key] && named.includes(COVERED[key]!)));
  // Two platforms: a bundle, or an accessory that fits both. Neither is one model.
  if (platforms.length !== 1) return null;
  const platform = platforms[0]!;
  const [label, brand] = CONSOLE_LABEL[platform];
  const says = (word: string) => new RegExp(`\\b${word}\\b`).test(title);
  switch (platform) {
    case "ps5": {
      const digital = says("digital") && !/\bjuegos? digital/.test(title);
      if (says("pro")) return model(`${label} Pro`, brand);
      return model(joined(label, says("slim") && "Slim", digital && "Digital"), brand);
    }
    case "ps4":
    case "ps3":
    case "ps2":
      return model(joined(label, platform === "ps4" && says("pro") ? "Pro" : says("slim") && "Slim"), brand);
    case "xbox-series": {
      const letter = /\bser(?:ies|ie|iex) ?([xs])\b/.exec(title)?.[1];
      return letter ? model(`${label} ${letter.toUpperCase()}`, brand) : null;
    }
    case "xbox-one": {
      const letter = /\bxbox ?one ?([xs])\b/.exec(title)?.[1];
      return model(joined(label, letter?.toUpperCase()), brand);
    }
    case "switch":
      return model(joined(label, says("oled") ? "OLED" : says("lite") && "Lite"), brand);
    case "pc-portatil":
      if (/\brog (?:xbox )?ally\b/.test(title)) return model(joined("ROG", says("xbox") && "Xbox", "Ally", /\bally x\b/.test(title) && "X"), "Asus");
      return /\blegion go\b/.test(title) ? model(joined("Legion Go", /\bgo s\b/.test(title) && "S"), "Lenovo") : null;
    case "retro":
      return null;
    default:
      return model(label, brand);
  }
}

// ------------------------------------------------------------------------------------------- tablets

function tabletModel(title: string): TecnologiaModel | null {
  if (/\bipads?\b/.test(title)) {
    const line = /\bipads? ?(?:\d+ ?)?(air|pro|mini)\b|\bipad\b.*?\b(air|pro|mini)\b/.exec(title);
    const name = line?.[1] ?? line?.[2];
    return model(joined("iPad", name && (name === "mini" ? "mini" : capital(name))), "Apple");
  }
  const tab = /\btab\b(?: \w+){0,2}? ?\b(active ?|[as])(\d{1,2})(?!\d)(\+)?((?: ?(?:fe|lite|ultra|plus|\+))*)/.exec(title);
  if (tab && /\b(?:samsung|galaxy)\b/.test(title)) {
    const line = tab[1]!.trim();
    const rest = `${tab[3] ?? ""} ${tab[4] ?? ""}`;
    const plus = /\+|plus/.test(rest);
    const kind = /\bfe\b/.test(rest) ? "FE" : /\blite\b/.test(rest) ? "Lite" : /\bultra\b/.test(rest) ? "Ultra" : "";
    const number = `${line === "active" ? "Active " : line.toUpperCase()}${tab[2]}`;
    return model(`Galaxy Tab ${number}${kind ? ` ${kind}` : ""}${plus ? "+" : ""}`, "Samsung");
  }
  const pad = /\b(redmi|xiaomi|mi|poco|honor|oneplus|moto) pad ?(se|\d{1,2}|x\d+[a-z]?|m1|c1|x1)?(?: ?(pro|se|max|ultra|mini|lite))?\b/.exec(title);
  if (pad) {
    const maker = pad[1] === "mi" ? "xiaomi" : pad[1]!;
    const names: Record<string, readonly [string, string]> = {
      redmi: ["Redmi Pad", "Xiaomi"],
      xiaomi: ["Xiaomi Pad", "Xiaomi"],
      poco: ["Poco Pad", "Xiaomi"],
      honor: ["Honor Pad", "Honor"],
      oneplus: ["OnePlus Pad", "OnePlus"],
      moto: ["Moto Pad", "Motorola"],
    };
    const [label, brand] = names[maker]!;
    return model(joined(label, pad[2]?.toUpperCase(), pad[3] && (pad[3] === "se" ? "SE" : capital(pad[3]))), brand);
  }
  const lenovo = /\b(?:tab|idea ?tab) ?(m\d{1,2}|p\d{1,2}|k\d{1,2}|one|plus|extreme)(?: ?(plus|pro))?\b/.exec(title);
  if (lenovo && /\blenovo\b|idea ?tab/.test(title)) return model(joined("Lenovo Tab", lenovo[1]!.length > 3 ? capital(lenovo[1]!) : lenovo[1] === "one" ? "One" : lenovo[1]!.toUpperCase(), lenovo[2] && capital(lenovo[2])), "Lenovo");
  const matepad = /\bmatepad(?: (air|pro|se|t ?\d+))?\b/.exec(title);
  if (matepad) return model(joined("MatePad", matepad[1] && (matepad[1] === "se" ? "SE" : capital(matepad[1].replace(" ", "")))), "Huawei");
  const fire = /\bfire (?:hd|max)? ?(\d{1,2})\b/.exec(title);
  return fire && /\bfire\b/.test(title) && /\b(?:amazon|fire hd|fire max|kindle)\b/.test(title) ? model(`Amazon Fire ${fire[0].includes("max") ? "Max" : "HD"} ${fire[1]}`, "Amazon") : null;
}

// ----------------------------------------------------------------------------------------- monitores

/** The makers whose name a monitor title carries, as they write it. */
const MONITOR_BRANDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bsamsung\b|\bodyssey\b/, "Samsung"],
  [/\blg\b|\bultragear\b/, "LG"],
  [/\bxiaomi\b|\bredmi\b/, "Xiaomi"],
  [/\baoc\b/, "AOC"],
  [/\bmsi\b/, "MSI"],
  [/\basus\b|\brog\b/, "Asus"],
  [/\bgigabyte\b|\baorus\b/, "Gigabyte"],
  [/\bacer\b/, "Acer"],
  [/\bdell\b|\balienware\b/, "Dell"],
  [/\bhp\b/, "HP"],
  [/\blenovo\b/, "Lenovo"],
  [/\bphilips\b/, "Philips"],
  [/\bviewsonic\b/, "ViewSonic"],
  [/\bbenq\b/, "BenQ"],
  [/\bkolke\b/, "Kolke"],
  [/\bteros\b/, "Teros"],
  [/\bktc\b/, "KTC"],
  [/\bperseo\b/, "Perseo"],
  [/\bdahua\b/, "Dahua"],
  [/\bhikvision\b/, "Hikvision"],
  [/\basrock\b/, "ASRock"],
  [/\bxion\b/, "Xion"],
  [/\bhisense\b/, "Hisense"],
  [/\bhuawei\b/, "Huawei"],
  [/\bapple\b/, "Apple"],
  [/\bgoldtech\b/, "Goldtech"],
];
const brandIn = (title: string, brands: ReadonlyArray<readonly [RegExp, string]>): string | null => {
  const named = brands.filter(([name]) => name.test(title));
  return named.length === 1 ? named[0]![1] : null;
};

function monitorModel(title: string): TecnologiaModel | null {
  const brand = brandIn(title, MONITOR_BRANDS);
  if (!brand) return null;
  // Xiaomi's own names have one letter before the size, which `modelCode` reads as a measure.
  const xiaomi = brand === "Xiaomi" && /\b([ag]\d{2}[a-z]{1,3})\b/.exec(title)?.[1];
  // «32GS75Q», «S19D300NY»: the size inside the code, which `modelCode` leaves out.
  const sized = /\b(\d{2}[a-z]{1,3}\d{1,3}[a-z0-9]*|[a-z]\d{2}[a-z]\d{2,3}[a-z0-9]*)\b(?<!hz|ms|x\d+)/.exec(title)?.[1];
  const code = xiaomi || modelCode(title, brand) || sized;
  return code ? model(`${brand} ${code.toUpperCase()}`, brand) : null;
}

// ------------------------------------------------------------------------------------------- relojes

const GARMIN_LINES = "venu|vivoactive|forerunner|fenix|instinct|epix|enduro|lily|swim|approach|descent|tactix|vivosmart|vivofit";

function watchModel(title: string): TecnologiaModel | null {
  if (/\bapple\b/.test(title)) {
    const ultra = /\bultra ?(\d)?\b/.exec(title);
    if (ultra) return model(joined("Apple Watch Ultra", ultra[1]), "Apple");
    const se = /\bse ?(\d)?(?!\w)(?: ?\(?gps\)? ?)? ?(?:(\d)(?:th|nd|rd|da|ra|a)? ?gen)?/.exec(title);
    if (se && /\bse ?\d?\b/.test(title)) return model(joined("Apple Watch SE", se[1] ?? se[2]), "Apple");
    const series = /\b(?:series?|s) ?(\d{1,2})\b/.exec(title);
    return series && Number(series[1]) <= 15 ? model(`Apple Watch Series ${series[1]}`, "Apple") : null;
  }
  const garmin = new RegExp(`\\b(${GARMIN_LINES}) ?(\\d{1,3}[a-z]?|[ex])?\\b`).exec(title);
  if (garmin) return model(joined("Garmin", capital(garmin[1]!), garmin[2]?.toUpperCase()), "Garmin");
  if (/\b(?:samsung|galaxy)\b/.test(title)) {
    const ultra = /\bwatch ?ultra\b/.test(title);
    if (ultra) return model("Galaxy Watch Ultra", "Samsung");
    const fit = /\bfit ?(\d)\b/.exec(title);
    if (fit) return model(`Galaxy Fit ${fit[1]}`, "Samsung");
    const number = /\bwatch ?(?:active ?)?(\d)\b/.exec(title)?.[1];
    if (/\bwatch ?active/.test(title)) return model(joined("Galaxy Watch Active", number), "Samsung");
    if (/\bwatch ?fe\b/.test(title)) return model("Galaxy Watch FE", "Samsung");
    return number ? model(joined("Galaxy Watch", number, /\bclassic\b/.test(title) && "Classic"), "Samsung") : null;
  }
  const amazfit = /\bamazfit (bip|gtr|gts|t-?rex|active|balance|cheetah|falcon|band|pop) ?(\d)?(?: ?(pro|mini|max|lite|ultra|unity))?\b/.exec(title);
  if (amazfit) {
    const line = amazfit[1]!;
    return model(joined("Amazfit", /^gt/.test(line) ? line.toUpperCase() : /rex/.test(line) ? "T-Rex" : capital(line), amazfit[2], amazfit[3] && capital(amazfit[3])), "Amazfit");
  }
  const redmi = /\bredmi watch ?(\d)?(?: ?(active|lite|move))?\b/.exec(title);
  if (redmi) return model(joined("Redmi Watch", redmi[1], redmi[2] && capital(redmi[2])), "Xiaomi");
  const named = /\b(xiaomi|honor) (?:choice )?watch ?(s?\d{1,2}i?)\b/.exec(title);
  if (named) return model(joined(capital(named[1]!), "Watch", named[2]!.replace(/^s/, "S")), capital(named[1]!));
  const band = /\b(?:smart band|mi band|redmi band) ?(\d{1,2})(?: ?(pro|active))?\b/.exec(title);
  if (band && /\b(?:xiaomi|mi|redmi)\b/.test(title)) return model(joined("Xiaomi Smart Band", band[1], band[2] && capital(band[2])), "Xiaomi");
  const huawei = /\bwatch (fit|gt|d|ultimate) ?(\d)?(?: ?(pro|se|mini))?\b/.exec(title);
  return huawei && /\bhuawei\b/.test(title)
    ? model(joined("Huawei Watch", huawei[1]!.length < 3 ? huawei[1]!.toUpperCase() : capital(huawei[1]!), huawei[2], huawei[3] && (huawei[3] === "se" ? "SE" : capital(huawei[3]))), "Huawei")
    : null;
}

// ------------------------------------------------------------------------------------------ lectores

function readerModel(title: string): TecnologiaModel | null {
  if (/\bkindle\b/.test(title)) {
    const line = /\b(paperwhite|scribe|colorsoft|oasis|voyage|keyboard|touch)\b/.exec(title)?.[1];
    if (line === "scribe" && /\bcolorsoft\b/.test(title)) return model("Kindle Scribe Colorsoft", "Amazon");
    return model(joined("Kindle", line && capital(line)), "Amazon");
  }
  if (/\bkobo\b/.test(title)) {
    const line = /\b(clara|libra|elipsa|sage|nia|forma|aura|glo|touch)\b(?: (?:2e?|bw|colou?r|hd|h2o|one))?/.exec(title);
    return line ? model(joined("Kobo", line[0].split(" ").map((word) => (/^(?:bw|hd|h2o)$/.test(word) ? word.toUpperCase() : /^colou?r$/.test(word) ? "Colour" : word === "2e" ? "2E" : capital(word))).join(" ")), "Kobo") : null;
  }
  const xteink = /\bxteink ?(x\d)(?: ?(pro))?\b/.exec(title);
  if (xteink) return model(joined("Xteink", xteink[1]!.toUpperCase(), xteink[2] && "Pro"), "Xteink");
  const boox = /\bboox (palma|go|note air|note|tab|page|poke|leaf|nova)(?: ?(\d+))?/.exec(title);
  if (boox) return model(joined("Boox", boox[1]!.split(" ").map(capital).join(" "), boox[2]), "Boox");
  const pocketbook = /\bpocketbook (inkpad|verse|era|basic|touch|color)(?: (pro|lite|color|one|\d))?\b/.exec(title);
  return pocketbook ? model(joined("PocketBook", pocketbook[1] === "inkpad" ? "InkPad" : capital(pocketbook[1]!), pocketbook[2] && capital(pocketbook[2])), "PocketBook") : null;
}

// ---------------------------------------------------------------------------------------- proyectores

const PROJECTOR_BRANDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bepson\b/, "Epson"],
  [/\bviewsonic\b/, "ViewSonic"],
  [/\bbenq\b/, "BenQ"],
  [/\bwanbo\b/, "Wanbo"],
  [/\bxiaomi\b/, "Xiaomi"],
  [/\bsamsung\b/, "Samsung"],
  [/\blg\b/, "LG"],
  [/\banker\b|\bnebula\b/, "Nebula"],
  [/\brigal\b/, "Rigal"],
  [/\boptoma\b/, "Optoma"],
  [/\bacer\b/, "Acer"],
  [/\bsony\b/, "Sony"],
  [/\bbyintek\b/, "Byintek"],
  [/\bmagcubic\b/, "Magcubic"],
  [/\bhisense\b/, "Hisense"],
  [/\btcl\b/, "TCL"],
  [/\bxion\b/, "Xion"],
  [/\bgadnic\b/, "Gadnic"],
  [/\bphilips\b/, "Philips"],
  [/\bkolke\b/, "Kolke"],
];

function projectorModel(title: string): TecnologiaModel | null {
  // Sold under a dozen brands or none: the code is the machine.
  const hy = /\bhy ?-?(3\d\d)(?: ?(pro|max|ultra|plus))?\b/.exec(title);
  if (hy) return model(joined(`HY${hy[1]}`, hy[2] && capital(hy[2])), null);
  const brand = brandIn(title, PROJECTOR_BRANDS);
  if (!brand) return null;
  if (/\bfreestyle\b/.test(title) && brand === "Samsung") return model("Samsung The Freestyle", brand);
  const code = modelCode(title, brand);
  return code ? model(`${brand} ${code.toUpperCase()}`, brand) : null;
}

// -------------------------------------------------------------------------------------- cuatriciclos

const QUAD_BRANDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bcf[ -]?moto\b|\b[cuz]force ?\d*\b/, "CFMoto"],
  [/\bcan[ -]?am\b/, "Can-Am"],
  [/\bhonda\b|\btrx ?\d+\w*\b|\bfourtrax\b/, "Honda"],
  [/\bkawasaki\b|\bbrute force\b/, "Kawasaki"],
  [/\bpolaris\b|\bsportsman\b|\brzr ?\d*\b/, "Polaris"],
  [/\byamaha\b/, "Yamaha"],
  [/\bsuzuki\b/, "Suzuki"],
  [/\bkymco\b/, "Kymco"],
  [/\bhisun\b/, "Hisun"],
  [/\blandforce\b/, "Landforce"],
  [/\bsegway\b/, "Segway"],
  [/\byumbo\b|\b4 ?track\b/, "Yumbo"],
  [/\bverado\b/, "Verado"],
  [/\bzanella\b/, "Zanella"],
  [/\bloncin\b/, "Loncin"],
  [/\barctic cat\b/, "Arctic Cat"],
  [/\bktm\b/, "KTM"],
  [/\bequus\b/, "Equus"],
  [/\bwinner\b/, "Winner"],
];

/** The lines with a name of their own: how it is written, its label and its make. */
const QUAD_LINES: ReadonlyArray<readonly [RegExp, string, string]> = [
  [/\b([cuz])force ?(\d{3,4})\b/, "", "CFMoto"],
  [/\btrx ?(\d{2,3})\w*\b/, "Honda TRX", "Honda"],
  [/\bbrute force(?: (\d{3}))?\b/, "Kawasaki Brute Force", "Kawasaki"],
  [/\bmule(?: (?:pro ?\w*|\d{3,4}))?\b/, "Kawasaki Mule", "Kawasaki"],
  [/\boutlander(?: max)?(?: (?:dps|xt|pro))?(?: (\d{3,4}))?\b/, "Can-Am Outlander", "Can-Am"],
  [/\bmaverick\b/, "Can-Am Maverick", "Can-Am"],
  [/\bdefender\b/, "Can-Am Defender", "Can-Am"],
  [/\bsportsman(?: (\d{3,4}))?\b/, "Polaris Sportsman", "Polaris"],
  [/\brzr ?(\d{3,4})?\b/, "Polaris RZR", "Polaris"],
  [/\branger\b/, "Polaris Ranger", "Polaris"],
  [/\bpioneer(?: (\d{3,4}))?\b/, "Honda Pioneer", "Honda"],
  [/\braptor(?: (\d{3}))?\b/, "Yamaha Raptor", "Yamaha"],
  [/\bmxu ?(\d{3})?i?\b/, "Kymco MXU", "Kymco"],
  [/\bfreelander(?: (\d{3}))?\b/, "Hisun Freelander", "Hisun"],
  [/\b4 ?track(?: (\d{3})\w?)?\b/, "Yumbo 4Track", "Yumbo"],
  [/\bracing(?: (\d{3}))\b/, "Verado Racing", "Verado"],
];

/** «Wildcat 1000 no Can Am Cfmoto Kawasaki»: what it says it is not, to come up in more searches. */
const quadBrand = (title: string): string | null =>
  brandIn(title.replace(/\bno (?:can[ -]?am|cf[ -]?moto|kawasaki|honda|polaris|yamaha|hisun|terr?ixx?|teryx)\b.*/, ""), QUAD_BRANDS);

function quadModel(title: string): TecnologiaModel | null {
  const brand = quadBrand(title);
  for (const [pattern, label, maker] of QUAD_LINES) {
    const hit = pattern.exec(title);
    // «Ranger» and «Racing» are words of other makes too.
    if (!hit || brand !== maker) continue;
    if (maker === "CFMoto") return model(`CFMoto ${hit[1]!.toUpperCase()}Force ${hit[2]}`, maker);
    return model(joined(label, hit[1]), maker);
  }
  return null;
}

const READERS: Readonly<Record<string, (title: string) => TecnologiaModel | null>> = {
  consola: consoleModel,
  tablet: tabletModel,
  monitor: monitorModel,
  smartwatch: watchModel,
  ereader: readerModel,
  proyector: projectorModel,
  cuatriciclo: quadModel,
};

export const tecnologiaModel = (category: string, title: string): TecnologiaModel | null => {
  // `norm` drops the parentheses but keeps commas and dots, which would cut «s10, 128».
  const text = norm(title).replace(/[,;]|\.(?!\d)/g, " ").replace(/\s+/g, " ").trim();
  return READERS[category]?.(text) ?? null;
};

/** The brand of a title whose model is not known. */
export function tecnologiaBrand(category: string, title: string): string | null {
  const text = norm(title);
  if (category === "monitor") return brandIn(text, MONITOR_BRANDS);
  if (category === "proyector") return brandIn(text, PROJECTOR_BRANDS);
  if (category === "cuatriciclo") return quadBrand(text);
  const makers: ReadonlyArray<readonly [RegExp, string]> = [
    [/\bapple\b|\bipad\b/, "Apple"],
    [/\bsamsung\b/, "Samsung"],
    [/\bxiaomi\b|\bredmi\b/, "Xiaomi"],
    [/\blenovo\b/, "Lenovo"],
    [/\bhonor\b/, "Honor"],
    [/\bhuawei\b/, "Huawei"],
    [/\bgarmin\b/, "Garmin"],
    [/\bamazfit\b/, "Amazfit"],
    [/\bhaylou\b/, "Haylou"],
    [/\bkolke\b/, "Kolke"],
    [/\bxion\b/, "Xion"],
    [/\bplay ?st?ation\b|\bps[2-5]\b/, "Sony"],
    [/\bxbox\b/, "Microsoft"],
    [/\bnintendo\b/, "Nintendo"],
    [/\bkindle\b/, "Amazon"],
    [/\bkobo\b/, "Kobo"],
    [/\btcl\b/, "TCL"],
    [/\bblackview\b/, "Blackview"],
  ];
  return brandIn(text, makers);
}

// -------------------------------------------------------------------------------------------- specs

const inBand = (value: number, [min, max]: readonly [number, number]): number | null => (value >= min && value <= max ? value : null);
const number = (text: string): number => Number(text.replace(",", "."));

/** Every «NNN GB» and «N TB» of a title, in GB. */
function gigabytes(title: string): number[] {
  const out: number[] = [];
  for (const hit of title.matchAll(/\b(\d{1,4})(?:[.,]\d)? ?(gb|g|tb|t)\b(?! ?ram)/g)) out.push(Number(hit[1]) * (hit[2]!.startsWith("t") ? 1024 : 1));
  // «12+256gb»: the pair is memory and storage.
  return out;
}

const STORAGE = [8, 16, 32, 64, 128, 256, 500, 512, 825, 1000, 1024, 2048, 120, 160, 250, 320];
const storageOf = (title: string, minimum: number): number | null => {
  const found = gigabytes(title).filter((value) => value >= minimum && STORAGE.includes(value));
  return found.length ? Math.max(...found) : null;
};

/** The screen in inches: next to its unit, or alone among the sizes a monitor has. */
function inches(title: string, band: readonly [number, number], alone: boolean): number | null {
  const unit = /\b(\d{1,2}(?:[.,]\d{1,2})?) ?(?:"|''|'|pulgadas?|pulg|in\b)/.exec(title);
  if (unit) return inBand(number(unit[1]!), band);
  if (!alone) {
    // A tablet's size alone: «iPad Air 11», «Tab A11 8.7», never «Android 11» nor «8 GB».
    const size = /(?<!android |ios |windows )(?:^|\s)(7[.,]9|8[.,][37]|9[.,]7|10[.,][1-9]|12[.,][49]|13[.,]1|14[.,]6|11|13)(?=\s|$)(?! ?(?:gb|g|mp|gen|va|juegos|cuotas)\b)/.exec(title);
    return size ? inBand(number(size[1]!), band) : null;
  }
  const bare = /(?:^|\s)((?:1[5-9]|2\d|3[0-5]|4\d|5[57])(?:[.,]\d)?)(?=\s|$)(?! ?(?:hz|ms|w|gb|x|cm|v|juegos|cuotas)\b)/.exec(title);
  return bare ? inBand(number(bare[1]!), band) : null;
}

/**
 * The engine: next to its unit, or the number of the model, which on a quad is its size («Trx 420»,
 * «Outlander 700»). Not on a Mule, whose 610 has 401 cc, nor the 100 of «100% financiado».
 */
function engineCc(title: string): number | null {
  const unit = /(?<!\d)(\d{2,4}) ?(?:cc|cm3)\b/.exec(title);
  if (unit) return inBand(Number(unit[1]), [40, 1100]);
  if (/\bmule\b/.test(title)) return null;
  const bare = [...title.matchAll(/(?<!\d|\d[.,])(\d{3,4})(?!\d|[.,]\d|\s?%| financiad)/g)].map((hit) => Number(hit[1]));
  return bare.find((value) => value >= 110 && value <= 1000) ?? null;
}

/** The resolution and refresh rate have to come from the same advertised mode. */
function monitorDisplayModes(rawTitle: string): Pick<TecnologiaSpecs, "resolucion" | "hz" | "modosPantalla"> {
  const title = norm(rawTitle.replace(/\b(\d{2,3})\s*\/\s*(?=\d{2,3}\s*hz\b)/gi, "$1Hz/").replace(/×/g, "x"));
  type Resolution = NonNullable<TecnologiaSpecs["resolucion"]>;
  type Token = { kind: "resolution"; value: Resolution } | { kind: "hz"; value: number };
  const tokens: Token[] = [];
  // Keep the title's order: «4K 144Hz FHD 288Hz» (or both rates before their resolutions).
  const pattern = /\b(?:(4k|uhd|2160p?|3840[ x]+2160)|(qhd|wqhd|uwqhd|2k|1440p?|3440(?:[ x]+1440)?|2560[ x]+1440)|(fhd|full ?hd|1080p?|1920[ x]+1080)|(\d{2,3}) ?hz)\b/g;
  for (const hit of title.matchAll(pattern)) {
    const token: Token = hit[4]
      ? { kind: "hz", value: Number(hit[4]) }
      : { kind: "resolution", value: hit[1] ? "4k" : hit[2] ? "qhd" : "fhd" };
    // Adjacent synonyms, e.g. «4K UHD», are one resolution, not two modes.
    const previous = tokens.at(-1);
    if (previous?.kind === token.kind && previous.value === token.value) continue;
    tokens.push(token);
  }
  const modes: NonNullable<TecnologiaSpecs["modosPantalla"]> = {};
  const resolutions = tokens.filter((t): t is Extract<Token, { kind: "resolution" }> => t.kind === "resolution");
  const rates = tokens.filter((t): t is Extract<Token, { kind: "hz" }> => t.kind === "hz");
  const validRates = rates.map(t => t.value).filter(hz => hz >= 50 && hz <= 600);
  for (const token of resolutions) modes[token.value] = null;
  // Pair only a fully alternating, unambiguous sequence. A shared list («4K/FHD 144/288Hz»)
  // or an unqualified dual rate («4K 180Hz/360Hz») cannot establish either rate at that resolution.
  const alternating = tokens.length > 0 && tokens.length % 2 === 0 &&
    tokens.every((t, i) => i === 0 || t.kind !== tokens[i - 1]!.kind) &&
    new Set(resolutions.map(t => t.value)).size === resolutions.length &&
    !(resolutions.length === 1 && /\b(?:dual mode|modo dual|doble modo)\b/.test(title));
  if (alternating) {
    for (let i = 0; i < tokens.length; i += 2) {
      const a = tokens[i]!, b = tokens[i + 1]!;
      const res = a.kind === "resolution" ? a.value : b.value as Resolution;
      const hz = a.kind === "hz" ? a.value : b.value as number;
      if (hz >= 50 && hz <= 600) modes[res] = hz;
    }
  }
  const resolution = (["4k", "qhd", "fhd"] as const).find(res => res in modes);
  return {
    ...(resolution ? { resolucion: resolution } : {}),
    ...(validRates.length ? { hz: Math.max(...validRates) } : {}),
    modosPantalla: modes,
  };
}

/** What the title of an advert says about the machine; null when it says nothing. */
export function tecnologiaSpecs(category: string, rawTitle: string): TecnologiaSpecs | null {
  const title = norm(rawTitle);
  const values: { [Key in keyof TecnologiaSpecs]: TecnologiaSpecs[Key] | null } = {};
  switch (category) {
    case "consola":
      values.almacenamientoGb = storageOf(title, 16);
      break;
    case "tablet":
      values.pulgadas = inches(title, [6, 16], false);
      values.almacenamientoGb = storageOf(title, 16);
      values.celular = /\b(?:cellular|celular|lte|4g|5g|chip|sim)\b/.test(title.replace(/chip (?:m|a)\d+/g, "")) || null;
      break;
    case "monitor": {
      values.pulgadas = inches(title, [14, 65], true);
      Object.assign(values, monitorDisplayModes(rawTitle));
      values.panel = /\boled\b/.test(title) ? "oled" : /\bips\b/.test(title) ? "ips" : /\bva\b/.test(title) ? "va" : null;
      values.curvo = /\b(?:curvo|curved|curva)\b/.test(title) || null;
      break;
    }
    case "smartwatch":
      values.celular = /\b(?:cellular|celular|lte|4g|5g)\b/.test(title.replace(/para celular\w*/g, "")) || null;
      break;
    case "ereader":
      values.almacenamientoGb = storageOf(title, 4);
      break;
    case "cuatriciclo":
      values.cc = engineCc(title);
      break;
    default:
      return null;
  }
  const said = Object.entries(values).filter(([, value]) => value !== null);
  return said.length ? (Object.fromEntries(said) as TecnologiaSpecs) : null;
}

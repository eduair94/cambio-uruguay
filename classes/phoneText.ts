// Phones out of an advert's prose, and nothing else.
//
// Until 2027-01-01 the description cleaner dropped every run of eight to fifteen digits, whatever
// separated them. Measured on 12,000 car descriptions, 9 % lost figures that were no phone: «2014
// 138.000» (year and kilometres), «U$S 7.990 4.500», «59 1.4 2007». The descriptions are published as
// the seller wrote them, so a run goes only when it reads as a phone, or when nothing explains it.

const SEP = "[\\s().\\-\\u2010-\\u2015]";

/** Eight to fifteen digits with at most separators between them: what a phone may look like. */
const RUN = new RegExp(`(?<!\\d)\\(?\\+?\\d(?:${SEP}*\\d){7,}(?!\\d)`, "g");

/** «099 123 456», «(099) 123-456», «+598 99 123 456», «0 9 9 1 2 3 4 5 6», one per line too. */
const MOBILE = new RegExp(
  `(?<!\\d)(?:\\(?\\+?(?:00)?5${SEP}*9${SEP}*8${SEP}*(?:0${SEP}*)?|\\(?0${SEP}*)9${SEP}*[1-9](?:${SEP}*\\d){6}(?!\\d)`,
  "g"
);
/** The same without its zero: «99 123 456». A price («95.500.000») and «98.000 120» are not. */
const MOBILE_BARE = /(?<!\d)(?<!\d[.,])(?!9\d\.\d{3}(?:\s|\.\d{3}))9[1-9][ .\-]?\d{3}[ .\-]?\d{3}(?!\d)(?![.,]\d)/g;
/** «2901 2345», «4 712 34 56», «+598 2901 23 45», «(02) 901 2345»; «2014 1600» is a year and an engine. */
const LANDLINE = new RegExp(
  `(?<!\\d)(?<!\\d[.,])(?:\\(?\\+?(?:00)?598${SEP}*)?\\(?(?:2[1-9]\\d{2}|2 [1-9]\\d{2}|4[2-7]\\d{2}|4 [2-7]\\d{2})\\)?[ .\\-]{0,3}\\d{2}[ .\\-]?\\d{2}(?!\\d)(?![.,]\\d)`,
  "g"
);
/**
 * A phone written like a figure: «99.123.456», «24.001.234». The same shape as a price in millions, so
 * `cleanRun` looks at what is around it before it takes one out.
 */
const DOTTED = /(?<![\d.,])(?:9[1-9]|2\d|4[2-7])\.\d{3}\.\d{3}(?!\d)(?![.,]\d)/g;
/** «2015 1234»: a year and an engine, or a landline. Beside another phone it is the second landline. */
const FOUR_FOUR = /(?<![\d.,])\d{4}[ .\-]\d{4}(?!\d)(?![.,]\d)/g;
const PRICE_BEFORE = /(?:\$|\b(?:u\$?s|usd|d[oó]lares|pesos|precio|valor))\W*$/iu;
const TOLL_FREE = /(?<!\d)0800[ .\-]?\d{2}[ .\-]?\d{2}(?!\d)/g;

const CONTACT_BEFORE =
  /(?:\b(?:cel(?:ular)?(?:es)?|tel(?:[eé]fonos?|ef)?|whats?app|whats|wsp|wpp|wp|ws|llam(?:ar|en|a|ame|e)|contact(?:o|ar|arse|arme)|consultas?|comunicarse|escrib(?:ir|ime|a)|mensajes?)\b|📞|📱|☎)[^\d\n]{0,25}$/iu;

const YEAR = /^(?:19[3-9]\d|20[0-4]\d)$/;
/** «138.000», «1.250.000». */
const THOUSANDS = /^[1-9]\d{0,2}(?:\.\d{3})+$/;
/** «1.6», «250.50», «2.0.» */
const DECIMAL = /^\d{1,4}\.\d{1,2}$/;
/** «15-12-2026», «1.5.2026». */
const DATE = /(?<!\d)\d{1,2}[.\-]\d{1,2}[.\-](?:19|20)\d{2}(?!\d)/g;
/** «90-60-90», «200 220 240»: whole figures of up to four digits. */
const SMALL = /^[1-9]\d{0,3}$/;

const digitsIn = (text: string): number => text.replace(/\D/g, "").length;

/** Every group of the run is a figure a seller writes, and at least one could be nothing else. */
function explained(run: string): boolean {
  const groups = run.replace(DATE, " 2000 ").split(/[\s()\-\u2010-\u2015]+/).map((group) => group.replace(/^\.+|\.+$/g, "")).filter(Boolean);
  let certain = false;
  for (const group of groups) {
    if (YEAR.test(group) || THOUSANDS.test(group) || DECIMAL.test(group)) certain = true;
    else if (!/^\d{1,7}$/.test(group) && !/^\d{1,4}(?:\.\d{1,4})+$/.test(group)) return false;
  }
  return certain;
}

/** A list of round measures («60 70 80 90», «1200 1500 2000») or figures one per line. */
function measures(run: string): boolean {
  const groups = run.split(/[\s\-\u2010-\u2015]+/).filter(Boolean);
  return groups.length >= 3 && groups.every((group) => SMALL.test(group)) && groups.filter((group) => /[05]$/.test(group)).length === groups.length;
}

/** What is left once the phones that read as phones on their own are out. */
const withoutPlainPhones = (run: string): string =>
  run.replace(MOBILE, "").replace(TOLL_FREE, "").replace(MOBILE_BARE, "").replace(LANDLINE, "");

/** The figure just before a run: «099 123 456 / », «2901 2345 o ». */
const FIGURE_BEFORE = /[\d\s().\-+]{8,}[\/,|]?\s*(?:[yo]\s+)?$/;

/** What is left of one run once its phones are out. */
function cleanRun(run: string, before: string): string {
  const plain = withoutPlainPhones(run);
  const announced = CONTACT_BEFORE.test(before);
  const previous = FIGURE_BEFORE.exec(before)?.[0] ?? "";
  const beside = announced || plain !== run || withoutPlainPhones(previous) !== previous;
  const priced = PRICE_BEFORE.test(before);
  const rest = plain.replace(DOTTED, (figure: string, offset: number) =>
    (priced && offset === 0) || (!beside && figure.endsWith("000")) ? figure : ""
  );
  // «Tel:» announces one phone: when it was found, the figures after it are judged on their own.
  const contact = announced && rest === run;
  // A line break ends a figure: only a phone is written across lines, and those are gone by now.
  const kept = rest
    .split("\n")
    .map((line, index) => {
      if (digitsIn(line) < 8) return line;
      if (/(?<!\d)\d{8,}(?!\d)/.test(line)) return cleanLine(line.replace(/(?<!\d)\d{8,}(?!\d)/g, ""));
      return (contact && index === 0 && !THOUSANDS.test(line.trim())) || !(explained(line) || measures(line)) ? "" : line;
    })
    .join("\n");
  return beside ? kept.replace(FOUR_FOUR, "") : kept;
}
const cleanLine = (line: string): string => (digitsIn(line) < 8 || explained(line) || measures(line) ? line : "");

/** The text without its phone numbers; every other figure stays where the seller wrote it. */
export function withoutPhones(text: string): string {
  return text.replace(RUN, (run: string, offset: number) => cleanRun(run, text.slice(Math.max(0, offset - 45), offset)));
}

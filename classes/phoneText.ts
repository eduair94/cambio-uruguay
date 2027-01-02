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

const CONTACT = "cel(?:ular)?(?:es)?|tel(?:[eé]fonos?|ef)?|whats?app|whats|wsp|wpp|wp|ws|llam(?:ar|en|a|ame|anos|enos|e)|contact(?:o|ar|arse|arme|arnos|anos|enos|ame|eme|ate)|consultas?|comunicarse|escrib(?:ir|ime|inos|anos|enos|a)|mensajes?";
/**
 * The figure is what the contact word announces: nothing between them but signs and «al», «por», «nro».
 * With any word in between («Consultas por el 2015 120.000 km») it is a figure like the others.
 */
const CONTACT_BEFORE = new RegExp(
  `(?:(?<!\\p{L})(?:${CONTACT})(?!\\p{L})|📞|📱|☎)[ \\t:.()\\-+=#\\/\\uFE0F\\u2010-\\u2015]{0,12}(?:(?:al?|por|nro|n[º°]|n[uú]mero|solo|s[oó]lo|${CONTACT})[ \\t:.()\\-+=#]{1,6}){0,3}$`,
  "iu"
);

/** The same with a name in between («Cel de Ana 95.061 743»), up to a full stop: there only a phone with dots goes. */
const CONTACT_NEAR = new RegExp(`(?:(?<!\\p{L})(?:${CONTACT})(?!\\p{L})|📞|📱|☎)\\.?[^\\d.\\n]{0,25}$`, "iu");
/** «99.123 456», «24.001 234»: after a contact word, not a price and a measure. */
const HALF_DOTTED = /(?<![\d.,])(?:9[1-9]|2\d|4[2-7])\.(?!000)\d{3}[ \-]?\d{3}(?!\d)(?![.,]\d)/g;
const MONEY_AFTER = /^\s*(?:\$|(?:u\$?s|usd|uyu|d[oó]lares|pesos)(?!\p{L}))/iu;

const YEAR = /^(?:19[3-9]\d|20[0-4]\d)$/;
/** «138.000», «1.250.000». */
const THOUSANDS = /^[1-9]\d{0,2}(?:\.\d{3})+$/;
/** «1.6», «250.50», «2.0.» */
const DECIMAL = /^\d{1,4}\.\d{1,2}$/;
/** «15-12-2026», «1.5.2026». */
const DATE = /(?<!\d)\d{1,2}[.\-]\d{1,2}[.\-](?:19|20)\d{2}(?!\d)/g;
/** «90-60-90», «200 220 240»: whole figures of up to four digits. */
const SMALL = /^[1-9]\d{0,3}$/;

/** «Peugeot 3008 2018», «1100 1078 cc», «RTX 3050 3060»: no phone here starts with those digits. */
const NOT_A_PREFIX = /^ ?[135-8]\d{3} \d{4} ?$/;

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

/**
 * The same beside a contact word or a phone, where a second phone is likely: every group is a figure that
 * could be nothing else, but for one of three digits at most.
 */
function plainlyExplained(line: string): boolean {
  const groups = line.replace(DATE, " 2000 ").split(/[\s()\-\u2010-\u2015]+/).map((group) => group.replace(/^\.+|\.+$/g, "")).filter(Boolean);
  const open = groups.filter((group) => !(YEAR.test(group) || THOUSANDS.test(group) || DECIMAL.test(group)));
  return open.length < groups.length && open.length <= 1 && open.every((group) => /^\d{1,3}$/.test(group));
}

/**
 * «Kia K2500 2014», «Ram 2500 2019»: a model and its year, with the shape of a landline. Only behind the letter or
 * the name of the model: «local en 2400 2014» is a phone, and so is «T2400 2014».
 */
const MODEL_YEAR = /^[24]\d00 (?:19[5-9]|20[0-3])\d(?!\d)/;
const MODEL_BEFORE = /(?:(?<!\p{L})[abd-su-vx-z]{1,2}-?|(?<!\p{L})(?:ram|silverado|hd|hr) )$/iu;

/** What is left of one run once its phones are out. `written` is the text before it, `clean` the same without phones. */
function cleanRun(run: string, written: string, clean: string, after: string): string {
  const model = MODEL_BEFORE.test(clean) ? MODEL_YEAR.exec(run)?.[0] : undefined;
  if (model) return model + cleanRun(run.slice(model.length), written + model, clean + model, after);
  const near = CONTACT_NEAR.test(clean);
  const plain = near ? withoutPlainPhones(run).replace(HALF_DOTTED, "") : withoutPlainPhones(run);
  const previous = FIGURE_BEFORE.exec(written)?.[0] ?? "";
  const beside = CONTACT_BEFORE.test(clean) || plain !== run || withoutPlainPhones(previous) !== previous;
  const priced = PRICE_BEFORE.test(clean) || MONEY_AFTER.test(after);
  const rest = plain.replace(DOTTED, (figure: string, offset: number) =>
    (priced && offset === 0) || (!beside && !near && figure.endsWith("000")) ? figure : ""
  );
  // A line break ends a figure: only a phone is written across lines, and those are gone by now.
  const kept = rest
    .split("\n")
    .map((line, index) => {
      const figures = (text: string): boolean => {
        if (digitsIn(text) < 8) return true;
        if (!beside || index > 0) return explained(text) || measures(text) || NOT_A_PREFIX.test(text);
        return plainlyExplained(text) || (priced && THOUSANDS.test(text.trim()));
      };
      if (figures(line)) return line;
      const bare = line.replace(/(?<!\d)\d{8,}(?!\d)/g, "");
      return bare !== line && figures(bare) ? bare : "";
    })
    .join("\n");
  return beside ? kept.replace(FOUR_FOUR, "") : kept;
}

/**
 * Phones written with the signs of a figure, put together: «099/123/456», «099. 123. 456», and after a contact
 * word «Cel 99/123/456» or «Tel 24.001.234». The contact reader and the cleaner both start here: a number the
 * cleaner takes out has to be one the reader saves.
 */
const ODD_MOBILE = /(?<![\d.,/])(?:\+?598[\s./_*·|,()\-]{0,3}0?|0)9[1-9](?:[\s./_*·|,()\-]{0,3}\d){6}(?!\d)/g;
const CONTACT_PHONE = new RegExp(
  `((?<!\\p{L})(?:${CONTACT})(?!\\p{L})[ \\t:.\\-]{0,5})((?:9[1-9]|2\\d|4[2-7])(?:\\.\\d{3}\\.(?!000)\\d{3}|[\\/_*·|,]\\d{3}[\\/_*·|,]\\d{3}|\\d{2}[\\/_*·|,]\\d{4}))(?!\\d)(?![.,]\\d)(?!\\s*(?:\\$|u\\$?s|usd|uyu|pesos|d[oó]lares))`,
  "giu"
);
/** «O99 123 456», «🅾️94123456»: the zero written as a letter, by sellers whose portal hides phones. */
const LETTER_ZERO = /(?<![\p{L}\p{N}])(?:[oO]|🅾\uFE0F?|⭕\uFE0F?)(?=9[1-9](?:[ .\-]?\d){6}(?!\d))/gu;
/** «0 99123456», «09 9123456» and «0..9..9..1..2..3..4..5..6», also to get past that filter; «09 1200000» is a year and a price. */
const SPREAD_MOBILE = /(?<![\d.,/])(?:0[ .\-]9[1-9]\d{6}|09[ .\-](?!\d{4}000)[1-9]\d{6}|0[\s.,\-]{1,4}9[\s.,\-]{1,4}[1-9](?:[\s.,\-]{1,4}\d){6})(?!\d)(?!\s*(?:\$|u\$?s|usd|pesos|d[oó]lares|km))/gi;
export const joinedPhones = (text: string): string =>
  text.replace(LETTER_ZERO, "0").replace(SPREAD_MOBILE, (phone) => (/0\D+9\D+1\D+2\D+3\D+4/.test(phone) ? phone : phone.replace(/\D/g, ""))).replace(ODD_MOBILE, (phone) => phone.replace(/\D/g, "")).replace(CONTACT_PHONE, (_, word: string, phone: string) => word + phone.replace(/\D/g, ""));

/**
 * The text without its phone numbers; every other figure stays where the seller wrote it. Some texts are
 * cleaned again when they are stored, so cleaning a clean text must leave it as it is.
 */
export function withoutPhones(text: string): string {
  const written = joinedPhones(text);
  let clean = "";
  let end = 0;
  for (const match of written.matchAll(RUN)) {
    clean += written.slice(end, match.index);
    clean += cleanRun(match[0], written.slice(Math.max(0, match.index - 45), match.index), clean.slice(-45), written.slice(match.index + match[0].length, match.index + match[0].length + 12));
    end = match.index + match[0].length;
  }
  clean += written.slice(end);
  // Taking a phone out can leave the figures around it side by side, as in «2901 (099 123 456) 2345».
  return clean === text ? clean : withoutPhones(clean);
}

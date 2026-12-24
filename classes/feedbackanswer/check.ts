// What decides, without AI, whether a written answer may be sent. The message comes from a stranger and
// the text from a model, so nothing goes out on their word: each quote is looked up in the page it cites
// and each figure, address, domain and link of the answer has to be in what those pages say. What the
// stranger wrote proves nothing.
import { isOfficial } from "./official";
import type { Basis, ProvenQuote, Quote } from "./types";

export const SITE = "https://cambio-uruguay.com";
const MIN_REPLY = 40;
/** The route takes 1,500 characters; the closing note needs its share. */
export const MAX_REPLY = 1100;
const MIN_QUOTE = 12;
/** What the review sees around a quote: whose phone number it is, which year the amount belongs to. */
const CONTEXT = 250;
const URLS = /https?:\/\/[^\s<>()"']+/gi;
const EMAILS = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
/** «premios.com/cobrar» is a link in most mail clients. */
const DOMAINS = /(?<![\p{L}\p{N}-])(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}/giu;
const NUMBERS = /\d+(?:[.,]\d+)*/g;
const CURRENCIES = /cotiza|d[oó]lar|\beuros?\b|\breales\b|pesos? argentinos?/i;
const RATE = /\b\d{1,3}(?:,\d{1,3}|\.\d{1,2})(?!\d)/;

const clean = (url: string): string => url.toLowerCase().replace(/[.,;:!?]+$/, "").replace(/\/$/, "");
const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, "");
const matches = (text: string, pattern: RegExp): string[] => (text.match(pattern) ?? []).map(item => item.toLowerCase());

/** One space between words, and an accented letter as one character. */
const tidy = (text: string): string => text.normalize("NFC").replace(/\s+/g, " ").trim();

/** Lower case without accents, one character for each one of the original: positions still match. */
const fold = (text: string): string =>
  Array.from({ length: text.length }, (_, at) => text[at].normalize("NFD")[0].toLowerCase()[0]).join("");

/**
 * Where the page says it, or `null`. The words have to be there in a row: a quote that skips part of the
 * page can join one branch to the phone number of the next one. Nor can it start or end inside a figure:
 * «500 pesos» is not what a page with «1.500 pesos» says.
 */
export function findQuote(page: string, quote: string): { start: number; end: number; text: string } | null {
  const text = tidy(page);
  const words = fold(tidy(quote)).match(/[a-z0-9]+/g) ?? [];
  if (words.join(" ").length < MIN_QUOTE) return null;
  const found = new RegExp(`(?<![a-z0-9]|\\d[.,])${words.join("[^a-z0-9]{1,20}")}(?![a-z0-9]|[.,]\\d)`).exec(fold(text));
  return found && { start: found.index, end: found.index + found[0].length, text };
}

/** «1.500» is 1500 and «1,5» is 1.5, as they are written in Uruguay. */
export function numbersOf(text: string): string[] {
  return (text.match(NUMBERS) ?? []).map(item => {
    const plain = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(item) ? item.replaceAll(".", "") : item;
    return plain.replace(",", ".");
  });
}

/** The text of a cited page, or `null` when it cannot be read. */
export type PageReader = (url: string) => Promise<string | null>;

export interface Draft {
  reply: string;
  quotes: Quote[];
}

export interface Checked {
  problem: string | null;
  quotes: ProvenQuote[];
}

/** The quotes as the pages have them, or why the answer cannot be sent. */
export async function checkDraft({ reply, quotes }: Draft, { basis, read }: { basis: Basis; read: PageReader }): Promise<Checked> {
  const no = (problem: string): Checked => ({ problem, quotes: [] });
  if (reply.length < MIN_REPLY || reply.length > MAX_REPLY) return no(`an answer of ${reply.length} characters`);
  if (/<\/?[a-z!]/i.test(reply)) return no("HTML in the answer");
  if (!quotes.length) return no("no quote");

  const proven: ProvenQuote[] = [];
  for (const { url, quote } of quotes) {
    if (basis === "web" ? !isOfficial(url) : !`${url}/`.startsWith(`${SITE}/`)) return no(`a source that does not count: ${url}`);
    const text = await read(url);
    if (!text) return no(`the cited page could not be read: ${url}`);
    const at = findQuote(text, quote);
    if (!at) return no(`these words are not in the page one after the other: «${quote}» (${url})`);
    proven.push({
      url,
      quote: at.text.slice(at.start, at.end),
      context: at.text.slice(Math.max(0, at.start - CONTEXT), at.end + CONTEXT),
    });
  }

  const cited = new Set(quotes.map(item => clean(item.url)));
  const stray = matches(reply, URLS).map(clean).find(link => link !== SITE && !(basis === "site" && cited.has(link)));
  if (stray) return no(`a link that is not one of its sources: ${stray}`);

  const proof = proven.map(item => item.quote).join("\n");
  const withoutLinks = reply.replace(URLS, " ");
  const known = new Set(matches(proof, EMAILS));
  const address = matches(withoutLinks, EMAILS).find(item => !known.has(item));
  if (address) return no(`an address that is not in the quotes: ${address}`);

  const words = withoutLinks.replace(EMAILS, " ");
  if (/\bwww\./i.test(words)) return no("a domain with www: write it without");
  const hosts = [SITE, ...quotes.map(item => item.url)].map(hostOf);
  const named = matches(proof, DOMAINS);
  const domain = matches(words, DOMAINS).find(
    item => !named.includes(item) && !hosts.some(host => host === item || host.endsWith(`.${item}`))
  );
  if (domain) return no(`a domain that is not one of its sources: ${domain}`);

  if (CURRENCIES.test(words) && RATE.test(words)) return no("an exchange rate: it changes every day, say where it is published");
  const figures = new Set(numbersOf(proof));
  const invented = numbersOf(withoutLinks).filter(item => !figures.has(item));
  if (invented.length) return no(`figures that are not in the quotes: ${invented.join(", ")}`);
  return { problem: null, quotes: proven };
}

/** The answer as it is sent: it says a machine wrote it, from what, and how to reach a person. */
export function withClosingNote(reply: string, basis: Basis, quotes: readonly Quote[]): string {
  const hosts = [...new Set(quotes.map(item => hostOf(item.url)))].join(" y ");
  const from = basis === "site" ? "lo que publica el sitio" : `información oficial de ${hosts}`;
  return `${reply.trim()}\n\nEsta respuesta se armó de forma automática con ${from}. Si no es lo que buscabas, contestá este correo y lo lee una persona.`;
}

// What decides, without AI, whether a written answer may be sent. The message comes from a stranger and
// the text from a model, so nothing goes out on their word: each quote is looked up in the page it cites
// and each figure, address and link of the answer has to be in one of those quotes.
import { containsQuote, numbersIn, plainWords } from "../incubadoras/verify";
import { isOfficial } from "./official";
import type { Basis, Quote } from "./types";

export const SITE = "https://cambio-uruguay.com";
const MIN_REPLY = 40;
/** The route takes 1,500 characters; the closing note needs its share. */
export const MAX_REPLY = 1100;
const MIN_QUOTE = 12;
const URLS = /https?:\/\/[^\s<>()"']+/gi;
const EMAILS = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

const clean = (url: string): string => url.replace(/[.,;:!?]+$/, "").replace(/\/$/, "");
const lower = (items: Iterable<string>): string[] => [...items].map(item => item.toLowerCase());

/** The text of a cited page, or `null` when it cannot be read. */
export type PageReader = (url: string) => Promise<string | null>;

export interface Draft {
  reply: string;
  quotes: Quote[];
}

/** Why the answer cannot be sent, or `null`. */
export async function draftProblem(
  { reply, quotes }: Draft,
  { basis, message, read }: { basis: Basis; message: string; read: PageReader }
): Promise<string | null> {
  if (reply.length < MIN_REPLY || reply.length > MAX_REPLY) return `an answer of ${reply.length} characters`;
  if (/<\/?[a-z!]/i.test(reply)) return "HTML in the answer";
  if (!quotes.length) return "no quote";

  for (const { url, quote } of quotes) {
    if (basis === "web" ? !isOfficial(url) : !url.startsWith(`${SITE}/`)) return `a source that does not count: ${url}`;
    if (plainWords(quote).length < MIN_QUOTE) return "a quote too short to prove anything";
    const text = await read(url);
    if (!text) return `the cited page could not be read: ${url}`;
    if (!containsQuote(plainWords(text), quote)) return `the quote is not in the page: ${url}`;
  }

  const cited = new Set(quotes.map(item => clean(item.url)));
  const links = (reply.match(URLS) ?? []).map(clean);
  const stray = links.find(link => link !== SITE && !(basis === "site" && cited.has(link)));
  if (stray) return `a link that is not one of its sources: ${stray}`;

  const words = reply.replace(URLS, " ");
  const proof = [message, ...quotes.map(item => item.quote)].join(" ");
  const addresses = new Set(lower(proof.match(EMAILS) ?? []));
  const address = lower(words.match(EMAILS) ?? []).find(item => !addresses.has(item));
  if (address) return `an address that is not in the quotes: ${address}`;
  const known = new Set(numbersIn(proof));
  const figures = numbersIn(words).filter(item => !known.has(item));
  return figures.length ? `figures that are not in the quotes: ${figures.join(", ")}` : null;
}

const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, "");

/** The answer as it is sent: it says a machine wrote it, from what, and how to reach a person. */
export function withClosingNote(reply: string, basis: Basis, quotes: readonly Quote[]): string {
  const hosts = [...new Set(quotes.map(item => hostOf(item.url)))].join(" y ");
  const from = basis === "site" ? "lo que publica el sitio" : `información oficial de ${hosts}`;
  return `${reply.trim()}\n\nEsta respuesta se armó de forma automática con ${from}. Si no es lo que buscabas, contestá este correo y lo lee una persona.`;
}

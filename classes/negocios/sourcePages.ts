// Lo que dicen hoy las páginas que usa un dato cargado a mano. Lo comparten las dos revisiones semanales:
// los precios de dentista (dentalCheck.ts) y los services oficiales de cada marca (officialCheck.ts).
import * as cheerio from "cheerio";
import { robotsAllows } from "../bankosbrands/site";
import { pageFetcher, type SiteFetch } from "../residenciales/website";
import { NEGOCIOS_UA, readableLines } from "./site";

const PAUSE_MS = 800;
/** Con menos texto que esto la página se arma en el navegador o es un desafío: no dice nada. */
const MIN_TEXT = 200;

export interface SourcePages {
  /** El cuerpo de la respuesta; "" si la página ya no existe y null si no contestó o su robots.txt no la deja leer. */
  ask(url: string): Promise<string | null>;
  /** Lo que se lee en la página, que se pide una vez aunque se use varias; null si no prueba nada. */
  textOf(url: string): Promise<string | null>;
}

export function sourcePages(fetchPage: SiteFetch["page"] = pageFetcher(NEGOCIOS_UA), wait = PAUSE_MS): SourcePages {
  const rules = new Map<string, string>();
  const ask = async (url: string): Promise<string | null> => {
    const { origin, pathname } = new URL(url);
    if (!rules.has(origin)) {
      const robots = await fetchPage(`${origin}/robots.txt`);
      rules.set(origin, robots?.status === 200 && !/<html/i.test(robots.body) ? robots.body : "");
    }
    if (!robotsAllows(rules.get(origin)!, pathname)) return null;
    await new Promise(resolve => setTimeout(resolve, wait));
    const answer = await fetchPage(url);
    if (answer?.status === 200) return answer.body;
    return answer && [404, 410].includes(answer.status) ? "" : null;
  };
  const pages = new Map<string, string | null>();
  return {
    ask,
    async textOf(url) {
      if (!pages.has(url)) {
        const body = await ask(url);
        const text = body && readableLines(cheerio.load(body)).join("\n");
        pages.set(url, body && text!.length < MIN_TEXT ? null : text);
      }
      return pages.get(url)!;
    },
  };
}

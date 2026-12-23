// Agencia Nacional de Investigación e Innovación (ANII): su buscador público de proyectos, con los
// apoyos a emprendimientos que figuran «Desistido (x beneficiario)». El estado es el del APOYO y no el
// de la empresa: quien lo pidió renunció a él, y puede haber seguido por su cuenta. Los que ANII
// canceló no se leen: es un dato sobre la relación con la agencia y no dice nada de la idea.
import * as cheerio from "cheerio";
import type { Http } from "../http";
import { optionalCount, tidy, type IdeaSource } from "./source";

const BASE = "https://anii.org.uy";
const SEARCH_URL = `${BASE}/app/ajax/frontend/getMoreProjects.php`;
const MAX_ROWS = 200;
/** «No aplica», «Resumen no disponible»: con menos que esto la ficha no explica la idea. */
const MIN_SUMMARY = 100;

const STATES = { stopped: "Desistido (x beneficiario)", finished: "Terminado", active: "Seguimiento" } as const;

/**
 * Los instrumentos para emprendedores de acá, por el prefijo del código: emprendedores innovadores
 * (EI), validación de ideas (VIN) y los de jóvenes emprendedores que los precedieron. Quedan afuera los
 * de empresas del exterior, aceleradoras y fondos.
 */
const LOCAL_VENTURE = /^(EI|VIN|JE|PR_JE|PR_MJE)_/;
const SHEET_URL = new RegExp(`^${BASE}/proyectos/([A-Z0-9_]+)/[^/?#]*/?$`);

interface SearchReply {
  html: string;
  total: number | string;
}

function search(http: Http, state: string, count: number): Promise<SearchReply> {
  const form = new URLSearchParams({
    offset: "0",
    count: String(count),
    order: "anioconvocatoria",
    criteria: "DESC",
    qry: "",
    "apoyos[]": "EMPRENDIMIENTOS",
    estado: state,
  });
  return http.postForm<SearchReply>(SEARCH_URL, form);
}

export function parseSearchRows(html: string): string[] {
  const $ = cheerio.load(`<table>${html}</table>`);
  const hrefs = $("a[href]")
    .map((_, link) => $(link).attr("href") ?? "")
    .get();
  return [...new Set(hrefs)].filter(href => LOCAL_VENTURE.test(SHEET_URL.exec(href)?.[1] ?? ""));
}

/** «HORMONA DE CRECIMIENTO VEGETAL» en minúsculas; las siglas y las marcas de una palabra quedan igual. */
function readableName(raw: string): string {
  const name = tidy(raw).replace(/\.$/, "");
  const shouting = name === name.toUpperCase() && name.split(" ").length > 2;
  return shouting ? name.charAt(0) + name.slice(1).toLowerCase() : name;
}

export const anii: IdeaSource = {
  id: "anii",

  async readList(http) {
    const stopped = await search(http, STATES.stopped, MAX_ROWS);
    const urls = parseSearchRows(stopped.html);
    if (!urls.length) throw new Error("el buscador de proyectos de ANII vino vacío: ¿cambió?");
    const totalOf = async (state: string) => Number((await search(http, state, 1)).total);
    return {
      urls,
      counts: {
        stopped: Number(stopped.total),
        finished: await optionalCount("terminados de ANII", () => totalOf(STATES.finished)),
        active: await optionalCount("en seguimiento de ANII", () => totalOf(STATES.active)),
      },
    };
  },

  parseSheet(html, url) {
    const $ = cheerio.load(html);
    const facts = new Map(
      $(".content_details .text")
        .map((_, item) => {
          const label = $(item).find("span").first();
          const title = tidy(label.text());
          label.remove();
          return [[title, tidy($(item).text())]];
        })
        .get() as Array<[string, string]>
    );
    const code = facts.get("CÓDIGO");
    const name = readableName($("h3").first().text());
    if (!code || !name) throw new Error("la página de ANII no es una ficha de proyecto");

    const text = $(".content_info")
      .filter((_, block) => $(block).find(".content_title").text().includes("RESUMEN PUBLICABLE"))
      .find("p")
      .map((_, paragraph) => tidy($(paragraph).text()))
      .get()
      .join("\n")
      .trim();
    if (text.length < MIN_SUMMARY) return null;

    return {
      source: "anii",
      slug: code.toLowerCase().replaceAll("_", "-"),
      name,
      url,
      startYear: Number(facts.get("AÑO CONVOCATORIA")) || null,
      website: null,
      text,
      people: (facts.get("BENEFICIARIO") ?? "").split(":").map(tidy).filter(Boolean),
    };
  },
};

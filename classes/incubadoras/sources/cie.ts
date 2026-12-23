// Centro de Innovación y Emprendimientos (CIE) de la Universidad ORT Uruguay: sus tres listas y la
// ficha de cada proyecto. La lista pagina con la misma petición que usa su botón «Siguiente».
import * as cheerio from "cheerio";
import { publicUrl, type Http } from "../http";
import { optionalCount, peopleIn, tidy, type IdeaSource } from "./source";

const BASE = "https://cie.ort.edu.uy";
const SHEET_PREFIX = `${BASE}/emprendimientos/`;
const MAX_PAGES = 15;

/** El `contentid` de cada lista: es lo que decide qué estado devuelve. */
const LISTS = {
  suspended: { contentId: 135673, status: "3" },
  graduated: { contentId: 135672, status: "2" },
  active: { contentId: 135669, status: "1,5" },
} as const;
type CieList = keyof typeof LISTS;

export function listPageUrl(list: CieList, page: number): string {
  const { contentId, status } = LISTS[list];
  const query = new URLSearchParams({
    contentid: String(contentId),
    pageNumber: String(page),
    countItems: "20",
    cmdaction: "PageEntrepreneurships",
    channel: "cie3.ort.front",
    site: "44",
    entrepreneurshipStatus: status,
    pagesQuantity: "5",
  });
  return `${BASE}/ORTContents/Pagination?${query}`;
}

/** El perfil de una persona, o el enlace que la plantilla trae sin completar. */
const NOT_AN_ACCOUNT = /linkedin\.com\/in\/|youtube\.com\/youtube$/i;

const isSheetUrl = (href: string): boolean =>
  href.startsWith(SHEET_PREFIX) && /^[a-z0-9-]+$/i.test(href.slice(SHEET_PREFIX.length));

export function parseListPage(html: string): { urls: string[]; hasNext: boolean } {
  const $ = cheerio.load(html);
  const hrefs = $("ul.projects a[href]")
    .map((_, link) => $(link).attr("href") ?? "")
    .get();
  return { urls: [...new Set(hrefs.filter(isSheetUrl))], hasNext: $("#next-page").length > 0 };
}

async function readAllPages(list: CieList, http: Http): Promise<string[]> {
  const urls = new Set<string>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const read = parseListPage(await http.get(listPageUrl(list, page)));
    if (!read.urls.length) {
      throw new Error(`la página ${page + 1} de la lista «${list}» del CIE vino vacía: ¿cambió el sitio?`);
    }
    read.urls.forEach(url => urls.add(url));
    if (!read.hasNext) return [...urls];
  }
  throw new Error(`la lista «${list}» del CIE no terminó en ${MAX_PAGES} páginas`);
}

export const cie: IdeaSource = {
  id: "cie-ort",

  async readList(http) {
    const urls = await readAllPages("suspended", http);
    const countOf = async (list: CieList) => (await readAllPages(list, http)).length;
    return {
      urls,
      counts: {
        stopped: urls.length,
        finished: await optionalCount("graduados del CIE", () => countOf("graduated")),
        active: await optionalCount("en curso del CIE", () => countOf("active")),
      },
    };
  },

  parseSheet(html, url) {
    const $ = cheerio.load(html);
    const name = tidy($("#content-title h1").text());
    const text = $(".fichaDetalle .fichaItem")
      .map((_, item) => `${tidy($(item).find("h2").text())}: ${tidy($(item).find(".fichaItemCont").text())}`)
      .get()
      .join("\n");
    if (!name || !text) throw new Error("la ficha del CIE no tiene nombre o texto");

    const year = Number(/\d{4}/.exec($(".fichaData-inicio").text())?.[0]);
    const startYear = year > 1990 ? year : null;
    const accounts = $(".fichaNetworks a[href]")
      .map((_, link) => publicUrl($(link).attr("href")))
      .get()
      .filter(account => !NOT_AN_ACCOUNT.test(account));
    return {
      source: "cie-ort",
      slug: url.slice(SHEET_PREFIX.length),
      name,
      url,
      startYear,
      website: $(".fichaData-web a").attr("href") ?? null,
      accounts: [...new Set(accounts)],
      record: [
        { label: "Estado", value: "Suspendido" },
        ...(startYear ? [{ label: "Inicio, según el CIE", value: String(startYear) }] : []),
      ],
      text,
      people: peopleIn($(".fichaData-personas strong").text(), name),
    };
  },
};

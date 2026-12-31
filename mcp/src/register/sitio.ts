// Site toolset (sitio): 5 tools over everything the site publishes — guides, tools, glossary and
// data pages, one search over every directory that has no tool of its own, and one reader of the
// data behind the rest of the pages.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SITE_DATA_KEYS } from "../data/registry.js";
import { getSiteData } from "../data/tool.js";
import { directorySummaries, SEARCHABLE_DIRECTORIES, searchDirectory } from "../directories/search.js";
import { slugify } from "../format.js";
import { safe } from "../output.js";
import type { SiteApi } from "../site.js";
import { readPage, searchSite, siteSections } from "../sitio/site.js";
import { READ_ONLY } from "./annotations.js";

export const SITE_TOOLS = ["search_site", "read_page", "site_sections", "search_directory", "get_site_data"] as const;

/** Filters named per directory in the tool's own definition; its answers name the rest. */
const SHOWN_FILTERS = 4;
/** The label without its examples: the definition travels with every question. */
const short = (label: string) => label.replace(/\s*\([^)]*\)|:.*/g, "");
/** "motos: Motos usadas", and just "tablets" when the label says no more than the key. */
const named = (key: string, label: string) => (slugify(short(label)) === key ? key : `${key}: ${short(label)}`);

/** The first filters of each directory, once for those that share them: "consolas, tablets: tipo modelo…". */
function filterHints(summaries: ReturnType<typeof directorySummaries>): string {
  const keysOf = new Map<string, string[]>();
  for (const { key, filters } of summaries) {
    if (!filters.length) continue;
    const shown = `${filters.slice(0, SHOWN_FILTERS).join(" ")}${filters.length > SHOWN_FILTERS ? "…" : ""}`;
    keysOf.set(shown, [...(keysOf.get(shown) ?? []), key]);
  }
  return [...keysOf].map(([shown, keys]) => `${keys.join(", ")}: ${shown}`).join("; ");
}

export function registerSite(server: McpServer, site: SiteApi): void {
  const summaries = directorySummaries();
  server.registerTool(
    "search_site",
    {
      title: "Buscar en cambio-uruguay.com",
      description:
        "Busca en TODO el sitio: guías (impuestos, aduana y compras en el exterior, tarjetas, bancos, préstamos, sueldo y BPS, alquilar, consumo), herramientas y calculadoras, glosario, directorios y páginas de datos. " +
          "Devuelve las páginas a las que conviene ir (título, sección, URL) y los pasajes de texto que responden, con la fecha en que se leyó cada página. " +
          "Usala para cualquier pregunta que no sea buscar avisos, y para saber a qué página mandar a la persona.",
      inputSchema: {
        query: z.string().min(2).max(200).describe('Pregunta o palabras clave en español: "franquicia courier", "cuánto cobra el BROU por transferir", "aguinaldo".'),
        limit: z.number().int().min(1).max(10).optional().describe("Páginas con texto a devolver (default 6)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => searchSite(site, input))
  );

  server.registerTool(
    "read_page",
    {
      title: "Leer una página del sitio",
      description:
        "El texto de una página de cambio-uruguay.com con sus secciones, en tramos de 8.000 caracteres (usá offset para seguir). Para citar con precisión lo que search_site encontró. Las cifras son del día en que se leyó la página.",
      inputSchema: {
        page: z.string().min(1).max(300).describe('URL o ruta: "https://cambio-uruguay.com/alquilar-en-uruguay" o "/alquilar-en-uruguay".'),
        offset: z.number().int().min(0).optional().describe("Desde qué carácter seguir (lo indica la respuesta anterior)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => readPage(site, input))
  );

  server.registerTool(
    "site_sections",
    {
      title: "Secciones del sitio",
      description: "El menú de cambio-uruguay.com: secciones y páginas principales con su URL. Para orientar a la persona sobre qué hay en el sitio y dónde.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    safe(() => siteSections(site))
  );

  server.registerTool(
    "search_directory",
    {
      title: "Buscar en cualquier directorio del sitio",
      description:
        "Busca en los directorios del sitio sin tool propia y devuelve resultados y el enlace de la búsqueda filtrada. " +
        "Alquileres, autos, computadoras, celulares, sillas, hogar y movilidad eléctrica tienen su propia tool. Un filtro equivocado responde con los válidos.",
      inputSchema: {
        directory: z.enum(SEARCHABLE_DIRECTORIES).describe(`Qué directorio. ${summaries.map(({ key, label }) => named(key, label)).join(". ")}.`),
        text: z.string().max(80).optional().describe('Pocas palabras y sin el rubro: "honda wave", no "moto honda wave usada".'),
        department: z.string().max(40).optional().describe("Departamento, si el directorio filtra por lugar."),
        minPrice: z.number().min(0).optional().describe("Precio mínimo, en la moneda del directorio."),
        maxPrice: z.number().min(0).optional().describe("Precio máximo."),
        filters: z.array(z.string().max(120)).max(12).optional().describe(
          `Filtros propios, uno por elemento: ["type=casa", "bedrooms=2"]; varias opciones de uno, con coma. ` +
            filterHints(summaries)
        ),
        sort: z.string().max(30).optional().describe('"cheapest" = del más barato al más caro.'),
        page: z.number().int().min(1).max(200).optional().describe("Página (default 1)."),
        limit: z.number().int().min(1).max(24).optional().describe("Resultados a devolver (default 10)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => searchDirectory(site, input))
  );

  server.registerTool(
    "get_site_data",
    {
      title: "Datos de una página o herramienta del sitio",
      description:
        "Los datos de hoy detrás de las páginas y calculadoras del sitio sin tool propia: combustibles, sueldos, tasas y topes, región, dónde vivir, tasar un auto, una moto o una vivienda, qué auto comprar, dónde abrir un negocio, armar una PC, y las fichas de cada directorio. " +
        "Sin dataset devuelve la lista con los parámetros de cada uno (find la acorta). Las listas largas vienen cortadas: la respuesta dice qué falta y se pide con section, find y offset.",
      inputSchema: {
        dataset: z.enum(SITE_DATA_KEYS).optional().describe("Qué datos. Si dudás entre dos, o no sabés sus parámetros, llamá primero sin dataset."),
        params: z.array(z.string().max(160)).max(12).optional().describe('Uno por elemento: ["modelo=toyota-corolla", "anio=2015"]. Uno equivocado responde con los válidos.'),
        section: z.string().max(120).optional().describe('Parte de la respuesta, con puntos: "data.models".'),
        find: z.string().max(80).optional().describe("Sólo las filas con estas palabras."),
        offset: z.number().int().min(0).optional().describe("Desde qué fila."),
        limit: z.number().int().min(1).max(100).optional().describe("Filas por lista."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => getSiteData(site, input))
  );
}

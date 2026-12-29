// Used-computer toolset (computadoras): 6 tools over the used-computer directory of
// cambio-uruguay.com and its table of part prices.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { canComputerRunGame } from "../computers/games.js";
import { computerPartPrices } from "../computers/parts.js";
import { MACHINE_KINDS, PURPOSES, recommendUsedComputer } from "../computers/recommend.js";
import { findComputerOpportunities, getUsedComputer, searchUsedComputers } from "../computers/search.js";
import { safe } from "../output.js";
import type { SiteApi } from "../site.js";
import { READ_ONLY } from "./annotations.js";
import { DEPARTMENTS } from "./departments.js";

export const COMPUTER_TOOLS = ["recommend_used_computer", "search_used_computers", "find_computer_opportunities", "get_used_computer", "can_computer_run_game", "computer_part_prices"] as const;

const PART_KINDS = ["gpu", "cpu", "ram", "storage", "motherboard", "psu", "combo"] as const;
const PART_ROLES = ["cpu", "gpu", "ram", "storage", "motherboard", "psu", "case"] as const;

const department = () => z.enum(DEPARTMENTS).optional().describe("Departamento del aviso (los de Mercado Libre no lo dicen).");
const priceMaxUsd = () => z.number().positive().max(100_000).optional().describe("Precio máximo en dólares.");
const source = () => z.enum(["facebook", "mercadolibre"]).optional().describe("Dónde está publicado.");
const page = (max: number) => z.number().int().min(1).max(max).optional().describe("Página de resultados, desde 1.");

export function registerComputers(server: McpServer, site: SiteApi): void {
  server.registerTool(
    "recommend_used_computer",
    {
      title: "Recomendar una computadora usada",
      description:
        "La mejor para '¿qué compu me compro?': ordena las computadoras usadas publicadas en Uruguay según para qué es (servidor en casa, programar, oficina, estudiar, jugar, editar) y el presupuesto. " +
        "Pondera procesador, RAM, disco, placa de video y precio; deja afuera fallas declaradas, precios no creíbles y avisos sin procesador o RAM. Cada una trae por qué, qué confirmar y links.",
      inputSchema: {
        purpose: z.enum(PURPOSES).describe("Para qué es: servidor, programacion, oficina, estudio, gaming, edicion."),
        budgetUsd: z.number().positive().max(100_000).optional().describe("Presupuesto en dólares, p. ej. 400."),
        budgetUyu: z.number().positive().max(5_000_000).optional().describe("Presupuesto en pesos, si no lo dio en dólares, p. ej. 16000."),
        kinds: z.array(z.enum(MACHINE_KINDS)).max(4).optional().describe("Tipos que acepta; sin esto, los que van con el uso."),
        ramMinGb: z.number().int().min(8).max(128).optional().describe("RAM mínima en GB (por defecto 16, u 8 para oficina y estudio)."),
        department: department(),
        limit: z.number().int().min(1).max(10).optional().describe("Cuántas devolver (default 5)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => recommendUsedComputer(site, input))
  );

  server.registerTool(
    "search_used_computers",
    {
      title: "Buscar computadoras y piezas usadas",
      description:
        "Busca en el directorio de computadoras usadas de Uruguay (notebooks, PCs, all-in-one, mini PC) y piezas sueltas, de Facebook Marketplace y Mercado Libre. " +
        "Cada aviso trae procesador, RAM, discos, placa, cómo está su precio contra sus piezas o máquinas iguales, las fallas que declara y links.",
      inputSchema: {
        text: z.string().max(80).optional().describe('Texto del título: "thinkpad t480", "sodimm".'),
        kind: z.enum([...MACHINE_KINDS, ...PART_KINDS, "piezas"]).optional().describe("Tipo; piezas = todas las sueltas. Sin esto, computadoras enteras."),
        brand: z.string().max(40).optional().describe('Marca del equipo: "Lenovo", "Dell", "Apple".'),
        cpuBrand: z.enum(["intel", "amd", "apple"]).optional().describe("Marca del procesador."),
        cpuFamily: z.string().max(40).optional().describe('Familia: "core-i5", "ryzen-7", "apple-m", "xeon".'),
        cpu: z.string().max(60).optional().describe('Procesador exacto: "i7-8700", "Ryzen 5 5600G".'),
        gpu: z.string().max(60).optional().describe('Placa de video exacta: "RTX 3060".'),
        dedicatedGpu: z.boolean().optional().describe("Sólo con placa de video dedicada."),
        vramMinGb: z.number().int().min(4).max(48).optional().describe("Memoria mínima de la placa de video, en GB."),
        ramMinGb: z.number().int().min(4).max(512).optional().describe("RAM mínima en GB, p. ej. 16."),
        ramType: z.enum(["ddr3", "ddr4", "ddr5"]).optional().describe("Tipo de RAM."),
        ssd: z.boolean().optional().describe("Sólo con SSD declarado."),
        diskMinGb: z.number().int().min(256).max(100_000).optional().describe("Almacenamiento mínimo en GB, p. ej. 512."),
        cpuYearMin: z.number().int().min(2015).max(2100).optional().describe("Procesador de una serie de este año o más nueva, p. ej. 2018."),
        priceMinUsd: z.number().positive().optional().describe("Precio mínimo en dólares."),
        priceMaxUsd: priceMaxUsd(),
        department: department(),
        source: source(),
        games: z.array(z.string().min(2).max(80)).min(1).max(6).optional().describe('Juegos que tiene que correr, todos: ["Resident Evil 4", "GTA V"].'),
        gamesRecommended: z.boolean().optional().describe("Con games: que llegue a los requisitos recomendados, no sólo a los mínimos."),
        noDeclaredFaults: z.boolean().optional().describe("Excluir los que declaran una falla."),
        onlyOpportunities: z.boolean().optional().describe("Sólo los que piden bastante menos que su referencia."),
        sinceDays: z.number().int().min(1).max(30).optional().describe("Publicados en los últimos N días."),
        sort: z
          .enum(["recent", "opportunity", "price_asc", "price_desc", "best_value", "savings", "ram", "newest_cpu", "disk"])
          .optional()
          .describe("Default recent. best_value = mejor precio contra su referencia."),
        page: page(500),
        limit: z.number().int().min(1).max(30).optional().describe("Resultados a devolver (default 10)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => searchUsedComputers(site, input))
  );

  server.registerTool(
    "find_computer_opportunities",
    {
      title: "Oportunidades de computadoras usadas",
      description:
        "Computadoras y piezas que piden entre 15 % y 55 % menos que su referencia: la suma de sus piezas usadas, la mediana de máquinas iguales o la de la misma pieza. Sin fallas declaradas ni moneda dudosa, con la evidencia de cada una.",
      inputSchema: {
        kind: z.enum([...MACHINE_KINDS, ...PART_KINDS, "computadoras", "piezas"]).optional().describe("Tipo; computadoras o piezas para el grupo entero."),
        evidence: z.enum(["solida", "exploratoria"]).optional().describe("Cuánta evidencia sostiene la comparación."),
        brand: z.string().max(40).optional().describe('Marca del equipo: "HP".'),
        priceMaxUsd: priceMaxUsd(),
        source: source(),
        sort: z.enum(["savings", "price_asc", "recent"]).optional().describe("Default savings (mayor ahorro)."),
        page: page(200),
        limit: z.number().int().min(1).max(24).optional().describe("Resultados a devolver (default 8)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => findComputerOpportunities(site, input))
  );

  server.registerTool(
    "get_used_computer",
    {
      title: "Ver una computadora usada en detalle",
      description:
        "Un aviso en detalle, para '¿está cara esta compu?': precio de hoy de cada pieza nueva y usada, cuánto sale armarla, la mediana de máquinas iguales, la misma nueva y avisos parecidos.",
      inputSchema: { key: z.string().min(3).max(300).describe('key de las otras tools ("fb-123…", "ml-MLU123…") o URL de la ficha en cambio-uruguay.com.') },
      annotations: READ_ONLY,
    },
    safe((input) => getUsedComputer(site, input))
  );

  server.registerTool(
    "can_computer_run_game",
    {
      title: "¿Esta computadora corre este juego?",
      description:
        "Compara un aviso de computadora usada con los requisitos que publica cada juego (Steam o su editor): si llega a lo recomendado, a lo mínimo o no llega, por qué pieza y qué pide el juego. " +
        "Sirve también con el nombre de una saga ('Resident Evil'): contesta por cada juego. Es una estimación, no dice cuadros por segundo.",
      inputSchema: {
        key: z.string().min(3).max(300).describe('key de las otras tools ("fb-123…", "ml-MLU123…") o URL de la ficha en cambio-uruguay.com.'),
        game: z.string().min(2).max(80).describe('Juego o saga: "Resident Evil", "GTA V", "Counter-Strike 2".'),
        limit: z.number().int().min(1).max(20).optional().describe("Cuántos juegos de la saga (default 8)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => canComputerRunGame(site, input))
  );

  server.registerTool(
    "computer_part_prices",
    {
      title: "Precios de componentes de PC",
      description:
        "Cuánto sale hoy en Uruguay una pieza de PC, nueva y usada (medianas, la oferta nueva más barata con link). Para ampliar una máquina o valuar un aviso. Sin parámetros: cuánto sale armar una PC tipo con piezas nuevas.",
      inputSchema: {
        text: z.string().max(80).optional().describe('Pieza: "RTX 3060", "16 GB DDR4 SO-DIMM", "NVMe 1 TB", "i5-12400F".'),
        role: z.enum(PART_ROLES).optional().describe("Tipo de pieza (case = gabinete, psu = fuente)."),
        limit: z.number().int().min(1).max(20).optional().describe("Resultados a devolver (default 8)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => computerPartPrices(site, input))
  );
}

// Product toolset (productos): 5 tools over the product and price directories.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { safe } from "../output.js";
import { supermarketPrices } from "../products/groceries.js";
import { planHomeSetup } from "../products/home.js";
import { listDirectories, PRODUCT_VERTICALS, searchProducts } from "../products/search.js";
import { checkOnlineStore } from "../products/stores.js";
import type { SiteApi } from "../site.js";
import { READ_ONLY } from "./annotations.js";

export const PRODUCT_TOOLS = ["list_directories", "search_products", "plan_home_setup", "check_online_store", "supermarket_prices"] as const;

export function registerProducts(server: McpServer, site: SiteApi): void {
  server.registerTool(
    "list_directories",
    {
      title: "Directorios de cambio-uruguay.com",
      description: "Todos los directorios del sitio (alquileres, ventas, terrenos, autos, motos, repuestos, celulares, hogar, negocios, descuentos con tarjeta, préstamos, trabajo y más), con su link, cuáles se buscan con search_directory y, en los principales, cuántos ítems tienen y de qué fecha.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    safe(() => listDirectories(site))
  );

  server.registerTool(
    "search_products",
    {
      title: "Buscar productos y precios en Uruguay",
      description:
        "Búsqueda unificada en los directorios de productos, relevados a diario en tiendas uruguayas, Mercado Libre y Facebook Marketplace: celulares (modelo + almacenamiento, precio nuevo más bajo y lo que se suele pedir por uno usado), sillas de escritorio y gamer (con calificación), hogar (38 categorías para equipar una casa: heladera, lavarropas, colchón, cocina, aire acondicionado, TV…, con banda de precio nuevo y usado) y movilidad eléctrica (monopatines, bicicletas eléctricas). " +
        "En movilidad devuelve avisos concretos que cumplen marca, texto, variante, vendedor, fuente, condición y rango de precio, con precio, vendedor, fecha y enlace al buscador con los filtros aplicados. Las bandas típicas corresponden a las categorías de hogar; en celulares el precio de usado es lo que se suele pedir, no el más barato. Ordena del más barato al más caro.",
      inputSchema: {
        vertical: z.enum([...PRODUCT_VERTICALS, "todas"]).optional().describe("Directorio (default: todas)."),
        text: z.string().max(80).optional().describe('Palabras a buscar: "heladera no frost", "iphone 13", "silla ergonómica". En movilidad busca una frase en el título del aviso, por ejemplo "G30" o "Xiaomi"; la categoría ya la fija vertical.'),
        brand: z.string().max(40).optional().describe('Marca; en movilidad, clave de la faceta (por ejemplo "xiaomi" o "ninebot"). Para marcas con varias palabras, usá text.'),
        minPriceUyu: z.number().positive().optional().describe("Precio mínimo en pesos."),
        maxPriceUyu: z.number().positive().optional().describe("Precio máximo en pesos."),
        variant: z.string().max(80).optional().describe('Sólo movilidad: clave del filtro de tipo/variante del buscador (parámetro variante), por ejemplo "urbano".'),
        seller: z.string().max(80).optional().describe("Sólo movilidad: clave del vendedor del buscador (parámetro vendedor), no su nombre visible."),
        source: z.enum(["mercadolibre", "facebook", "tienda"]).optional().describe("Sólo movilidad: fuente de los avisos (parámetro fuente del buscador)."),
        condition: z.enum(["new", "used", "any"]).optional().describe("En movilidad filtra la condición del aviso (any o sin indicar = ambas). En hogar y celulares, used pide el precio de los usados."),
        limit: z.number().int().min(1).max(30).optional().describe("Resultados a devolver (default 12)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => searchProducts(site, input))
  );

  server.registerTool(
    "plan_home_setup",
    {
      title: "Cuánto sale equipar una casa",
      description:
        "Presupuesto para equipar una vivienda vacía (ideal después de alquilar sin amueblar): canasta mínima, decente o completa, línea por línea con precio y si conviene usado o nuevo, restando lo que la persona ya tiene. Si faltan precios de algún ítem el total es parcial y lo dice.",
      inputSchema: {
        level: z.enum(["minima", "decente", "completa"]).optional().describe("minima (lo imprescindible, default), decente, completa."),
        have: z.array(z.string().max(40)).max(40).optional().describe('Lo que ya tiene: "heladera", "colchón", "microondas"…'),
        condition: z.enum(["cheapest", "new"]).optional().describe("cheapest (default: usado cuando conviene) o new (todo nuevo)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => planHomeSetup(site, input))
  );

  server.registerTool(
    "check_online_store",
    {
      title: "Revisar una tienda online",
      description:
        "Señales fechadas de una tienda online que vende en Uruguay (o de compra en el exterior): antigüedad del dominio, calificación en Google, Trustpilot, menciones en Reddit uruguayo, HTTPS, contacto y RUT visibles, política de devoluciones y medios de pago. Nunca da un veredicto de confianza: presentá las señales y dejá que la persona decida.",
      inputSchema: { name: z.string().min(2).max(120).describe("Nombre, dominio o URL de la tienda.") },
      annotations: READ_ONLY,
    },
    safe((input) => checkOnlineStore(site, input))
  );

  server.registerTool(
    "supermarket_prices",
    {
      title: "Precios de supermercado",
      description:
        "Precios oficiales del SIPC (MEF) por artículo (barato/mediana/caro y cuántos locales) y los supermercados más baratos de un departamento por canasta emparejada de 33 artículos (nunca por total bruto). Útil para estimar el costo de vida al mudarse.",
      inputSchema: {
        text: z.string().max(80).optional().describe('Artículo: "aceite girasol", "leche", "arroz".'),
        department: z.string().max(40).optional().describe('Departamento para el ranking de supermercados, p. ej. "Canelones" (default: todo el país).'),
        limit: z.number().int().min(1).max(25).optional().describe("Artículos a devolver (default 10)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => supermarketPrices(site, input))
  );
}

// Used-car toolset (autos): 6 tools over the used-car directory of cambio-uruguay.com.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CAR_CLAIMS, CLAIMS_HINT } from "../advertFacts.js";
import { CAR_RISK_CATEGORIES, carDeclaredRisks, carMarketReport, carModelPrices, findCarOpportunities, getCar } from "../cars/market.js";
import { CAR_CONDITIONS, searchUsedCars } from "../cars/search.js";
import { safe } from "../output.js";
import type { SiteApi } from "../site.js";
import { READ_ONLY } from "./annotations.js";
import { DEPARTMENTS } from "./departments.js";

export const CAR_TOOLS = ["search_used_cars", "find_car_opportunities", "get_car", "car_model_prices", "car_declared_risks", "car_market_report"] as const;

const FUELS = ["nafta", "diesel", "electrico", "hibrido", "gnc"] as const;
const BODIES = ["sedan", "hatchback", "suv", "pickup", "rural", "furgon", "monovolumen", "coupe", "cabriolet"] as const;
const SIZES = ["mini", "chico", "mediano", "grande", "muy_grande"] as const;

const subject = {
  priceMaxUsd: z.number().positive().max(1_000_000).optional().describe("Precio máximo en dólares."),
  yearMin: z.number().int().min(1950).max(2100).optional().describe("Año mínimo, p. ej. 2015."),
  kmMax: z.number().int().positive().optional().describe("Kilómetros máximos, p. ej. 100000."),
  fuel: z.enum(FUELS).optional().describe("Combustible."),
  transmission: z.enum(["manual", "automatica"]).optional().describe("Caja."),
  body: z.enum(BODIES).optional().describe("Carrocería (rural = familiar)."),
  maxLitersPer100Km: z.number().positive().max(30).optional().describe("Consumo máximo (litros cada 100 km)."),
  department: z.enum(DEPARTMENTS).optional().describe("Departamento del aviso."),
  seller: z.enum(["dealer", "private"]).optional().describe("dealer = automotora, private = particular."),
};

export function registerCars(server: McpServer, site: SiteApi): void {
  server.registerTool(
    "search_used_cars",
    {
      title: "Buscar autos usados y 0 km en Uruguay",
      description:
        "Busca autos en todo Uruguay: Mercado Libre, Facebook Marketplace, Dueño Directo, Clasiautos, automotoras y, para 0 km, las webs de marcas y concesionarias. Por defecto sólo usados: condition=new da 0 km y all los compara juntos. " +
        "Cada auto trae versión, motor, consumo (o autonomía y batería si es eléctrico), facilidad de repuestos, si es oportunidad frente a autos iguales, precio de la guía de ML, cómo se financia según su texto, riesgos que el vendedor declara (con su frase) y links.",
      inputSchema: {
        condition: z.enum(CAR_CONDITIONS).optional().describe("used (default), new = 0 km, all = los dos."),
        text: z.string().max(80).optional().describe('Texto libre: "4x4", "full", "cuero".'),
        brand: z.string().max(40).optional().describe('Marca: "Volkswagen", "Chevrolet", "Toyota"…'),
        model: z.string().max(60).optional().describe('Modelo: "Gol", "Onix", "Hilux".'),
        yearMin: subject.yearMin,
        yearMax: z.number().int().min(1950).max(2100).optional().describe("Año máximo."),
        kmMax: subject.kmMax,
        priceMinUsd: z.number().positive().optional().describe("Precio mínimo en dólares."),
        priceMaxUsd: subject.priceMaxUsd,
        says: z.array(z.enum(CAR_CLAIMS)).optional().describe(CLAIMS_HINT),
        downPaymentMaxUsd: z.number().positive().optional().describe("Entrega inicial máxima en dólares, si el aviso la dice."),
        maxLitersPer100Km: subject.maxLitersPer100Km,
        minRangeKm: z.number().int().min(50).max(1000).optional().describe("Autonomía mínima en km con una carga (sólo eléctricos)."),
        partsEase: z.enum(["facil", "regular", "dificil"]).optional().describe("Qué tan fácil se consiguen los repuestos de su modelo y año."),
        fuel: subject.fuel,
        transmission: subject.transmission,
        body: subject.body,
        size: z.enum(SIZES).optional().describe("Tamaño por el largo, entre los autos de su tipo (mini = segmento A, chico = B, mediano = C, grande = D). Un aviso sin medidas no aparece."),
        doors: z.number().int().min(2).max(5).optional().describe("Puertas."),
        color: z.string().max(20).optional().describe('Color sin tildes: "blanco", "gris", "plata", "rojo", "negro", "marron"…'),
        department: subject.department,
        seller: subject.seller,
        source: z.string().max(30).optional().describe('Una fuente: "mercadolibre", "facebook", "duenodirecto", "clasiautos", "julio", "shoppingdeautos", "carper", "fidocar", "motorlider", "carone".'),
        priceDrop: z.boolean().optional().describe("Sólo los que bajaron de precio."),
        onlyOpportunities: z.boolean().optional().describe("Sólo pedidos por debajo de autos iguales."),
        noDeclaredRisk: z.boolean().optional().describe("Excluir los que declaran deuda, choque, papeles, recupero, etc."),
        sinceDays: z.number().int().min(1).max(365).optional().describe("Publicados en los últimos N días."),
        sort: z.enum(["recent", "opportunity", "price_asc", "price_desc", "km_asc", "year_desc", "consumption_asc", "range_desc", "parts_easy"]).optional().describe("Default recent. opportunity = primero los que piden bastante menos que autos iguales. range_desc = eléctricos con más autonomía. parts_easy = repuestos más fáciles."),
        page: z.number().int().min(1).max(500).optional().describe("Página de resultados, desde 1."),
        limit: z.number().int().min(1).max(24).optional().describe("Resultados a devolver (default 10)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => searchUsedCars(site, input))
  );

  server.registerTool(
    "find_car_opportunities",
    {
      title: "Oportunidades de autos usados",
      description:
        "Autos pedidos por DEBAJO de su cohorte fija: mismo modelo, año, versión, motor y caja, con km dentro de max(20.000, 30 %). Cada oportunidad pasa por su ficha (activa, mismo precio, sin choque/recupero/deuda/chapa extranjera declarados). Trae brecha %, brecha conservadora, la muestra (n, vendedores, p25/mediana/p75) y comparables con link.",
      inputSchema: {
        tier: z.enum(["strict", "exploratory"]).optional().describe("strict = evidencia sólida, exploratory = para explorar."),
        brand: z.string().max(40).optional().describe('Marca: "Toyota".'),
        ...subject,
        sort: z.enum(["gap", "price_asc", "year_desc", "km_asc", "consumption_asc"]).optional().describe("gap = mayor brecha."),
        page: z.number().int().min(1).max(200).optional().describe("Página de resultados, desde 1."),
        limit: z.number().int().min(1).max(20).optional().describe("Resultados a devolver (default 8)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => findCarOpportunities(site, input))
  );

  server.registerTool(
    "get_car",
    {
      title: "Ver un auto en detalle",
      description:
        "Ficha de un aviso de auto usado: versión, motor, km, consumo, la cohorte de autos iguales (mediana y rango) y dónde queda este precio, la referencia de la guía de ML, los riesgos que declara el vendedor con su frase y autos parecidos.",
      inputSchema: { key: z.string().min(3).max(300).describe("key que devuelven las otras tools o URL de la ficha.") },
      annotations: READ_ONLY,
    },
    safe((input) => getCar(site, input))
  );

  server.registerTool(
    "car_model_prices",
    {
      title: "Precios de un modelo por año y versión",
      description:
        "Cuánto se pide por un modelo: mediana y rango por año y por versión (motor y caja), la guía de precios de Mercado Libre, las oportunidades del modelo y los más baratos (de un año si se indica). Para '¿cuánto vale un Onix 2019?' o '¿a cuánto vendo mi auto?'.",
      inputSchema: {
        brand: z.string().min(2).max(40).describe('Marca: "Chevrolet".'),
        model: z.string().min(1).max(60).describe('Modelo: "Onix".'),
        year: z.number().int().min(1950).max(2100).optional().describe("Año, para ver los más baratos de ese año."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => carModelPrices(site, input))
  );

  server.registerTool(
    "car_declared_risks",
    {
      title: "Autos con deuda, choque o papeles declarados",
      description:
        "Avisos cuyo vendedor DECLARA un riesgo (deuda, papeles, siniestro/choque, recupero, mecánica, chapa extranjera, uso intensivo como ex taxi) con su frase textual, la severidad y cuánto menos pide frente a los mismos autos que no declaran nada; más el resumen por categoría. Útil para entender el descuento de un auto con deuda o para descartar riesgos.",
      inputSchema: {
        category: z.enum(CAR_RISK_CATEGORIES).optional().describe("Riesgo declarado (siniestro = choque, uso_intensivo = ex taxi)."),
        brand: z.string().max(40).optional().describe('Marca: "Fiat".'),
        onlyMeasured: z.boolean().optional().describe("Sólo los que tienen cohorte limpia para medir el descuento."),
        ...subject,
        page: z.number().int().min(1).max(200).optional().describe("Página de resultados, desde 1."),
        limit: z.number().int().min(1).max(20).optional().describe("Resultados a devolver (default 8)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => carDeclaredRisks(site, input))
  );

  server.registerTool(
    "car_market_report",
    {
      title: "Informe del mercado de autos usados",
      description:
        "Informe del mercado uruguayo de usados (oferta publicada, no ventas). Secciones: overview (tamaño, precio/año/km medianos, modelos con más oferta), budgets (qué modelos se consiguen con cada presupuesto: pasá budgetUsd), depreciation (cuánto pierde por año cada modelo: pasá model), negotiation (cuántos bajan el precio y cuánto), seller_gaps (automotora vs particular), valuation (cuánto restan los km y suma la caja automática), rotation.",
      inputSchema: {
        section: z.enum(["overview", "budgets", "depreciation", "negotiation", "seller_gaps", "valuation", "rotation"]).optional().describe("Default overview (budgets con budgetUsd, depreciation con model)."),
        budgetUsd: z.number().positive().optional().describe("Presupuesto en dólares para budgets, p. ej. 12000."),
        model: z.string().max(60).optional().describe('Modelo para depreciation, p. ej. "Onix" o "Chevrolet Prisma".'),
      },
      annotations: READ_ONLY,
    },
    safe((input) => carMarketReport(site, input))
  );
}

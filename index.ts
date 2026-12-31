import axios from "axios";
import { Request, Response } from "express";
import fs from "fs";
import moment from "moment-timezone";
import path from "path";
import { aiService } from "./classes/ai_service";
import { buildAduanaPayload } from "./classes/aduana/payload";
import { loadAduanaDoc } from "./classes/aduana/store";
import type { Lang } from "./classes/banks/news";
import { loadBriefing } from "./classes/banks/store";
import BCU_Details from "./classes/bcu_details";
import { cambio_info, NoHistoricalDataError } from "./classes/cambioInfo";
import CambioFortex from "./classes/cambios/fortex";
import CambioPando from "./classes/cambios/cambio_pando";
import { fortexRows } from "./classes/cambios/fortex";
import CambioPrex from "./classes/cambios/prex";
import { API_CONNECT_OPTIONS, MongooseServer, mongoose } from "./classes/database";
import server from "./classes/Express/ExpressSetup";
import { emptyLiveCosts } from "./classes/costs/refresh";
import { loadCosts } from "./classes/costs/store";
import { emptyLiveFinancing } from "./classes/financing/refresh";
import { loadFinancing } from "./classes/financing/store";
import { emptyTemasAnalysis } from "./classes/temas-analysis/refresh";
import { loadTemasAnalysis } from "./classes/temas-analysis/store";
import { debtReliefOf } from "./classes/debt/caps";
import { baselineTable as baselineBcuRates } from "./classes/bcurates/table";
import { loadBcuRates, loadCapEditions } from "./classes/bcurates/store";
import { BASELINE_FIGURES } from "./classes/figures/bands";
import { loadFigures } from "./classes/figures/store";
import { buildFuelResponse } from "./classes/combustibles/api";
import { questionOf } from "./classes/propertypanel/estimator";
import { estimateProperty, estimatorZones } from "./classes/propertypanel/estimatorStore";
import { loadSalarioReal } from "./classes/salarioreal/store";
import { BASELINE_FUEL_ROWS } from "./classes/combustibles/baseline";
import { loadFuelMeta, loadFuelRows } from "./classes/combustibles/store";
import { publicLoanRates } from "./classes/loans/store";
import {
  buildSantanderPreferentialRatesResponse,
  loadSantanderPreferentialRates,
} from "./classes/santander-preferential/store";
import {
  loadPreferentialRatesCatalog,
  preferentialRateProviderIds,
} from "./classes/preferential-rates/catalog";
import { isValidDayString, montevideoDayStart } from "./classes/intraday";
import { ALL_SOURCE_METAS } from "./classes/regional/catalog";
import { convert as convertRegional } from "./classes/regional/compare";
import {
  listRegionalSeries,
  loadRegionalChanges,
  loadRegionalHistory,
  loadRegionalSnapshot,
} from "./classes/regional/store";
import { buildSourcesReport, findSourceReport } from "./classes/regional/sources_report";
import {
  BASKET_ITEMS,
  BASKET_PINNED_AT,
  BASKET_VERSION,
  MIN_COVERAGE,
  MIN_QUALIFIED_STORES,
} from "./classes/precios/basket";
import { withinPlausibleRange } from "./classes/precios/geo";
import { cheapestRankable, coverageNote, ratioNote, whyNotRankable } from "./classes/precios/present";
import {
  loadArticleDetail,
  loadArticlesWithStats,
  loadChanges as loadPrecioChanges,
  loadLatestBasketDaily,
  loadAllStores,
  loadLatestStatDay,
  loadNationalStats,
  loadStore,
  loadStoreDeclarationCounts,
  loadStorePrices,
  loadStoresNear,
} from "./classes/precios/store";
import { buildStoreDetail, buildStoreIndex } from "./classes/precios/storePage";
import { REGIONAL_COUNTRY_CURRENCY } from "./classes/regional/types";
import { origins } from "./classes/origins";
import { buildRegistryResponse, REGISTRY_CACHE_KEY } from "./classes/bcuregistry/api";
import { loadResearch } from "./classes/bcuregistry/research";
import { loadEvents as loadRegistryEvents, loadInstitutions as loadRegistryInstitutions, loadRegistryMeta } from "./classes/bcuregistry/store";
import { redisCache } from "./classes/redis_cache";
import { createApiKeyMiddleware, type ApiClientInfo } from "./classes/apikeys/middleware";
import { checkCustomPrompt, PUBLIC_CUSTOM_PER_HOUR, takeCustomBudget } from "./classes/ai_custom_prompt";
import { clientIp } from "./classes/apikeys/client";
import { apiKeyStore, usageDaysRepo } from "./classes/apikeys/mongo";
import { adminAuth, registerApiKeyRoutes } from "./classes/apikeys/routes";
import { registerClaudeWorkRoutes } from "./classes/claude_work/routes";
import { takeAiRead } from "./classes/utebill/budget";
import { registerUteBillRoutes } from "./classes/utebill/routes";
import { registerPushedPageRoute } from "./classes/pushedpages/route";
import type { RedisLike } from "./classes/apikeys/counters";
import { notifyAdmin } from "./classes/notify";
import { ga4Configured } from "./classes/site-analytics/ga4";
import { isPartialSyncRun } from "./classes/sync_health";
import { emptyRealtime, fetchRealtime } from "./classes/site-analytics/realtime";
import { POSITIONSTACK_REVERSE_URL, reverseGeocodeQuery } from "./classes/geo/positionstack";
import { socialCardHandler } from "./classes/socialcards/route";
import sentryInit from "./sentry";

moment.tz.setDefault("America/Montevideo");
sentryInit();

// Helper function to create validation errors with available values
const createValidationError = (parameter: string, value: string, validValues: string[], suggestion?: string) => {
  return {
    error: `Invalid ${parameter} parameter`,
    parameter,
    value,
    validValues,
    suggestion: suggestion || `Use /parameters/${parameter === 'origin' ? 'origins' : parameter === 'code' ? 'currencies' : parameter === 'type' ? 'types' : 'locations'} to get all valid values`
  };
};

// Helper function to validate origin parameter
const validateOrigin = (origin: string): { isValid: boolean; error?: any } => {
  const validOrigins = Object.keys(origins);
  if (!validOrigins.includes(origin)) {
    return {
      isValid: false,
      error: createValidationError('origin', origin, validOrigins)
    };
  }
  return { isValid: true };
};

// Custom error class for API validation errors
class ValidationError extends Error {
  public statusCode: number;
  public details: any;

  constructor(message: string, details: any, statusCode: number = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/** A day, an origin/currency pair or a market pair that has no rows: 404 with a body, not a 500. */
class NotFoundError extends ValidationError {
  constructor(details: Record<string, unknown>) {
    super(String(details.error ?? "Not found"), details, 404);
  }
}

/**
 * `?date=` of the routes that read one day of the archive (`/`, `/ping`, `/exchange`,
 * `/parameters/*`). Each one used to parse it with a lenient moment and no check: `?date=abc` or
 * `?date=2026-02-30` reached Mongo as an Invalid Date and came back as a 500 carrying mongoose's
 * cast message, and `/` opened one Redis key per distinct string. Now only a calendar day passes.
 */
const dateQueryParam = (raw: unknown): { day: string | null; start: Date | null } => {
  if (raw === undefined || raw === null || String(raw).trim() === "") return { day: null, start: null };
  const day = String(raw).trim();
  if (!isValidDayString(day)) {
    throw new ValidationError(
      "Invalid date parameter",
      createValidationError("date", day, [], "Date must be a calendar day in YYYY-MM-DD format")
    );
  }
  return { day, start: montevideoDayStart(day) };
};

// --- Regional board parameter helpers -------------------------------------
// The regional endpoints take country/currency/day filters. Every one of them
// validates the same way the rest of the API does: reject with the list of
// valid values rather than quietly returning an empty result set, which is the
// difference between "you typed ARG instead of AR" and "there is no data".

const REGIONAL_COUNTRIES = Object.keys(REGIONAL_COUNTRY_CURRENCY);

const regionalCountryParam = (raw: unknown): string | undefined => {
  if (raw === undefined || raw === null || String(raw).trim() === "") return undefined;
  const value = String(raw).trim().toUpperCase();
  if (!REGIONAL_COUNTRIES.includes(value)) {
    throw new ValidationError(
      "Invalid country parameter",
      createValidationError("country", String(raw), REGIONAL_COUNTRIES, "Country must be one of AR, BR, CL, PY, BO, UY")
    );
  }
  return value;
};

const regionalCurrencyParam = (raw: unknown, parameter: string): string | undefined => {
  if (raw === undefined || raw === null || String(raw).trim() === "") return undefined;
  const value = String(raw).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(value)) {
    throw new ValidationError(
      `Invalid ${parameter} parameter`,
      createValidationError(parameter, String(raw), [], "Currency must be a 3-letter ISO code, e.g. ARS")
    );
  }
  return value;
};

const regionalDayParam = (raw: unknown, parameter: string): string | undefined => {
  if (raw === undefined || raw === null || String(raw).trim() === "") return undefined;
  const value = String(raw).trim();
  if (!isValidDayString(value)) {
    throw new ValidationError(
      `Invalid ${parameter} parameter`,
      createValidationError(parameter, value, [], "Date must be a calendar day in YYYY-MM-DD format")
    );
  }
  return value;
};

/**
 * What `GET /regional` answers before the job has ever run, or if its document
 * is missing. An empty board with the same shape beats a 500 or a null: a
 * client that renders it shows "sin datos", not a crash.
 */
const emptyRegionalSnapshot = (): any => ({
  generatedAt: null,
  oldestQuoteAt: null,
  quotes: [],
  board: [],
  gaps: [],
  cross: [],
  routes: [],
  sources: [],
  rejected: [],
});

// Helper function to format bytes into human-readable string
const formatBytes = (bytes: number): string => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

// Helper function to format uptime into human-readable string
const formatUptime = (seconds: number): string => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${secs}s`);
  return parts.join(" ");
};

const main = async () => {
  console.log("Start connection");
  await MongooseServer.startConnectionPromise(API_CONNECT_OPTIONS);
  
  // Connect to Redis cache
  const redisConnected = await redisCache.connect();
  if (redisConnected) {
    console.log("✅ Redis cache layer active");
  } else {
    console.warn("⚠️ Redis cache not available — running without cache layer");
  }
  
  console.log("Start express");

  // Claves de API, planes y medidor de uso (classes/apikeys/, docs/api/API_KEYS.md). Va antes de
  // la primera ruta y después de CORS, así el preflight nunca llega. La API no exige clave: la usa
  // para identificar, medir y dar el plan de cada cliente.
  const apiKeyRedis = () => redisCache.getClient() as unknown as RedisLike | null;
  server.getApp().use(
    createApiKeyMiddleware({
      redis: apiKeyRedis,
      lookup: (hash) => apiKeyStore().findActiveByHash(hash),
      isKnownValid: (hash) => apiKeyStore().isKnownValid(hash),
    })
  );
  registerApiKeyRoutes(server.getApp(), {
    store: apiKeyStore,
    usageRepo: usageDaysRepo,
    redis: apiKeyRedis,
    notify: (text) => notifyAdmin(text),
  });
  // Las preguntas para Claude que contesta la OMEN 15 (classes/claude_work/).
  registerClaudeWorkRoutes(server.getApp(), () => redisCache.getClient());
  // La factura de UTE de la calculadora solar (classes/utebill/).
  registerUteBillRoutes(server.getApp(), {
    takeAiRead: () => takeAiRead(redisCache.getClient() as any),
  });

  /**
   * @openapi
   * /usage:
   *   get:
   *     tags:
   *       - Health
   *     summary: Tu plan y tu consumo
   *     description: |
   *       Con una clave (`X-API-Key`, `Authorization: Bearer cu_…` o `?api_key=`) devuelve su plan,
   *       sus límites y lo consumido en este minuto y en el día (Montevideo). Sin clave, el plan
   *       anónimo. Claves gratuitas en https://cambio-uruguay.com/empresas.
   *     responses:
   *       200:
   *         description: Plan, límites y consumo
   */
  
  /**
   * @openapi
   * /:
   *   get:
   *     tags:
   *       - Exchange Data
   *     summary: Obtener todos los tipos de cambio
   *     description: |
   *       Retorna todos los tipos de cambio disponibles para la fecha especificada.
   *       Si no se especifica fecha, retorna los tipos de cambio más recientes.
   *       
   *       Los datos incluyen información de múltiples casas de cambio en Uruguay,
   *       con precios de compra y venta para diferentes monedas.
   *     parameters:
   *       - $ref: '#/components/parameters/DateParam'
   *     responses:
   *       200:
   *         description: Lista de tipos de cambio exitosa
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/ExchangeData'
   *             examples:
   *               success:
   *                 summary: Respuesta exitosa
   *                 value:
   *                   - origin: "la_favorita"
   *                     code: "USD"
   *                     type: ""
   *                     buy: 38.75
   *                     sell: 41.15
   *                     date: "2025-08-09T03:00:00.000Z"
   *                     name: "Dólar Estadounidense"
   *                   - origin: "brou"
   *                     code: "EUR"
   *                     type: ""
   *                     buy: 44.07
   *                     sell: 49.45
   *                     date: "2025-08-09T03:00:00.000Z"
   *                     name: "Euro"
   *       500:
   *         $ref: '#/components/responses/InternalError'
   */
  server.getJson("/", async (req: Request): Promise<any> => {
    const { day: date, start: dateM } = dateQueryParam(req.query.date);
    console.log("Date", dateM);
    const cacheKey = `data:${date || "latest"}`;
    const res = await redisCache.getOrSet(cacheKey, () => cambio_info.get_data(dateM, req.query), 30);
    if (!res?.length) {
      throw new NotFoundError({
        error: "No results found",
        date: date ?? null,
        suggestion: "There are no quotes for that day. Omit date for today's quotes.",
      });
    }
    return res;
  });

  /**
   * @openapi
   * /changes:
   *   get:
   *     tags: [Evolution]
   *     summary: Últimos cambios reales de cotización
   *     description: Devuelve únicamente transiciones donde cambió compra o venta; las verificaciones sin cambios no generan registros.
   *     parameters:
   *       - { name: origin, in: query, schema: { type: string } }
   *       - { name: code, in: query, schema: { type: string, example: USD } }
   *       - { name: type, in: query, schema: { type: string } }
   *       - { name: since, in: query, schema: { type: string, format: date-time } }
   *       - { name: limit, in: query, schema: { type: integer, minimum: 1, maximum: 200, default: 100 } }
   *     responses:
   *       200:
   *         description: Cambios ordenados del más reciente al más antiguo
   */
  server.getJson("changes", async (req: Request): Promise<any> => {
    const origin = req.query.origin
      ? String(req.query.origin).trim().toLowerCase()
      : undefined;
    if (origin) {
      const validation = validateOrigin(origin);
      if (!validation.isValid) {
        throw new ValidationError("Invalid origin parameter", validation.error);
      }
    }

    const since = req.query.since
      ? new Date(String(req.query.since))
      : undefined;
    if (since && Number.isNaN(since.getTime())) {
      throw new ValidationError(
        "Invalid since parameter",
        createValidationError(
          "since",
          String(req.query.since),
          [],
          "Since must be a valid ISO date-time"
        )
      );
    }

    const rawLimit = req.query.limit === undefined
      ? 100
      : Number(req.query.limit);
    if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 200) {
      throw new ValidationError(
        "Invalid limit parameter",
        createValidationError(
          "limit",
          String(req.query.limit),
          [],
          "Limit must be an integer between 1 and 200"
        )
      );
    }

    const changes = await cambio_info.get_rate_changes({
      origin,
      code: req.query.code
        ? String(req.query.code).trim().toUpperCase()
        : undefined,
      type: req.query.type === undefined
        ? undefined
        : String(req.query.type).trim(),
      since,
      limit: rawLimit,
    });
    return { asOf: new Date().toISOString(), changes };
  });

  /**
   * @openapi
   * /market-change:
   *   get:
   *     tags: [Evolution]
   *     summary: Variación del mercado contra una hora exacta
   *     description: Compara el promedio actual con el estado reconstruido exactamente N horas atrás (24 por defecto).
   *     parameters:
   *       - { name: hours, in: query, schema: { type: integer, minimum: 1, maximum: 720, default: 24 } }
   *     responses:
   *       200:
   *         description: Variación por moneda usando las mismas cotizaciones en ambos extremos
   */
  server.getJson("market-change", async (req: Request): Promise<any> => {
    const hours = req.query.hours === undefined
      ? 24
      : Number(req.query.hours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 720) {
      throw new ValidationError(
        "Invalid hours parameter",
        createValidationError(
          "hours",
          String(req.query.hours),
          [],
          "Hours must be an integer between 1 and 720"
        )
      );
    }

    return redisCache.getOrSet(
      `market-change:${hours}`,
      () => cambio_info.get_market_change(hours),
      30
    );
  });

  /**
   * @openapi
   * /intraday:
   *   get:
   *     tags: [Evolution]
   *     summary: Cotización y variación intradía de un día concreto
   *     description: |
   *       Devuelve, para un día calendario de Montevideo, la apertura, el último
   *       valor, el máximo, el mínimo y la lista de cambios reales de cada
   *       cotización pública de una moneda.
   *
   *       La apertura no se lee de la fila diaria (esa fila se sobrescribe en cada
   *       sync, así que es el cierre): se reconstruye con el `previousBuy`/`previousSell`
   *       del primer cambio del día y, si el día no tuvo cambios, con el último
   *       estado conocido anterior. `openSource` dice cuál de los caminos se usó.
   *
   *       Endpoint público, sin autenticación y sin datos personales: sólo precios
   *       publicados por las casas de cambio.
   *     parameters:
   *       - { name: date, in: query, schema: { type: string, format: date, example: "2026-08-20" }, description: "Día en zona America/Montevideo. Por defecto, hoy." }
   *       - { name: code, in: query, schema: { type: string, default: USD, example: USD } }
   *       - { name: origins, in: query, schema: { type: string }, description: "Lista de origins separada por comas." }
   *       - { name: type, in: query, schema: { type: string, example: EBROU }, description: "Tipo exacto de cotización. Vacío = cotización simple; hoy también existen EBROU y TRANSFERENCIA." }
   *     responses:
   *       200:
   *         description: Serie intradía por cotización más el resumen del día
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   */
  server.getJson("intraday", async (req: Request): Promise<any> => {
    const code = String(req.query.code || "USD").trim().toUpperCase();
    if (!/^[A-Z]{2,5}$/.test(code)) {
      throw new ValidationError(
        "Invalid code parameter",
        createValidationError(
          "code",
          String(req.query.code),
          [],
          "Code must be a 2-5 letter currency code, e.g. USD"
        )
      );
    }

    const rawDate = req.query.date === undefined ? "" : String(req.query.date).trim();
    if (rawDate && !isValidDayString(rawDate)) {
      throw new ValidationError(
        "Invalid date parameter",
        createValidationError(
          "date",
          rawDate,
          [],
          "Date must be a calendar day in YYYY-MM-DD format"
        )
      );
    }
    const dayStart = montevideoDayStart(rawDate || undefined);
    if (dayStart.getTime() > montevideoDayStart().getTime()) {
      throw new ValidationError(
        "Invalid date parameter",
        createValidationError(
          "date",
          rawDate,
          [],
          "Date cannot be in the future"
        )
      );
    }

    let originList: string[] | undefined;
    if (req.query.origins !== undefined) {
      originList = String(req.query.origins)
        .split(",")
        .map(value => value.trim().toLowerCase())
        .filter(Boolean);
      for (const origin of originList) {
        const validation = validateOrigin(origin);
        if (!validation.isValid) {
          throw new ValidationError("Invalid origins parameter", validation.error);
        }
      }
    }

    const type =
      req.query.type === undefined ? undefined : String(req.query.type).trim();

    const dayKey = moment.tz(dayStart, "America/Montevideo").format("YYYY-MM-DD");
    const isToday = dayKey === moment.tz("America/Montevideo").format("YYYY-MM-DD");
    const cacheKey = `intraday:${dayKey}:${code}:${originList?.join(",") || "all"}:${
      type === undefined ? "any" : type || "plain"
    }`;

    return redisCache.getOrSet(
      cacheKey,
      () =>
        cambio_info.get_intraday({
          code,
          dayStart,
          origins: originList,
          type,
        }),
      // A finished day never changes again; today's window moves every sync.
      isToday ? 30 : 3600
    );
  });

  /**
   * @openapi
   * /regional:
   *   get:
   *     tags: [Regional]
   *     summary: Tablero de cotizaciones de la región (AR, BR, PY, CL, BO, UY)
   *     description: |
   *       Una foto del dólar en los seis países, con TODOS los mercados que cada
   *       uno publica: los siete dólares argentinos (oficial, blue, MEP, CCL,
   *       mayorista, cripto y tarjeta), el fixing PTAX y el dólar turismo
   *       brasileños, el referencial y la planilla del Banco Central del
   *       Paraguay, el dólar observado chileno, el oficial y el paralelo
   *       bolivianos, y el mejor precio entre las casas de cambio uruguayas.
   *
   *       Además de las cotizaciones crudas devuelve lo derivado: la brecha
   *       entre el precio oficial y el que se consigue en cada país, la matriz
   *       de cruces regionales implícitos por el dólar, y la comparación de
   *       rutas ("comprar la moneda acá" contra "llevar dólares y cambiarlos
   *       allá") para cada vecino.
   *
   *       Cada cotización dice de qué fuente salió, cuándo la fijó esa fuente,
   *       qué tipo de precio es (`official`, `parallel`, `retail`, ...) y qué
   *       otras fuentes publicaron ese mismo mercado (`corroboratedBy`) con la
   *       diferencia máxima entre ellas (`disagreementPct`). `rejected` lista lo
   *       que el validador descartó y por qué.
   *
   *       Se actualiza cada 20 minutos. Endpoint público, sin autenticación.
   *     responses:
   *       200:
   *         description: Snapshot regional completo
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 generatedAt: { type: string, format: date-time }
   *                 oldestQuoteAt: { type: string, format: date-time, nullable: true }
   *                 quotes:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       id: { type: string, example: "AR:blue:USDARS" }
   *                       country: { type: string, enum: [AR, BR, CL, PY, BO, UY] }
   *                       market: { type: string, example: blue }
   *                       label: { type: string, example: "Dólar blue" }
   *                       kind: { type: string, enum: [official, wholesale, parallel, financial, card, retail, reference] }
   *                       base: { type: string, example: USD }
   *                       quote: { type: string, example: ARS }
   *                       buy: { type: number, nullable: true }
   *                       sell: { type: number, nullable: true }
   *                       avg: { type: number }
   *                       spreadPct: { type: number, nullable: true }
   *                       variationPct: { type: number, nullable: true }
   *                       updatedAt: { type: string, format: date-time }
   *                       source: { type: string, example: ar_bluelytics }
   *                       sourceUrl: { type: string }
   *                       corroboratedBy: { type: array, items: { type: string } }
   *                       disagreementPct: { type: number, nullable: true }
   *                 board: { type: array, items: { type: object } }
   *                 gaps: { type: array, items: { type: object } }
   *                 cross: { type: array, items: { type: object } }
   *                 routes: { type: array, items: { type: object } }
   *                 sources: { type: array, items: { type: object } }
   *                 rejected: { type: array, items: { type: object } }
   */
  server.getJson("regional", async (): Promise<any> => {
    return redisCache.getOrSet(
      "regional:snapshot",
      async () => (await loadRegionalSnapshot()) ?? emptyRegionalSnapshot(),
      120
    );
  });

  /**
   * @openapi
   * /regional/sources:
   *   get:
   *     tags: [Regional]
   *     summary: Las fuentes del tablero regional, con el estado de cada una
   *     description: |
   *       Quién publica cada número, con qué acceso (API documentada o scraping
   *       de HTML), qué aporta que no aporte ninguna otra — y **cómo le fue en la
   *       última corrida**: si respondió, cuánto tardó, qué mercados terminó
   *       publicando, en cuáles quedó como corroboración de otra, qué se le
   *       descartó y con qué motivo.
   *
   *       Los feeds mundiales traen `country: null` y `scope: "global"`: no
   *       describen a un país en particular y ponerles uno era engañoso.
   *
   *       `summary.singleSourceMarkets` es el número que importa vigilar: son los
   *       mercados que hoy dependen de una sola lectura.
   *     responses:
   *       200:
   *         description: Catálogo y estado de las fuentes
   */
  server.getJson("regional/sources", async (): Promise<any> => {
    return redisCache.getOrSet(
      "regional:sources",
      async () => buildSourcesReport(ALL_SOURCE_METAS, await loadRegionalSnapshot()),
      120
    );
  });

  /**
   * @openapi
   * /regional/sources/{id}:
   *   get:
   *     tags: [Regional]
   *     summary: Una sola fuente, con todo lo que se sabe de ella
   *     parameters:
   *       - { name: id, in: path, required: true, schema: { type: string, example: py_bcp } }
   *     responses:
   *       200:
   *         description: Ficha de la fuente
   *       404:
   *         description: No existe una fuente con ese id
   */
  server.getJson("regional/sources/:id", async (req: Request): Promise<any> => {
    const id = String(req.params.id || "").trim();
    const report = await redisCache.getOrSet(
      "regional:sources",
      async () => buildSourcesReport(ALL_SOURCE_METAS, await loadRegionalSnapshot()),
      120
    );
    const source = findSourceReport(report, id);
    if (!source) {
      throw new ValidationError(
        "Invalid id parameter",
        createValidationError(
          "id",
          id,
          report.sources.map((entry: any) => entry.id),
          "Use /regional/sources to list every source id"
        ),
        404
      );
    }
    return { generatedAt: report.generatedAt, source };
  });

  /**
   * @openapi
   * /regional/changes:
   *   get:
   *     tags: [Regional]
   *     summary: Cada movimiento de precio del tablero regional
   *     description: |
   *       Una fila por cada vez que un precio cambió, **sin umbral mínimo**: un
   *       guaraní, un centavo de real o una diezmilésima de peso entran igual.
   *
   *       Es la otra mitad de `/regional/history`: la fila diaria guarda el
   *       cierre y se sobrescribe en cada corrida, así que lo que pasa adentro de
   *       un día sólo existe acá.
   *
   *       La RESOLUCIÓN es la del trabajo que lo alimenta: se ve lo que hay
   *       cuando se mira, cada diez minutos. Dos movimientos dentro de la misma
   *       ventana quedan registrados como uno, del primer valor al último; por
   *       eso cada fila trae `observedAt` (cuándo lo vimos), `sourceUpdatedAt`
   *       (cuándo dice la fuente que se fijó) y `sinceMinutes` (cuánto pasó desde
   *       la lectura anterior de ese mercado).
   *     parameters:
   *       - { name: key, in: query, schema: { type: string, example: "AR:blue:USDARS" }, description: Clave exacta del mercado }
   *       - { name: country, in: query, schema: { type: string, enum: [AR, BR, CL, PY, BO, UY] } }
   *       - { name: market, in: query, schema: { type: string, example: blue } }
   *       - { name: base, in: query, schema: { type: string, example: USD } }
   *       - { name: quote, in: query, schema: { type: string, example: ARS } }
   *       - { name: from, in: query, schema: { type: string, format: date-time } }
   *       - { name: to, in: query, schema: { type: string, format: date-time } }
   *       - { name: limit, in: query, schema: { type: integer, minimum: 1, maximum: 5000, default: 500 } }
   *     responses:
   *       200:
   *         description: Movimientos, del más nuevo al más viejo
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   */
  server.getJson("regional/changes", async (req: Request): Promise<any> => {
    const country = regionalCountryParam(req.query.country);
    const base = regionalCurrencyParam(req.query.base, "base");
    const quote = regionalCurrencyParam(req.query.quote, "quote");
    const market = req.query.market === undefined ? undefined : String(req.query.market).trim();
    const key = req.query.key === undefined ? undefined : String(req.query.key).trim();

    const parseStamp = (raw: unknown, parameter: string): string | undefined => {
      if (raw === undefined || String(raw).trim() === "") return undefined;
      const value = String(raw).trim();
      if (Number.isNaN(Date.parse(value))) {
        throw new ValidationError(
          `Invalid ${parameter} parameter`,
          createValidationError(parameter, value, [], "Use an ISO 8601 date or date-time")
        );
      }
      return value;
    };
    const from = parseStamp(req.query.from, "from");
    const to = parseStamp(req.query.to, "to");

    let limit = 500;
    if (req.query.limit !== undefined) {
      limit = Number(req.query.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 5000) {
        throw new ValidationError(
          "Invalid limit parameter",
          createValidationError("limit", String(req.query.limit), [], "Limit must be an integer between 1 and 5000")
        );
      }
    }

    const cacheKey = `regional:changes:${key || "all"}:${country || "all"}:${market || "all"}:${base || "all"}:${
      quote || "all"
    }:${from || "-"}:${to || "-"}:${limit}`;

    return redisCache.getOrSet(
      cacheKey,
      async () => {
        const changes = await loadRegionalChanges({ key, country, market, base, quote, from, to, limit });
        return {
          count: changes.length,
          newest: changes.length ? changes[0].observedAt : null,
          oldest: changes.length ? changes[changes.length - 1].observedAt : null,
          changes,
        };
      },
      60
    );
  });

  /**
   * @openapi
   * /regional/series:
   *   get:
   *     tags: [Regional]
   *     summary: Qué series históricas existen y desde cuándo
   *     description: |
   *       Una fila por serie almacenada, con la cantidad de días y el rango de
   *       fechas. Las argentinas arrancan en 2011 y la brasileña antes; las que
   *       ningún tercero publica (Paraguay, Bolivia, el tablero uruguayo)
   *       arrancan el día que este trabajo corrió por primera vez.
   *     responses:
   *       200:
   *         description: Catálogo de series
   */
  server.getJson("regional/series", async (): Promise<any> => {
    return redisCache.getOrSet(
      "regional:series",
      async () => ({ series: await listRegionalSeries() }),
      1800
    );
  });

  /**
   * @openapi
   * /regional/history:
   *   get:
   *     tags: [Regional]
   *     summary: Serie diaria de un mercado regional
   *     description: |
   *       Devuelve un punto por día (cierre) filtrando por país, mercado y par.
   *       Las series con historia propia del publicador llegan hasta 2011
   *       (dólares argentinos) o antes (PTAX brasileño); el resto empieza el día
   *       que este tablero se publicó.
   *
   *       Sin filtros devuelve TODAS las series mezcladas, lo cual casi nunca es
   *       lo que se quiere: filtrar por `country` + `market` es lo habitual.
   *     parameters:
   *       - { name: country, in: query, schema: { type: string, enum: [AR, BR, CL, PY, BO, UY] } }
   *       - { name: market, in: query, schema: { type: string, example: blue } }
   *       - { name: base, in: query, schema: { type: string, example: USD } }
   *       - { name: quote, in: query, schema: { type: string, example: ARS } }
   *       - { name: from, in: query, schema: { type: string, format: date, example: "2024-01-01" } }
   *       - { name: to, in: query, schema: { type: string, format: date } }
   *       - { name: limit, in: query, schema: { type: integer, minimum: 1, maximum: 20000, default: 5000 } }
   *     responses:
   *       200:
   *         description: Puntos diarios en orden cronológico
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   */
  server.getJson("regional/history", async (req: Request): Promise<any> => {
    const country = regionalCountryParam(req.query.country);
    const base = regionalCurrencyParam(req.query.base, "base");
    const quote = regionalCurrencyParam(req.query.quote, "quote");
    const market = req.query.market === undefined ? undefined : String(req.query.market).trim();
    const from = regionalDayParam(req.query.from, "from");
    const to = regionalDayParam(req.query.to, "to");

    let limit = 5000;
    if (req.query.limit !== undefined) {
      limit = Number(req.query.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 20000) {
        throw new ValidationError(
          "Invalid limit parameter",
          createValidationError("limit", String(req.query.limit), [], "Limit must be an integer between 1 and 20000")
        );
      }
    }

    const cacheKey = `regional:history:${country || "all"}:${market || "all"}:${base || "all"}:${quote || "all"}:${
      from || "-"
    }:${to || "-"}:${limit}`;

    return redisCache.getOrSet(
      cacheKey,
      async () => {
        const points = await loadRegionalHistory({ country, market, base, quote, from, to, limit });
        return {
          count: points.length,
          from: points.length ? points[0].day : null,
          to: points.length ? points[points.length - 1].day : null,
          points,
        };
      },
      // A closed day never changes; only a query that includes today can move.
      1800
    );
  });

  /**
   * @openapi
   * /regional/compare:
   *   get:
   *     tags: [Regional]
   *     summary: "¿Compro la moneda acá o llevo dólares?"
   *     description: |
   *       Para cada vecino compara dos rutas con precios reales: comprar la
   *       moneda en una casa de cambio uruguaya, o comprar dólares acá y
   *       cambiarlos allá. Devuelve el costo de una unidad por cada ruta, cuál
   *       gana y por cuánto.
   *
   *       Con `amount` devuelve además cuánto sale esa cantidad por cada ruta.
   *     parameters:
   *       - { name: currency, in: query, schema: { type: string, example: ARS }, description: "Limitar a una moneda (ARS, BRL, PYG, CLP, BOB)." }
   *       - { name: amount, in: query, schema: { type: number, example: 10000 }, description: "Cantidad de moneda extranjera a costear." }
   *     responses:
   *       200:
   *         description: Comparación de rutas
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   */
  server.getJson("regional/compare", async (req: Request): Promise<any> => {
    const currency = regionalCurrencyParam(req.query.currency, "currency");
    let amount: number | null = null;
    if (req.query.amount !== undefined) {
      amount = Number(req.query.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new ValidationError(
          "Invalid amount parameter",
          createValidationError("amount", String(req.query.amount), [], "Amount must be a number greater than or equal to 0")
        );
      }
    }

    const snapshot = await redisCache.getOrSet(
      "regional:snapshot",
      async () => (await loadRegionalSnapshot()) ?? emptyRegionalSnapshot(),
      120
    );

    const comparisons = (snapshot.routes || []).filter(
      (comparison: any) => !currency || comparison.currency === currency
    );

    return {
      generatedAt: snapshot.generatedAt ?? null,
      amount,
      comparisons: comparisons.map((comparison: any) => ({
        ...comparison,
        routes: comparison.routes.map((route: any) => ({
          ...route,
          ...(amount === null ? {} : { total: Math.round(route.costPerUnit * amount * 100) / 100 }),
        })),
      })),
    };
  });

  /**
   * @openapi
   * /regional/convert:
   *   get:
   *     tags: [Regional]
   *     summary: Convertir entre monedas de la región, pasando por el dólar
   *     description: |
   *       El dólar es el pivote porque es la única moneda que los seis países
   *       cotizan directamente. `market` fija el mercado del lado de origen: la
   *       diferencia entre convertir pesos argentinos al oficial y al blue es
   *       justamente el sentido del parámetro.
   *
   *       La respuesta incluye `legs`, los identificadores de las cotizaciones
   *       usadas, para que cualquier resultado se pueda rehacer a mano.
   *     parameters:
   *       - { name: from, in: query, required: true, schema: { type: string, example: ARS } }
   *       - { name: to, in: query, required: true, schema: { type: string, example: UYU } }
   *       - { name: amount, in: query, schema: { type: number, default: 1 } }
   *       - { name: market, in: query, schema: { type: string, example: blue }, description: "Mercado del lado de origen (blue, oficial, ptax, turismo, ...)." }
   *     responses:
   *       200:
   *         description: Resultado de la conversión con las cotizaciones usadas
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       404:
   *         description: No hay cotizaciones para ese par
   */
  server.getJson("regional/convert", async (req: Request): Promise<any> => {
    const from = regionalCurrencyParam(req.query.from, "from");
    const to = regionalCurrencyParam(req.query.to, "to");
    if (!from || !to) {
      throw new ValidationError(
        "Missing currency parameter",
        createValidationError("from", String(req.query.from ?? ""), [], "Both from and to are required, e.g. from=ARS&to=UYU")
      );
    }
    let amount = 1;
    if (req.query.amount !== undefined) {
      amount = Number(req.query.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new ValidationError(
          "Invalid amount parameter",
          createValidationError("amount", String(req.query.amount), [], "Amount must be a number greater than or equal to 0")
        );
      }
    }
    const market = req.query.market === undefined ? undefined : String(req.query.market).trim();

    const snapshot = await redisCache.getOrSet(
      "regional:snapshot",
      async () => (await loadRegionalSnapshot()) ?? emptyRegionalSnapshot(),
      120
    );

    const result = convertRegional(snapshot.quotes || [], from, to, amount, market);
    if (!result) {
      throw new NotFoundError({
        error: "No hay cotizaciones para ese par",
        from,
        to,
        market: market ?? null,
        available: Object.values(REGIONAL_COUNTRY_CURRENCY),
      });
    }
    return { ...result, market: market ?? null, generatedAt: snapshot.generatedAt ?? null };
  });

  /**
   * @openapi
   * /precios/articles:
   *   get:
   *     tags: [Precios]
   *     summary: Catalogo de articulos del SIPC con las estadisticas del dia
   *     description: |
   *       Los precios son los del SIPC (Sistema de Informacion de Precios al
   *       Consumidor, MEF / Area Defensa del Consumidor), la fuente oficial:
   *       `precios.gub.uy` responde 301 hacia `www.precios.uy`.
   *
   *       Lo que agrega esta API es la SERIE DIARIA por articulo el mismo dia,
   *       que el comparador oficial no muestra: su API devuelve solo el precio
   *       vigente con su fecha y no tiene endpoint de serie. El SIPC si guarda
   *       su historico desde 2007 y publica los precios diarios como datos
   *       abiertos, en un archivo anual que se actualiza cada tres meses.
   *     responses:
   *       200:
   *         description: Catalogo con minimo, mediana y maximo nacional por articulo
   */
  server.getJson("precios/articles", async (): Promise<any> => {
    return redisCache.getOrSet(
      "precios:articles",
      async () => {
        const day = await loadLatestStatDay();
        if (!day) return { day: null, count: 0, basket: null, articles: [] };
        const articles = await loadArticlesWithStats(day);
        return {
          day,
          count: articles.length,
          basket: {
            version: BASKET_VERSION,
            pinnedAt: BASKET_PINNED_AT,
            items: BASKET_ITEMS.length,
            minCoverage: MIN_COVERAGE,
            minStoresPerScope: MIN_QUALIFIED_STORES,
          },
          articles,
        };
      },
      900
    );
  });

  /**
   * @openapi
   * /precios/article/{id}:
   *   get:
   *     tags: [Precios]
   *     summary: Precio de un articulo local por local, con su antiguedad
   *     description: |
   *       Cada fila trae la FECHA que declara el origen. El 94 % son del dia o
   *       del anterior, pero hay gondolas que no se actualizan desde hace
   *       semanas, asi que `freshness` viene en cada fila y **`cheapest` nunca
   *       es una fila `stale` ni una marcada `suspect`** - ordenar por precio a
   *       secas sube al titular la gondola mas vieja o el error de carga.
   *
   *       `promo: true` significa que el origen declaro la celda como
   *       `oferta - $N`: es 1 de cada 10 filas y es lo que se paga hoy, asi que
   *       si puede encabezar.
   *     parameters:
   *       - { name: id, in: path, required: true, schema: { type: integer } }
   *     responses:
   *       200:
   *         description: Filas por local, estadisticas del dia y serie propia
   */
  server.getJson("precios/article/:id", async (req: Request): Promise<any> => {
    const articleId = Number(req.params.id);
    if (!Number.isInteger(articleId) || articleId < 1) {
      throw new ValidationError(
        "Invalid id parameter",
        createValidationError("id", String(req.params.id), [], "Use an article id from /precios/articles")
      );
    }
    return redisCache.getOrSet(
      `precios:article:${articleId}`,
      async () => {
        const day = (await loadLatestStatDay()) || new Date().toISOString().slice(0, 10);
        const detail = await loadArticleDetail(articleId, day);
        return {
          day,
          article: detail.article,
          stats: detail.stats,
          series: detail.series,
          cheapest: cheapestRankable(detail.rows),
          rows: detail.rows.map((row: any) => ({ ...row, blockedReason: whyNotRankable(row) })),
        };
      },
      900
    );
  });

  /**
   * @openapi
   * /precios/basket:
   *   get:
   *     tags: [Precios]
   *     summary: Canasta propia, nivel de precios por departamento y por cadena
   *     description: |
   *       La canasta esta PINNEADA y versionada, y se calcula solo con
   *       observaciones reales.
   *
   *       El orden es por canasta EMPAREJADA (`ratio`): lo que el local cobra
   *       por los articulos que declara, contra la mediana nacional de esos
   *       mismos articulos. No por el total, porque el total baja cuando al
   *       local le FALTAN articulos y no cuando es barato - medido, la
   *       correlacion entre cobertura y total crudo es 0,842 y de los diez mas
   *       baratos por total solo uno sigue estando entre los diez mas baratos
   *       por canasta emparejada.
   *
   *       Un local con menos del 70 % de la canasta no se rankea, y un
   *       departamento o cadena con menos de 5 locales calificados tampoco:
   *       dice `qualified: false`. No se publica ningun total completado.
   *
   *       `cheapestStores` son los 25 locales mas baratos del pais;
   *       `rankedStores` son TODOS los calificados en el mismo orden, con
   *       departamento, cadena y direccion, para filtrar por departamento.
   *     responses:
   *       200:
   *         description: Canasta del ultimo dia, con ambitos y veredictos de gondola
   */
  server.getJson("precios/basket", async (): Promise<any> => {
    return redisCache.getOrSet(
      "precios:basket",
      async () => {
        const doc = await loadLatestBasketDaily();
        if (!doc) return { day: null, basketVersion: null, scopes: [], cheapestStores: [] };
        return {
          ...doc,
          nationalRatioNote: ratioNote(doc.nationalRatio),
          cheapestStores: doc.cheapestStores.map((store) => ({
            ...store,
            ratioNote: ratioNote(store.ratio),
            coverageNote: coverageNote(store.coverage),
          })),
        };
      },
      900
    );
  });

  /**
   * @openapi
   * /precios/stores:
   *   get:
   *     tags: [Precios]
   *     summary: Locales que declaran precios, dentro de un radio
   *     description: |
   *       Los 18 locales del catalogo que no traen coordenada NO pueden entrar
   *       en una consulta por radio: sin coordenada no hay distancia.
   *     parameters:
   *       - { name: near, in: query, required: true, schema: { type: string, example: "-34.9011,-56.1645" } }
   *       - { name: r, in: query, schema: { type: number, default: 5 } }
   *     responses:
   *       200:
   *         description: Locales ordenados por distancia
   */
  server.getJson("precios/stores", async (req: Request): Promise<any> => {
    const near = req.query.near === undefined ? "" : String(req.query.near).trim();
    if (!near) {
      throw new ValidationError(
        "Missing near parameter",
        createValidationError("near", "", [], "Use near=lat,lon - for example near=-34.9011,-56.1645")
      );
    }
    const parts = near.split(",");
    const lat = Number(parts[0]);
    const lon = Number(parts[1]);
    if (!withinPlausibleRange(lat, lon)) {
      throw new ValidationError(
        "Invalid near parameter",
        createValidationError("near", near, [], "Use near=lat,lon with a coordinate inside Uruguay")
      );
    }
    let km = 5;
    if (req.query.r !== undefined) {
      km = Number(req.query.r);
      if (!Number.isFinite(km) || km <= 0 || km > 50) {
        throw new ValidationError(
          "Invalid r parameter",
          createValidationError("r", String(req.query.r), [], "Radius must be a number between 0 and 50 km")
        );
      }
    }
    return redisCache.getOrSet(
      `precios:stores:${lat.toFixed(4)}:${lon.toFixed(4)}:${km}`,
      async () => {
        const stores = await loadStoresNear(lat, lon, km);
        return { near: { lat, lon }, radiusKm: km, count: stores.length, stores };
      },
      900
    );
  });

  /**
   * @openapi
   * /precios/store/{id}:
   *   get:
   *     tags: [Precios]
   *     summary: Un local, con los precios que declara contra la mediana del pais
   *     description: |
   *       El `id` es el del catalogo de locales (`/precios/stores`), no el de
   *       las filas de precio del SIPC: la union se hace por coordenada al
   *       guardar.
   *
   *       `level` es el nivel de precios de la canasta emparejada y su puesto
   *       en el pais, el departamento y la cadena. Solo existe para los locales
   *       que declaran al menos el 70 % de la canasta; para los demas viene
   *       `null` y `counts` dice, articulo por articulo, cuantos precios estan
   *       por debajo o por encima de la mediana nacional.
   *     parameters:
   *       - { name: id, in: path, required: true, schema: { type: integer } }
   *     responses:
   *       200:
   *         description: Local, filas con su mediana, nivel y vecinos de cadena y departamento
   *       404:
   *         description: El id no esta en el catalogo
   */
  server.getJson("precios/store/:id", async (req: Request): Promise<any> => {
    const storeId = Number(req.params.id);
    if (!Number.isInteger(storeId) || storeId < 1) {
      throw new ValidationError(
        "Invalid id parameter",
        createValidationError("id", String(req.params.id), [], "Use a store id from /precios/store-index")
      );
    }
    return redisCache.getOrSet(
      `precios:store:${storeId}`,
      async () => {
        const store = await loadStore(storeId);
        if (!store) return { day: null, store: null };
        const [day, basket, prices] = await Promise.all([
          loadLatestStatDay(),
          loadLatestBasketDaily(),
          loadStorePrices(storeId),
        ]);
        const stats = day ? await loadNationalStats(day) : [];
        return buildStoreDetail({ day, store, prices, stats, rankedStores: basket?.rankedStores ?? [] });
      },
      900
    );
  });

  /**
   * @openapi
   * /precios/store-index:
   *   get:
   *     tags: [Precios]
   *     summary: Todos los locales que declaran precios, con cuantos declaran
   *     description: |
   *       Un local entra si tiene al menos una fila guardada. `current` cuenta
   *       las filas de las ultimas dos semanas; `indexable` es `current >= 30`.
   *     responses:
   *       200:
   *         description: Locales del catalogo con sus conteos
   */
  server.getJson("precios/store-index", async (): Promise<any> => {
    return redisCache.getOrSet(
      "precios:store-index",
      async () => {
        const [stores, counts, day] = await Promise.all([
          loadAllStores(),
          loadStoreDeclarationCounts(),
          loadLatestStatDay(),
        ]);
        const entries = buildStoreIndex(stores, counts);
        return { day, count: entries.length, stores: entries };
      },
      900
    );
  });

  /**
   * @openapi
   * /precios/changes:
   *   get:
   *     tags: [Precios]
   *     summary: Cada cambio de precio, sin umbral minimo
   *     description: |
   *       Es la mitad irreconstruible del archivo: la fila diaria se sobrescribe,
   *       asi que un movimiento solo existe si se escribio cuando paso. Se
   *       registra toda diferencia contra la lectura anterior, por chica que sea.
   *     parameters:
   *       - { name: articleId, in: query, schema: { type: integer } }
   *       - { name: storeId, in: query, schema: { type: integer } }
   *       - { name: day, in: query, schema: { type: string, format: date } }
   *       - { name: limit, in: query, schema: { type: integer, default: 500 } }
   *     responses:
   *       200:
   *         description: Movimientos de precio, del mas reciente al mas viejo
   */
  server.getJson("precios/changes", async (req: Request): Promise<any> => {
    const intParam = (raw: unknown, name: string): number | undefined => {
      if (raw === undefined || String(raw).trim() === "") return undefined;
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 1) {
        throw new ValidationError(
          `Invalid ${name} parameter`,
          createValidationError(name, String(raw), [], `${name} must be a positive integer`)
        );
      }
      return value;
    };
    const articleId = intParam(req.query.articleId, "articleId");
    const storeId = intParam(req.query.storeId, "storeId");
    let day: string | undefined;
    if (req.query.day !== undefined && String(req.query.day).trim() !== "") {
      day = String(req.query.day).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
        throw new ValidationError(
          "Invalid day parameter",
          createValidationError("day", day, [], "Use a YYYY-MM-DD date")
        );
      }
    }
    let limit = 500;
    if (req.query.limit !== undefined) {
      limit = Number(req.query.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 5000) {
        throw new ValidationError(
          "Invalid limit parameter",
          createValidationError("limit", String(req.query.limit), [], "Limit must be an integer between 1 and 5000")
        );
      }
    }
    return redisCache.getOrSet(
      `precios:changes:${articleId ?? "all"}:${storeId ?? "all"}:${day ?? "all"}:${limit}`,
      async () => {
        const changes = await loadPrecioChanges({ articleId, storeId, day, limit });
        return {
          count: changes.length,
          newest: changes.length ? changes[0].observedAt : null,
          oldest: changes.length ? changes[changes.length - 1].observedAt : null,
          changes,
        };
      },
      300
    );
  });

  /**
   * @openapi
   * /analytics/rates:
   *   get:
   *     tags: [Evolution]
   *     summary: Series de cotización por hora o por día
   *     description: Reconstruye el último valor conocido de cada casa por intervalo, usando el ledger intradía y el histórico diario anterior.
   *     parameters:
   *       - { name: code, in: query, schema: { type: string, example: USD } }
   *       - { name: origins, in: query, schema: { type: string }, description: Lista de origins separada por comas }
   *       - { name: from, in: query, required: true, schema: { type: string, format: date-time } }
   *       - { name: to, in: query, required: true, schema: { type: string, format: date-time } }
   *       - { name: interval, in: query, schema: { type: string, enum: [hour, day], default: hour } }
   *     responses:
   *       200:
   *         description: Series alineadas por intervalo y catálogo de filtros disponibles
   */
  server.getJson("analytics/rates", async (req: Request): Promise<any> => {
    const code = String(req.query.code || "USD").trim().toUpperCase();
    if (!/^[A-Z]{2,5}$/.test(code)) {
      throw new ValidationError(
        "Invalid code parameter",
        createValidationError(
          "code",
          code,
          [],
          "Code must contain between 2 and 5 uppercase letters"
        )
      );
    }

    const from = new Date(String(req.query.from || ""));
    const to = new Date(String(req.query.to || ""));
    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from >= to
    ) {
      throw new ValidationError(
        "Invalid analytics date range",
        createValidationError(
          "from/to",
          `${req.query.from || ""}/${req.query.to || ""}`,
          [],
          "From and to must be valid ISO date-times, and from must precede to"
        )
      );
    }

    const interval =
      req.query.interval === undefined
        ? "hour"
        : String(req.query.interval).trim().toLowerCase();
    if (interval !== "hour" && interval !== "day") {
      throw new ValidationError(
        "Invalid interval parameter",
        createValidationError(
          "interval",
          interval,
          ["hour", "day"]
        )
      );
    }

    const rangeDays = (to.getTime() - from.getTime()) / 86_400_000;
    const maxDays = interval === "hour" ? 31 : 730;
    if (rangeDays > maxDays) {
      throw new ValidationError(
        "Analytics range is too large",
        createValidationError(
          "from/to",
          `${rangeDays.toFixed(1)} days`,
          [],
          `${interval} interval supports at most ${maxDays} days`
        )
      );
    }

    const originsParam = req.query.origins
      ? String(req.query.origins)
          .split(",")
          .map(value => value.trim().toLowerCase())
          .filter(Boolean)
      : [];
    const selectedOrigins = [...new Set(originsParam)];
    if (selectedOrigins.length > 60) {
      throw new ValidationError(
        "Too many origins",
        createValidationError(
          "origins",
          String(selectedOrigins.length),
          [],
          "At most 60 origins can be requested"
        )
      );
    }
    for (const origin of selectedOrigins) {
      const validation = validateOrigin(origin);
      if (!validation.isValid || origin === "bcu") {
        throw new ValidationError(
          "Invalid origin parameter",
          validation.error ||
            createValidationError(
              "origin",
              origin,
              Object.keys(origins).filter(value => value !== "bcu")
            )
        );
      }
    }

    const normalizedOrigins = selectedOrigins.sort();
    const cacheKey = [
      "rate-analytics",
      code,
      interval,
      from.toISOString(),
      to.toISOString(),
      normalizedOrigins.join(",") || "all",
    ].join(":");
    return redisCache.getOrSet(
      cacheKey,
      () =>
        cambio_info.get_rate_analytics({
          code,
          origins: normalizedOrigins.length ? normalizedOrigins : undefined,
          from,
          to,
          interval,
        }),
      30
    );
  });

  /**
   * @openapi
   * /analytics/branches:
   *   get:
   *     tags: [Evolution]
   *     summary: Sucursales disponibles para filtrar analíticas
   *     description: Incluye sucursales activas aunque todavía no tengan coordenadas para el mapa.
   *     responses:
   *       200:
   *         description: Catálogo de sucursales activas
   */
  server.getJson("analytics/branches", async (): Promise<any> => {
    return redisCache.getOrSet(
      "rate-analytics:branches",
      () => cambio_info.getAnalyticsBranches(),
      600
    );
  });

  /**
   * @openapi
   * /ping:
   *   get:
   *     tags:
   *       - Health
   *     summary: Verificar disponibilidad de datos
   *     description: |
   *       Endpoint para verificar que la API tiene datos suficientes disponibles.
   *       Retorna información sobre la cantidad de registros disponibles y
   *       si cumple con el umbral mínimo esperado (≥100 registros).
   *     parameters:
   *       - $ref: '#/components/parameters/DateParam'
   *     responses:
   *       200:
   *         description: Verificación exitosa con datos suficientes
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PingResponse'
   *             examples:
   *               sufficient_data:
   *                 summary: Datos suficientes disponibles
   *                 value:
   *                   expected: true
   *                   total: 150
   *       500:
   *         description: Datos insuficientes o error del servidor
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PingResponse'
   *             examples:
   *               insufficient_data:
   *                 summary: Datos insuficientes
   *                 value:
   *                   expected: false
   *                   total: 50
   */
  server.get("ping", async (req: Request, res: Response): Promise<any> => {
    const { day: date, start: dateM } = dateQueryParam(req.query.date);
    console.log("Date", dateM);
    const result = await cambio_info.get_data(dateM, req.query);
    const expected = result.length > 0 && result.length >= 100;
    const fResponse = { expected: expected, total: result.length };
    if (expected) return res.status(200).json(fResponse);
    return res.status(500).json(fResponse);
  });

  /**
   * @openapi
   * /frozen-quotes:
   *   get:
   *     tags:
   *       - Health
   *     summary: Pizarras que no cambian de precio
   *     description: |
   *       Cotizaciones cuyo precio no se movió en 7 días o más, medido contra su propia historia.
   *
   *       Es la cuarta guarda del pipeline y mira un eje que las otras tres no ven: `rate_plausibility`
   *       compara compra contra venta por fila, `rate_audit` compara cada casa contra las demás, y el
   *       estado `stale` de /estado mira la FECHA de la fila. Un origen que publica fila fresca todos
   *       los días con el mismo número pasa las tres.
   *
   *       Importa porque el daño no es pasivo: el mercado se mueve y la pizarra quieta no, así que
   *       deriva al extremo de la distribución — y como el sitio ordena por "más barato", la sube al
   *       titular. Por eso cada fila trae `extreme`, que dice si esa cotización encabeza hoy su grupo.
   *
   *       Lo calcula el job de sync al final de cada corrida y se sirve desde archivo: esta ruta no
   *       toca la base.
   *     responses:
   *       200:
   *         description: Informe de pizarras congeladas
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 generatedAt:
   *                   type: string
   *                   format: date-time
   *                 windowDays:
   *                   type: number
   *                 checked:
   *                   type: number
   *                 quotes:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       origin: { type: string }
   *                       code: { type: string }
   *                       type: { type: string }
   *                       buy: { type: number, nullable: true }
   *                       sell: { type: number, nullable: true }
   *                       daysFrozen: { type: number }
   *                       capped:
   *                         type: boolean
   *                         description: la ventana entera está quieta, así que daysFrozen es un piso
   *                       lastChangedAt: { type: string, format: date-time, nullable: true }
   *                       extreme:
   *                         type: string
   *                         nullable: true
   *                         enum: [min-sell, max-sell, min-buy, max-buy]
   */
  server.get("frozen-quotes", async (req: Request, res: Response): Promise<any> => {
    // Servido desde el archivo que escribe el sync, no recalculado: leer 120 días de historia en una
    // ruta pública sería regalarle a cualquiera una consulta cara sobre la colección más grande.
    try {
      const raw = fs.readFileSync("last_frozen_quotes.json", "utf8");
      return res.json(JSON.parse(raw));
    } catch {
      // Sin archivo todavía (primer arranque, o un sync que se comió la guillotina de 5 minutos).
      // No es un error: es "no hay informe", y hay que poder distinguirlo de "no hay congeladas".
      return res.json({ generatedAt: null, windowDays: 0, checked: 0, quotes: [], available: false });
    }
  });

  // La imagen de cada post de LinkedIn y X (classes/socialcards/). No va en la documentación de la
  // API: la URL la arma y la firma el feed del app, y sin firma válida contesta 404.
  server.get("social-card/:file", socialCardHandler);

  /**
   * @openapi
   * /health:
   *   get:
   *     tags:
   *       - Health
   *     summary: Verificar estado del servicio
   *     description: |
   *       Endpoint de health check que verifica el estado del servicio
   *       basándose en la última sincronización de datos y la conectividad
   *       con la base de datos.
   *       
   *       Estados posibles:
   *       - **ok**: Sincronización reciente (≤15 minutos) y DB conectada
   *       - **degraded**: Sincronización ligeramente retrasada (15-30 min), DB desconectada, o datos de sync inválidos
   *       - **error**: Sincronización muy antigua (>30 minutos)
   *       
   *       Este endpoint solo retorna 500 cuando la sincronización tiene más de 30 minutos de antigüedad.
   *       Los estados "degraded" retornan 200 para evitar falsos positivos en health checks.
   *     responses:
   *       200:
   *         description: Servicio saludable o degradado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/HealthResponse'
   *             examples:
   *               healthy:
   *                 summary: Servicio funcionando correctamente
   *                 value:
   *                   status: "ok"
   *                   message: "Sync is recent"
   *                   timestamp: "2024-08-09T12:00:00.000Z"
   *                   uptime: 3600
   *                   database:
   *                     connected: true
   *                     readyState: 1
   *                     readyStateText: "connected"
   *                   sync:
   *                     available: true
   *                     lastSync: "2024-08-09T12:00:00.000Z"
   *                     minutesAgo: 5
   *               degraded:
   *                 summary: Servicio con degradación
   *                 value:
   *                   status: "degraded"
   *                   message: "Database is not connected"
   *                   timestamp: "2024-08-09T12:00:00.000Z"
   *               no_sync_file:
   *                 summary: Sin archivo de sincronización
   *                 value:
   *                   status: "ok"
   *                   message: "No sync file found - assuming healthy"
   *       500:
   *         description: Servicio con problemas graves (sync > 30 min)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/HealthResponse'
   *             examples:
   *               unhealthy:
   *                 summary: Sincronización muy antigua
   *                 value:
   *                   status: "error"
   *                   message: "Sync is too old"
   *                   sync:
   *                     available: true
   *                     lastSync: "2024-08-09T10:00:00.000Z"
   *                     minutesAgo: 120
   */
  server.get("health", async (req: Request, res: Response): Promise<any> => {
    try {
      const syncFilePath = "last_sync.txt";
      const dbState = MongooseServer.getConnectionState();

      // Build health response
      const healthResponse: any = {
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        database: dbState,
        cache: await redisCache.getHealthStatus(),
      };

      // Check database connectivity first
      if (!dbState.connected) {
        healthResponse.status = "degraded";
        healthResponse.message = "Database is not connected";
        return res.status(200).json(healthResponse);
      }

      // Check sync file
      if (!fs.existsSync(syncFilePath)) {
        healthResponse.message = "No sync file found - assuming healthy";
        healthResponse.sync = { available: false };
        return res.status(200).json(healthResponse);
      }

      const syncData = fs.readFileSync(syncFilePath, "utf8").trim();
      if (!syncData) {
        healthResponse.message = "Sync file is empty - assuming healthy";
        healthResponse.sync = { available: false };
        return res.status(200).json(healthResponse);
      }

      // Parse the last sync time with validation
      const lastSyncTime = new Date(syncData);
      if (isNaN(lastSyncTime.getTime())) {
        healthResponse.status = "degraded";
        healthResponse.message = "Sync file contains invalid date";
        healthResponse.sync = { available: false, rawValue: syncData };
        return res.status(200).json(healthResponse);
      }

      const now = new Date();
      const diffMinutes = (now.getTime() - lastSyncTime.getTime()) / (1000 * 60);

      healthResponse.sync = {
        available: true,
        lastSync: lastSyncTime.toISOString(),
        minutesAgo: Math.round(diffMinutes),
      };

      // Read per-origin sync results if available
      const syncResultsPath = "last_sync_results.json";
      if (fs.existsSync(syncResultsPath)) {
        try {
          const syncResults = JSON.parse(fs.readFileSync(syncResultsPath, "utf8"));
          healthResponse.sync.originResults = syncResults;
        } catch (_e) {
          // Ignore parse errors
        }
      }

      if (diffMinutes <= 15) {
        // sync_cambio.ts writes the timestamp even when it ran out of budget and
        // skipped origins, so freshness alone no longer proves the run covered
        // the board. Don't let a half-dead sync report as ok.
        const summary = healthResponse.sync.originResults?.summary;
        if (isPartialSyncRun(summary)) {
          healthResponse.status = "degraded";
          healthResponse.message = `Sync is recent but only ${summary.success}/${summary.total} origins succeeded`;
        } else {
          healthResponse.message = "Sync is recent";
        }
        return res.status(200).json(healthResponse);
      } else if (diffMinutes <= 30) {
        healthResponse.status = "degraded";
        healthResponse.message = "Sync is slightly delayed";
        return res.status(200).json(healthResponse);
      } else {
        healthResponse.status = "error";
        healthResponse.message = "Sync is too old";
        return res.status(500).json(healthResponse);
      }
    } catch (error: any) {
      return res.status(500).json({
        status: "error",
        message: "Error checking sync status",
        error: error?.message || "Unknown error",
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * @openapi
   * /debug/sync:
   *   get:
   *     tags:
   *       - Debug
   *     summary: Estado detallado de la última sincronización
   *     description: |
   *       Retorna información detallada sobre la última sincronización,
   *       incluyendo resultados por cada origen (casa de cambio),
   *       tiempos de ejecución y errores individuales.
   *       Requiere el encabezado `X-Admin-Token`.
   *     responses:
   *       200:
   *         description: Información de sincronización
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 lastSync:
   *                   type: string
   *                   format: date-time
   *                 minutesAgo:
   *                   type: number
   *                 syncResults:
   *                   type: object
   *                 syncFileExists:
   *                   type: boolean
   */
  server.get("debug/sync", adminAuth(), async (req: Request, res: Response): Promise<any> => {
    try {
      const syncFilePath = "last_sync.txt";
      const syncResultsPath = "last_sync_results.json";
      const response: any = {
        timestamp: new Date().toISOString(),
        syncFile: {
          path: path.resolve(syncFilePath),
          exists: fs.existsSync(syncFilePath),
        },
        syncResultsFile: {
          path: path.resolve(syncResultsPath),
          exists: fs.existsSync(syncResultsPath),
        },
      };

      if (response.syncFile.exists) {
        const syncData = fs.readFileSync(syncFilePath, "utf8").trim();
        response.syncFile.content = syncData;
        const lastSyncTime = new Date(syncData);
        if (!isNaN(lastSyncTime.getTime())) {
          const now = new Date();
          response.syncFile.lastSync = lastSyncTime.toISOString();
          response.syncFile.minutesAgo = Math.round((now.getTime() - lastSyncTime.getTime()) / (1000 * 60));
        } else {
          response.syncFile.error = "Invalid date in sync file";
        }
      }

      if (response.syncResultsFile.exists) {
        try {
          response.syncResults = JSON.parse(fs.readFileSync(syncResultsPath, "utf8"));
        } catch (e: any) {
          response.syncResultsFile.error = "Failed to parse sync results: " + (e?.message || "Unknown error");
        }
      }

      return res.status(200).json(response);
    } catch (error: any) {
      return res.status(500).json({
        error: "Failed to retrieve sync debug info",
        message: error?.message || "Unknown error",
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * @openapi
   * /debug/db:
   *   get:
   *     tags:
   *       - Debug
   *     summary: Estado de la conexión a la base de datos
   *     description: |
   *       Retorna información sobre la conexión a MongoDB,
   *       incluyendo estado de la conexión, nombre de la base de datos,
   *       y conteo de documentos en las colecciones principales.
   *       Requiere el encabezado `X-Admin-Token`.
   *     responses:
   *       200:
   *         description: Estado de la base de datos
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 connection:
   *                   type: object
   *                 collections:
   *                   type: object
   */
  server.get("debug/db", adminAuth(), async (req: Request, res: Response): Promise<any> => {
    try {
      const dbState = MongooseServer.getConnectionState();
      const response: any = {
        timestamp: new Date().toISOString(),
        connection: dbState,
        database: mongoose.connection.name || "unknown",
        host: mongoose.connection.host || "unknown",
        port: mongoose.connection.port || "unknown",
      };

      // Try to get collection stats if connected
      if (dbState.connected) {
        try {
          const db = mongoose.connection.db;
          if (db) {
            const collections = await db.listCollections().toArray();
            response.collections = {};
            for (const col of collections) {
              try {
                const count = await db.collection(col.name).countDocuments();
                response.collections[col.name] = { count };
              } catch (_e) {
                response.collections[col.name] = { error: "Could not count documents" };
              }
            }
          }
        } catch (e: any) {
          response.collectionsError = e?.message || "Could not list collections";
        }

        // Try to get latest exchange data date
        try {
          const latestData = await cambio_info.get_data(undefined, {});
          response.latestData = {
            recordCount: latestData?.length || 0,
            sampleDate: latestData?.[0]?.date || null,
            originsInData: [...new Set(latestData?.map((d: any) => d.origin) || [])].length,
          };
        } catch (e: any) {
          response.latestDataError = e?.message || "Could not fetch latest data";
        }
      }

      return res.status(200).json(response);
    } catch (error: any) {
      return res.status(500).json({
        error: "Failed to retrieve database debug info",
        message: error?.message || "Unknown error",
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * @openapi
   * /debug/origins:
   *   get:
   *     tags:
   *       - Debug
   *     summary: Estado de los orígenes (casas de cambio)
   *     description: |
   *       Retorna la lista de todos los orígenes configurados con
   *       información detallada de cada uno, incluyendo si tienen
   *       datos actualizados para hoy.
   *     responses:
   *       200:
   *         description: Estado de los orígenes
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 total:
   *                   type: integer
   *                 origins:
   *                   type: array
   *                   items:
   *                     type: object
   */
  server.get("debug/origins", async (req: Request, res: Response): Promise<any> => {
    try {
      const originsList = Object.keys(origins);
      const originDetails: any[] = [];

      // Get today's data to check which origins have current data
      let todayData: any[] = [];
      try {
        todayData = await cambio_info.get_data(undefined, {});
      } catch (_e) {
        // Ignore if we can't get data
      }

      const originsWithData = new Set(todayData.map((d: any) => d.origin));

      for (const originKey of originsList) {
        try {
          const cambio = new (origins as any)[originKey](originKey);
          const originInfo: any = {
            key: originKey,
            name: cambio.name || originKey,
            website: cambio.website || null,
            hasDataToday: originsWithData.has(originKey),
          };

          // Count records for this origin today
          const originRecords = todayData.filter((d: any) => d.origin === originKey);
          originInfo.recordCount = originRecords.length;

          if (originRecords.length > 0) {
            originInfo.currencies = originRecords.map((d: any) => d.code);
          }

          originDetails.push(originInfo);
        } catch (e: any) {
          originDetails.push({
            key: originKey,
            error: e?.message || "Could not instantiate origin",
          });
        }
      }

      // Read last sync results for per-origin error info
      let lastSyncErrors: any = {};
      try {
        const syncResultsPath = "last_sync_results.json";
        if (fs.existsSync(syncResultsPath)) {
          const syncResults = JSON.parse(fs.readFileSync(syncResultsPath, "utf8"));
          if (syncResults?.origins) {
            for (const result of syncResults.origins) {
              if (result.status === "error") {
                lastSyncErrors[result.origin] = result.error;
              }
            }
          }
        }
      } catch (_e) {
        // Ignore
      }

      // Attach sync errors to origin details
      for (const detail of originDetails) {
        if (lastSyncErrors[detail.key]) {
          detail.lastSyncError = lastSyncErrors[detail.key];
        }
      }

      const withData = originDetails.filter((o) => o.hasDataToday).length;
      const withErrors = originDetails.filter((o) => o.lastSyncError).length;

      return res.status(200).json({
        timestamp: new Date().toISOString(),
        total: originsList.length,
        withDataToday: withData,
        withoutDataToday: originsList.length - withData,
        withSyncErrors: withErrors,
        origins: originDetails,
      });
    } catch (error: any) {
      return res.status(500).json({
        error: "Failed to retrieve origins debug info",
        message: error?.message || "Unknown error",
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * @openapi
   * /debug/config:
   *   get:
   *     tags:
   *       - Debug
   *     summary: Configuración del servidor (sin datos sensibles)
   *     description: |
   *       Retorna información sobre la configuración del servidor,
   *       incluyendo versión de Node.js, tiempo de actividad,
   *       uso de memoria y zona horaria configurada.
   *       Requiere el encabezado `X-Admin-Token`.
   *     responses:
   *       200:
   *         description: Configuración del servidor
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 nodeVersion:
   *                   type: string
   *                 uptime:
   *                   type: number
   *                 memory:
   *                   type: object
   *                 timezone:
   *                   type: string
   */
  server.get("debug/config", adminAuth(), async (req: Request, res: Response): Promise<any> => {
    try {
      const memUsage = process.memoryUsage();
      return res.status(200).json({
        timestamp: new Date().toISOString(),
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        uptime: {
          seconds: Math.round(process.uptime()),
          formatted: formatUptime(process.uptime()),
        },
        memory: {
          rss: formatBytes(memUsage.rss),
          heapTotal: formatBytes(memUsage.heapTotal),
          heapUsed: formatBytes(memUsage.heapUsed),
          external: formatBytes(memUsage.external),
        },
        timezone: moment.tz.guess() || "America/Montevideo",
        currentTime: moment.tz("America/Montevideo").format("YYYY-MM-DD HH:mm:ss Z"),
        pid: process.pid,
        cwd: process.cwd(),
        originsCount: Object.keys(origins).length,
      });
    } catch (error: any) {
      return res.status(500).json({
        error: "Failed to retrieve config debug info",
        message: error?.message || "Unknown error",
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * @openapi
   * /ai/insights:
   *   post:
   *     tags:
   *       - AI Insights
   *     summary: Obtener análisis de mercado con IA
   *     description: |
   *       Genera análisis e insights del mercado de cambios uruguayo usando inteligencia artificial.
   *       
   *       Tipos de análisis disponibles:
   *       - **market_summary**: Resumen general del estado del mercado
   *       - **currency_analysis**: Análisis detallado de una moneda específica
   *       - **best_rates**: Mejores oportunidades de compra/venta
   *       - **trend_analysis**: Análisis de tendencias históricas
   *       - **custom**: Pregunta personalizada sobre el mercado
   *       
   *       Las respuestas se generan en el idioma solicitado (es, en, pt) y se cachean por 10 minutos.
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - type
   *             properties:
   *               type:
   *                 type: string
   *                 enum: [market_summary, currency_analysis, best_rates, trend_analysis, custom]
   *                 description: Tipo de análisis a generar
   *               language:
   *                 type: string
   *                 enum: [es, en, pt]
   *                 default: es
   *                 description: Idioma de la respuesta
   *               currency:
   *                 type: string
   *                 description: Código de moneda para análisis específico (ej. USD, EUR)
   *               origin:
   *                 type: string
   *                 description: Casa de cambio para análisis específico
   *               customPrompt:
   *                 type: string
   *                 description: Pregunta personalizada (solo para type=custom). Hasta 500 caracteres sin clave de API.
   *           examples:
   *             market_summary:
   *               summary: Resumen del mercado
   *               value:
   *                 type: market_summary
   *                 language: es
   *             currency_analysis:
   *               summary: Análisis de USD
   *               value:
   *                 type: currency_analysis
   *                 language: es
   *                 currency: USD
   *             custom:
   *               summary: Pregunta personalizada
   *               value:
   *                 type: custom
   *                 language: es
   *                 customPrompt: "¿Cuál es la mejor casa de cambio para comprar dólares hoy?"
   *     responses:
   *       200:
   *         description: Análisis generado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/AIInsightResponse'
   *       400:
   *         description: Parámetros inválidos
   *       503:
   *         description: Servicio de IA no configurado
   */
  server.postJson("ai/insights", async (req: Request): Promise<any> => {
    if (!aiService.isConfigured()) {
      throw new ValidationError("AI service is not configured", {
        error: "AI service unavailable",
        message: "The AI insights feature is not configured on this server. Set AI_BASE_URL and AI_API_KEY environment variables.",
      }, 503);
    }

    const { type, language, currency, origin, customPrompt, model } = req.body ?? {};

    // Validate type
    const validTypes = ["market_summary", "currency_analysis", "best_rates", "trend_analysis", "custom"];
    if (!type || !validTypes.includes(type)) {
      throw new ValidationError("Invalid type parameter", createValidationError("type", type || "", validTypes));
    }

    // Free text goes to the paid AI provider as is. The site's SSR (internal IP) and API-key
    // clients get a roomy cap; anyone else — the home page's question box included — a short
    // question. Other types never forward it. See classes/ai_custom_prompt.ts.
    let promptText: string | undefined;
    if (type === "custom") {
      const clientKind = (req.res?.locals?.apiClient as ApiClientInfo | undefined)?.kind;
      const check = checkCustomPrompt(customPrompt, clientKind);
      if (check.error) {
        throw new ValidationError("Invalid customPrompt", {
          error: "invalid_custom_prompt",
          message:
            check.error === "type"
              ? "customPrompt must be a string."
              : `customPrompt is too long (max ${check.max} characters).`,
          maxLength: check.max,
        }, 400);
      }
      promptText = check.prompt;
      if (promptText && clientKind !== "internal" && clientKind !== "key") {
        const budget = await takeCustomBudget(
          redisCache.getClient() as any,
          clientIp(req.headers, req.ip)
        );
        if (!budget.allowed) {
          req.res?.setHeader("Retry-After", String(budget.retryAfter));
          throw new ValidationError("Too many questions", {
            error: "too_many_questions",
            message: `Hiciste ${PUBLIC_CUSTOM_PER_HOUR} preguntas en la última hora. Probá de nuevo en ${Math.ceil(budget.retryAfter / 60)} min.`,
            retryAfter: budget.retryAfter,
          }, 429);
        }
      }
    }

    // Validate language
    const validLanguages = ["es", "en", "pt"];
    const lang = validLanguages.includes(language) ? language : "es";

    // Optional model override (whitelisted to the supported wormgpt/OpenAI models).
    // Defaults to AI_MODEL when not provided or not allowed.
    const allowedModels = [
      "wormv-auto", "wormv5.1", "wormv5.0", "worm-coder", "wormv4.5", "wormv4.3", "wormv4.1", "wormv4.0",
    ];
    const modelOverride = typeof model === "string" && allowedModels.includes(model) ? model : undefined;

    // Get current exchange data and local data for context
    const [exchangeData, localData] = await Promise.all([
      cambio_info.get_data(),
      cambio_info.get_local_data(),
    ]);

    // Current date in Uruguay timezone
    const currentDate = moment.tz("America/Montevideo").format("YYYY-MM-DD");

    // Build the request
    const insightRequest: any = {
      type,
      language: lang,
      currency: currency?.toUpperCase(),
      origin: origin?.toLowerCase(),
      customPrompt: promptText,
      exchangeData,
      localData,
      date: currentDate,
      model: modelOverride,
    };

    // Fetch evolution data for trend_analysis and currency_analysis
    if ((type === "trend_analysis" || type === "currency_analysis") && currency) {
      try {
        const originForEvolution = origin || "brou";
        const periodMonths = type === "trend_analysis" ? 3 : 1;
        const evolutionData = await cambio_info.get_currency_evolution(originForEvolution, currency, periodMonths);
        insightRequest.evolutionData = evolutionData;
      } catch (e: any) {
        // Evolution data is optional, continue without it
        console.warn("Could not fetch evolution data for AI insight:", e?.message || e);
      }
    }

    // Wrap with a top-level timeout to prevent indefinite hanging (65 seconds)
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("AI insight request timed out after 65 seconds")), 65000);
    });

    try {
      const result = await Promise.race([
        aiService.getInsight(insightRequest, exchangeData),
        timeoutPromise,
      ]);

      // Final response validation before sending to client
      if (!result || !result.insight || result.insight.trim().length === 0) {
        throw new Error("AI returned an empty response");
      }

      // Ensure truncated and finishReason are always present in the response
      // (guards against old cache entries or unexpected upstream changes)
      return {
        ...result,
        truncated: result.truncated ?? false,
        finishReason: result.finishReason ?? "unknown",
      };
    } catch (e: any) {
      const message = e?.message || "AI analysis failed";
      console.error("AI insight endpoint error:", message);
      throw new ValidationError("AI analysis failed", {
        error: "AI analysis failed",
        message,
        timestamp: new Date().toISOString(),
      }, 502);
    }
  });

  /**
   * @openapi
   * /ai/status:
   *   get:
   *     tags:
   *       - AI Insights
   *     summary: Estado del servicio de IA
   *     description: Verifica si el servicio de inteligencia artificial está configurado y disponible.
   *     responses:
   *       200:
   *         description: Estado del servicio de IA
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 configured:
   *                   type: boolean
   *                 model:
   *                   type: string
   *                 availableTypes:
   *                   type: array
   *                   items:
   *                     type: string
   *                 supportedLanguages:
   *                   type: array
   *                   items:
   *                     type: string
   */
  server.getJson("ai/status", async (req: Request): Promise<any> => {
    return {
      configured: aiService.isConfigured(),
      model: process.env.AI_MODEL || "gpt-4o-mini",
      availableTypes: ["market_summary", "currency_analysis", "best_rates", "trend_analysis", "custom"],
      supportedLanguages: ["es", "en", "pt"],
      cacheEnabled: redisCache.isConnected(),
      cacheTTL: "10 minutes",
    };
  });

  /**
   * @openapi
   * /cache/status:
   *   get:
   *     tags:
   *       - Health
   *     summary: Estado del cache Redis
   *     description: Retorna información sobre el estado de la conexión Redis y estadísticas.
   *     responses:
   *       200:
   *         description: Estado del cache
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 enabled:
   *                   type: boolean
   *                 connected:
   *                   type: boolean
   *                 latencyMs:
   *                   type: number
   */
  server.getJson("cache/status", async (req: Request): Promise<any> => {
    return redisCache.getHealthStatus();
  });

  /**
   * @openapi
   * /cache/flush:
   *   post:
   *     tags:
   *       - Health
   *     summary: Limpiar cache Redis
   *     description: Limpia todas las entradas del cache Redis. Requiere la cabecera X-Admin-Token.
   *     responses:
   *       200:
   *         description: Cache limpiado exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 flushed:
   *                   type: boolean
   *                 keysDeleted:
   *                   type: number
   */
  server.getApp().post("/cache/flush", adminAuth(), async (_req: Request, res: Response) => {
    const deleted = await redisCache.flushAll();
    res.json({ flushed: true, keysDeleted: deleted });
  });

  /**
   * @openapi
   * /rates/prex:
   *   post:
   *     tags:
   *       - Exchange Data
   *     summary: Empujar las cotizaciones de Prex desde el minipc
   *     description: |
   *       Prex bloquea los países desde donde sale el VPS, así que la sesión
   *       móvil vive en el minipc de la casa y empuja acá su USD, ARS y BRL.
   *       Pasa por las mismas guardas que un scrape (buy < sell, bandas).
   *       Requiere la cabecera X-Admin-Token.
   *     responses:
   *       200:
   *         description: Filas guardadas
   *       400:
   *         description: Sin ninguna cotización válida
   */
  server.getApp().post("/rates/prex", adminAuth(), async (req: Request, res: Response) => {
    const rows: { code: string; buy: number; sell: number }[] = [];
    for (const code of ["USD", "ARS", "BRL"] as const) {
      const pair = req.body?.[code.toLowerCase()];
      const buy = Number(pair?.buy);
      const sell = Number(pair?.sell);
      if (Number.isFinite(buy) && Number.isFinite(sell) && buy > 0 && sell > 0) {
        rows.push({ code, buy, sell });
      }
    }
    if (rows.length === 0) return res.status(400).json({ saved: 0 });

    // El ARS se publica sin compra en la web; acá la compra móvil es válida.
    const cambio = new CambioPrex("prex");
    cambio.set_pushed_rows(rows.map((r) => ({ code: r.code, type: "", name: "", buy: r.buy, sell: r.sell })));
    try {
      await cambio.sync_data();
    } catch (error) {
      return res.status(500).json({ saved: 0, error: (error as Error).message });
    }
    res.json({ saved: rows.length });
  });

  // Casas que Cloudflare le niega al VPS: el minipc de la casa baja la página y la empuja acá.
  registerPushedPageRoute(server.getApp(), {
    parsers: {
      cambio_pando: (html) => new CambioPando("cambio_pando").parse_board(html),
      fortex: fortexRows,
    },
  });

  /**
   * @openapi
   * /exchange/{origin}:
   *   get:
   *     tags:
   *       - Exchange Data
   *     summary: Obtener tipo de cambio específico por casa de cambio
   *     description: |
   *       Retorna los tipos de cambio de una casa de cambio específica.
   *       Opcionalmente se puede filtrar por código de moneda.
   *       
   *       Para obtener la lista de casas de cambio válidas, use `/parameters/origins`.
   *     parameters:
   *       - $ref: '#/components/parameters/OriginParam'
   *       - $ref: '#/components/parameters/DateParam'
   *     responses:
   *       200:
   *         description: Tipos de cambio de la casa especificada
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/ExchangeData'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       404:
   *         $ref: '#/components/responses/NotFound'
   * 
   * /exchange/{origin}/{code}:
   *   get:
   *     tags:
   *       - Exchange Data
   *     summary: Obtener tipo de cambio específico por casa y moneda
   *     description: |
   *       Retorna el tipo de cambio de una moneda específica en una casa de cambio.
   *       
   *       Para obtener la lista de casas de cambio válidas, use `/parameters/origins`.
   *       Para obtener la lista de monedas válidas, use `/parameters/currencies`.
   *     parameters:
   *       - $ref: '#/components/parameters/OriginParam'
   *       - $ref: '#/components/parameters/CurrencyCodeParam'
   *       - $ref: '#/components/parameters/DateParam'
   *     responses:
   *       200:
   *         description: Tipo de cambio específico encontrado
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ExchangeData'
   *             examples:
   *               found:
   *                 summary: Tipo de cambio encontrado
   *                 value:
   *                   origin: "la_favorita"
   *                   code: "USD"
   *                   type: ""
   *                   buy: 38.75
   *                   sell: 41.15
   *                   date: "2025-08-09T03:00:00.000Z"
   *                   name: "Dólar Estadounidense"
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   *       404:
   *         description: Tipo de cambio no encontrado
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 origin:
   *                   type: string
   *                 code:
   *                   type: string
   *                 error:
   *                   type: string
   *             example:
   *               origin: "la_favorita"
   *               code: "USD"
   *               error: "not found"
   */
  server.getJson("exchange/:origin{/:code}", async (req: Request<{ origin: string; code?: string }>): Promise<any> => {
    const { day: date, start: dateM } = dateQueryParam(req.query.date);
    const origin = req.params.origin.toLowerCase();
    
    // Validate origin parameter
    const originValidation = validateOrigin(origin);
    if (!originValidation.isValid) {
      throw new ValidationError('Invalid origin parameter', originValidation.error);
    }
    
    console.log("Date", dateM);
    const res = await cambio_info.get_entry(dateM, origin, req.params.code).catch((e) => {
      console.error(e);
      return {
        origin,
        code: req.params.code,
        error: "not found",
      };
    });
    return res;
  });

  /**
   * @openapi
   * /distances:
   *   get:
   *     tags:
   *       - Locations
   *     summary: Calcular distancias a casas de cambio
   *     description: |
   *       Calcula las distancias desde una ubicación específica a todas las casas
   *       de cambio disponibles. Útil para encontrar las sucursales más cercanas.
   *     parameters:
   *       - $ref: '#/components/parameters/LatitudeParam'
   *       - $ref: '#/components/parameters/LongitudeParam'
   *     responses:
   *       200:
   *         description: Lista de casas de cambio con distancias calculadas
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 allOf:
   *                   - $ref: '#/components/schemas/Location'
   *                   - type: object
   *                     properties:
   *                       distance:
   *                         type: number
   *                         description: Distancia en metros
   *             examples:
   *               nearby_locations:
   *                 summary: Ubicaciones cercanas
   *                 value:
   *                   - name: "La Favorita Centro"
   *                     address: "Av. 18 de Julio 1234"
   *                     latitude: -34.9173
   *                     longitude: -56.1501
   *                     department: "Montevideo"
   *                     distance: 1250.5
   *                   - name: "Banco República Centro"
   *                     address: "18 de Julio 1567"
   *                     latitude: -34.9058
   *                     longitude: -56.1909
   *                     department: "Montevideo"
   *                     distance: 2100.8
   *       400:
   *         description: Parámetros de ubicación faltantes o inválidos
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   */
  server.getJson("distances", async (req: Request): Promise<any> => {
    // `parseFloat` lets "abc" through as NaN and "12abc" as 12; both used to answer 200 with an
    // empty `distanceData`, which reads as "no branch is near you" instead of "you sent no position".
    const latitude = Number(req.query.latitude);
    const longitude = Number(req.query.longitude);
    if (
      String(req.query.latitude ?? "").trim() === "" ||
      String(req.query.longitude ?? "").trim() === "" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      throw new ValidationError(
        "Invalid latitude/longitude parameter",
        createValidationError(
          "latitude/longitude",
          `${req.query.latitude ?? ""},${req.query.longitude ?? ""}`,
          [],
          "Send latitude and longitude as decimal degrees, e.g. latitude=-34.9067&longitude=-56.1990"
        )
      );
    }
    const res = await cambio_info.get_distances(latitude, longitude);
    return res;
  });

  /**
   * @openapi
   * /geocoding:
   *   post:
   *     tags:
   *       - Geocoding
   *     summary: Geocodificar una dirección
   *     description: |
   *       Convierte una dirección de texto en coordenadas geográficas.
   *       Utiliza el servicio OpenStreetMap Nominatim para la geocodificación.
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               address:
   *                 type: string
   *                 description: Dirección a geocodificar
   *                 example: "18 de Julio 1234, Montevideo, Uruguay"
   *             required:
   *               - address
   *     responses:
   *       200:
   *         description: Resultados de geocodificación
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/GeocodeResponse'
   *             examples:
   *               found:
   *                 summary: Dirección encontrada
   *                 value:
   *                   - display_name: "18 de Julio 1234, Montevideo, Uruguay"
   *                     lat: "-34.9058"
   *                     lon: "-56.1909"
   *                     boundingbox: ["-34.9158", "-34.8958", "-56.2009", "-56.1809"]
   *       400:
   *         $ref: '#/components/responses/BadRequest'
   */
  server.postJson("geocoding", async (req: Request): Promise<any> => {
    const address = req.body?.address as string;
    const url = `https://nominatim.openstreetmap.org/search.php?q=${encodeURIComponent(address)}&polygon_geojson=1&format=jsonv2`;
    return axios
      .get(url)
      .then((res) => res.data.filter((el: any) => el.display_name.includes("Uruguay")))
      .catch((e) => {
        console.log(e);
        return [];
      });
  });

  /**
   * @openapi
   * /bcu:
   *   get:
   *     tags:
   *       - BCU
   *     summary: Obtener datos del Banco Central del Uruguay
   *     description: |
   *       Retorna los tipos de cambio oficiales del Banco Central del Uruguay (BCU).
   *       Incluye cotizaciones oficiales para diferentes monedas.
   *     responses:
   *       200:
   *         description: Datos del BCU obtenidos exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/ExchangeData'
   *             examples:
   *               bcu_data:
   *                 summary: Datos oficiales del BCU
   *                 value:
   *                   - origin: "bcu"
   *                     code: "USD"
   *                     type: "INTERBANCARIO"
   *                     buy: 40.25
   *                     sell: 40.75
   *                     date: "2024-08-09T12:00:00.000Z"
   *                     isInterBank: true
   */
  server.getJson("bcu", async (req: Request): Promise<any> => {
    const res = await redisCache.getOrSet("bcu:all", async () => cambio_info.get_bcu(), 300);
    return res;
  });

  /**
   * @openapi
   * /official-rates:
   *   get:
   *     tags:
   *       - Exchange Rates
   *     summary: Última cotización oficial del BCU por moneda
   *     description: |
   *       La última cotización publicada por el Banco Central del Uruguay para cada moneda
   *       (dólar billete, cable y promedio fondo, euro, real, peso argentino, libra, franco suizo,
   *       guaraní, UI, UP y UR), con el día al que corresponde. A diferencia de `GET /`, que sólo
   *       trae lo fechado hoy, responde también los fines de semana y feriados con la última
   *       vigente. `primary` marca la fila a usar por moneda (el billete cuando existe). Valores
   *       en pesos uruguayos por unidad.
   *     responses:
   *       200:
   *         description: Una fila por moneda y tipo
   *         content:
   *           application/json:
   *             example:
   *               - code: "USD"
   *                 type: "BILLETE"
   *                 name: "DLS. USA BILLETE"
   *                 day: "2026-11-27"
   *                 buy: 40.613
   *                 sell: 40.613
   *                 primary: true
   *               - code: "EUR"
   *                 type: ""
   *                 name: "EURO"
   *                 day: "2026-11-27"
   *                 buy: 44.398132
   *                 sell: 44.398132
   *                 primary: true
   */
  server.getJson("official-rates", async (): Promise<any> => {
    return await redisCache.getOrSet("official-rates", async () => cambio_info.get_official_rates(), 300);
  });

  /**
   * @openapi
   * /localData:
   *   get:
   *     tags:
   *       - Locations
   *     summary: Obtener datos locales de casas de cambio
   *     description: |
   *       Retorna información detallada sobre las casas de cambio,
   *       incluyendo ubicaciones, departamentos y datos de contacto.
   *     responses:
   *       200:
   *         description: Datos locales obtenidos exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               additionalProperties:
   *                 type: object
   *                 properties:
   *                   name:
   *                     type: string
   *                     description: Nombre de la casa de cambio
   *                   website:
   *                     type: string
   *                     description: Sitio web oficial
   *                   departments:
   *                     type: array
   *                     items:
   *                       type: string
   *                     description: Departamentos donde opera
   *             examples:
   *               local_data:
   *                 summary: Información de casas de cambio
   *                 value:
   *                   la_favorita:
   *                     name: "La Favorita"
   *                     website: "https://www.lafavorita.com.uy"
   *                     departments: ["Montevideo", "Canelones", "Maldonado"]
   *                   brou:
   *                     name: "Banco República"
   *                     website: "https://www.brou.com.uy"
   *                     departments: ["Montevideo", "Canelones", "San José"]
   */
  server.getJson("localData", async (req: Request): Promise<any> => {
    const res = await redisCache.getOrSet("localData", () => cambio_info.get_local_data(), 600);
    return res;
  });
  server.getJson("locations", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet("locations", () => cambio_info.getMapLocations(), 600);
  });

  /**
   * @openapi
   * /aduana:
   *   get:
   *     tags:
   *       - Aduana
   *     summary: Guía de problemas con la aduana uruguaya (normas, procedimientos y testimonios citados)
   *     description: |
   *       Datos que alimentan /problemas-con-la-aduana-uruguay: doce problemas típicos de compras
   *       importadas y encomiendas (paquete retenido, factura exigida, franquicia agotada, etc.),
   *       cada uno con la norma aplicable, los pasos a seguir y testimonios reales citados de
   *       r/uruguay. Se sincroniza una vez por semana (pm2 `currency-aduana`, lunes 09:30 UTC):
   *       se cosechan hilos nuevos de Reddit, se etiquetan con IA y se re-chequean los hechos
   *       legales contra la norma oficial (impo.com.uy / gub.uy) con un modelo con acceso a
   *       búsqueda — la IA solo puede señalar un cambio de ley para revisión humana, nunca
   *       publicarlo directamente.
   *
   *       Cada hecho (`facts[]`) trae su fuente (`sourceId`, resoluble en `sources[]`) y dos
   *       fechas que NO son intercambiables: `verifiedAt` es exclusivamente humana — significa que
   *       una persona abrió el decreto y leyó el número — mientras que `aiCheckedAt` es lo que
   *       escribe el re-chequeo semanal cuando un modelo con acceso a búsqueda confirmó el mismo
   *       valor leyendo la norma; es una señal de frescura, no de verificación humana. La página
   *       debe mostrarlas por separado ("verificado contra la norma" vs. "último control
   *       automático"), nunca fusionadas.
   *
   *       `stale` es `true` cuando el job semanal no corrió en más de dos semanas (o nunca corrió).
   *       Un problema sin testimonios de Reddit igual se publica: la norma y el procedimiento son
   *       el contenido, los testimonios son corroboración.
   *     responses:
   *       200:
   *         description: Hechos legales, problemas con procedimiento y testimonios citados
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 facts:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       id: { type: string, example: "franquicia.tope_anual_usd" }
   *                       label: { type: string }
   *                       value: { oneOf: [{ type: number }, { type: string }] }
   *                       unit: { type: string, nullable: true, example: "USD" }
   *                       sourceId: { type: string }
   *                       article: { type: string, nullable: true }
   *                       verifiedAt:
   *                         type: string
   *                         description: Fecha ISO — escrita SOLO por un humano que leyó la norma.
   *                       aiCheckedAt:
   *                         type: string
   *                         nullable: true
   *                         description: Fecha ISO — escrita SOLO por el re-chequeo semanal de la IA.
   *                       origin: { type: string, enum: [baseline, ai] }
   *                 problems:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       id: { type: string, example: "retenido" }
   *                       title: { type: string }
   *                       symptom: { type: string }
   *                       norm: { type: string }
   *                       sourceIds: { type: array, items: { type: string } }
   *                       steps: { type: array, items: { type: string } }
   *                       deadline: { type: string, nullable: true }
   *                       claimTemplate: { type: string, nullable: true }
   *                       verified: { type: boolean }
   *                       quotes:
   *                         type: array
   *                         items:
   *                           type: object
   *                           properties:
   *                             text: { type: string }
   *                             author: { type: string }
   *                             date: { type: string }
   *                             score: { type: number }
   *                             permalink: { type: string }
   *                       reports: { type: number, example: 12 }
   *                 sources:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       id: { type: string }
   *                       title: { type: string }
   *                       norm: { type: string }
   *                       url: { type: string }
   *                       checkedAt: { type: string }
   *                 updatedAt: { type: string, nullable: true }
   *                 stale:
   *                   type: boolean
   *                   description: true cuando el job semanal no corrió en más de dos semanas
   */
  server.getJson("aduana", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet("aduana", async () => buildAduanaPayload(await loadAduanaDoc()), 1800);
  });

  /**
   * @openapi
   * /banks-news:
   *   get:
   *     tags:
   *       - Banks
   *     summary: Novedades y análisis del sector bancario uruguayo (búsqueda con grounding, citada)
   *     description: |
   *       Datos que alimentan la sección de novedades de /mejores-bancos-uruguay: una búsqueda con
   *       grounding (Gemini + Google Search) por banco/fintech uruguayo, más un análisis de sector
   *       sintetizado SOLO a partir de lo que esa búsqueda encontró. Se sincroniza una vez por día
   *       (pm2 `currency-banks-news`).
   *
   *       `lang` acepta `es` (default), `en` o `pt`; cualquier otro valor cae a `es`.
   *
   *       `unavailable: true` significa que el briefing para ese idioma todavía no se generó nunca
   *       (por ejemplo, si el job nunca corrió con GEMINI_API_KEY configurada) — no que la búsqueda
   *       haya fallado esta vez, en cuyo caso se sigue sirviendo el último briefing bueno guardado.
   *
   *       `headlines[].link` es la URL REAL de la fuente (resuelta a partir del redirect de Google),
   *       nunca el wrapper `vertexaisearch.cloud.google.com/grounding-api-redirect/...`.
   *     parameters:
   *       - in: query
   *         name: lang
   *         schema: { type: string, enum: [es, en, pt], default: es }
   *         description: Idioma del análisis y los resúmenes. Cualquier otro valor cae a "es".
   *     responses:
   *       200:
   *         description: Novedades por entidad + análisis de sector
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 items:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       id: { type: string, example: "itau" }
   *                       name: { type: string, example: "Itaú" }
   *                       insight: { type: string, nullable: true }
   *                       headlines:
   *                         type: array
   *                         items:
   *                           type: object
   *                           properties:
   *                             title: { type: string }
   *                             source: { type: string, example: "elpais.com.uy" }
   *                             link:
   *                               type: string
   *                               description: URL real de la fuente, nunca el redirect de Google.
   *                 analysis:
   *                   type: string
   *                   nullable: true
   *                   description: Análisis de sector en Markdown, sintetizado solo de los items.
   *                 asOf: { type: string }
   *                 unavailable:
   *                   type: boolean
   *                   description: true cuando este idioma todavía no tiene un briefing generado.
   */
  server.getJson("banks-news", async (req: Request): Promise<any> => {
    const raw = String(req.query.lang ?? "es").slice(0, 2);
    const lang = (["es", "en", "pt"].includes(raw) ? raw : "es") as Lang;
    return await redisCache.getOrSet(
      `banks-news:${lang}`,
      async () => {
        return (await loadBriefing(lang)) ?? { items: [], analysis: null, asOf: new Date().toISOString(), unavailable: true };
      },
      1800
    );
  });

  /**
   * @openapi
   * /uy-figures:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Indicadores clave de Uruguay (salario mínimo, BPC, boleto, inflación)
   *     description: |
   *       Datos que alimentan /salud-financiera, /indicadores y /herramientas/costo-de-vida:
   *       salario mínimo nacional, BPC, boleto común de Montevideo (STM) e inflación anual (IPC),
   *       vía una búsqueda con grounding (Gemini + Google Search). Se sincroniza una vez por día
   *       (pm2 `currency-figures`).
   *
   *       Cada valor debe caer dentro de una banda de plausibilidad para ser aceptado; un valor
   *       fuera de banda se descarta y se mantiene el último dato bueno (o el baseline verificado).
   *       `updated[]` lista qué campos vinieron de una búsqueda en vivo en este ciclo — todo lo
   *       demás es el baseline verificado. `asOf: null` significa que todavía no se generó ningún
   *       dato en vivo (nunca corrió el job con GEMINI_API_KEY configurada).
   *     responses:
   *       200:
   *         description: Indicadores clave de Uruguay
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 salarioMinimo: { type: number, description: "UYU/mes, nominal" }
   *                 bpc: { type: number, description: "Base de Prestaciones y Contribuciones, UYU" }
   *                 boletoStm: { type: number, description: "Boleto común de Montevideo con STM, UYU" }
   *                 inflacionAnual: { type: number, description: "Variación anual del IPC, %" }
   *                 asOf: { type: string, nullable: true }
   *                 updated:
   *                   type: array
   *                   items: { type: string }
   *                   description: Campos actualizados en vivo en este ciclo.
   *                 sources:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       label: { type: string }
   *                       url: { type: string }
   */
  server.getJson("uy-figures", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet("uy-figures", async () => (await loadFigures()) ?? BASELINE_FIGURES, 1800);
  });

  /**
   * @openapi
   * /bcu-registry:
   *   get:
   *     tags:
   *       - BCU
   *     summary: Agentes habilitados por el BCU para cambiar moneda (casas de cambio y empresas de servicios financieros)
   *     description: Registro público de la Superintendencia de Servicios Financieros leído a diario por el job `currency-bcu-registry`, con sus sucursales, si el sitio publica la cotización de cada uno y el historial de altas, bajas, aperturas, cierres y mudanzas desde la primera lectura. `updatedAt` es null antes de la primera corrida.
   *     responses:
   *       200:
   *         description: counts, institutions y events (los 300 más recientes)
   */
  server.getJson("bcu-registry", async (): Promise<any> => {
    return await redisCache.getOrSet(
      REGISTRY_CACHE_KEY,
      async () => {
        const [docs, events, meta] = await Promise.all([loadRegistryInstitutions(), loadRegistryEvents(300), loadRegistryMeta()]);
        return buildRegistryResponse(docs, events, meta, loadResearch(), new Set(Object.keys(origins)));
      },
      1800
    );
  });

  /**
   * @openapi
   * /combustibles:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Precios de combustibles de ANCAP (vigentes e histórico mensual desde 2021)
   *     description: Nafta Súper 95, Premium 97, Gasoil 50-S, Gasoil 10-S, queroseno (pesos por litro) y supergás (pesos por kg), una fila por vigencia, leídas de la tabla pública de ANCAP. `asOf` es null cuando se sirve el baseline horneado.
   *     responses:
   *       200:
   *         description: latest, previous y rows ascendentes
   */
  server.getJson("combustibles", async (): Promise<any> => {
    return await redisCache.getOrSet(
      "combustibles",
      async () => {
        const rows = await loadFuelRows();
        if (!rows.length) return buildFuelResponse([...BASELINE_FUEL_ROWS], null);
        return buildFuelResponse(rows, await loadFuelMeta());
      },
      1800
    );
  });

  /**
   * @openapi
   * /property-estimate/zones:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Zonas donde el estimador de precios de viviendas tiene avisos
   *     responses:
   *       200:
   *         description: generatedAt y zones (department, name, avisos de alquiler y de venta), o null
   */
  server.getJson("property-estimate/zones", async (): Promise<any> => await estimatorZones());

  /**
   * @openapi
   * /property-estimate:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Cuánto se pediría por una vivienda en Uruguay
   *     description: |
   *       Precio pedido estimado para alquilar todo el año, alquilar en temporada o vender, con los avisos
   *       parecidos de la zona. Son precios pedidos, no de cierre: no es una tasación. En alquiler dice además en
   *       cuántas semanas suelen salir los avisos parecidos, según lo que se pida.
   *     parameters:
   *       - { in: query, name: operation, required: true, schema: { type: string, enum: [rent, season, sale] } }
   *       - { in: query, name: department, required: true, schema: { type: string } }
   *       - { in: query, name: zone, required: true, schema: { type: string }, description: Un nombre de /property-estimate/zones }
   *       - { in: query, name: type, required: true, schema: { type: string, enum: [apartamento, casa] } }
   *       - { in: query, name: bedrooms, required: true, schema: { type: integer } }
   *       - { in: query, name: bathrooms, schema: { type: integer } }
   *       - { in: query, name: area, schema: { type: number }, description: Metros cuadrados }
   *       - { in: query, name: garage, schema: { type: string, enum: ["1"] } }
   *       - { in: query, name: furnished, schema: { type: string, enum: ["1"] } }
   *       - { in: query, name: new, schema: { type: string, enum: ["1"] }, description: A estrenar }
   *       - { in: query, name: asking, schema: { type: number }, description: Lo que se piensa pedir }
   *       - { in: query, name: currency, schema: { type: string, enum: [USD, UYU] } }
   *     responses:
   *       200:
   *         description: status (ok, too_few, unknown_zone), estimate o season; null si no hay datos al día
   *       400:
   *         description: Falta un dato o está mal escrito
   */
  server.getJson("property-estimate", async (req): Promise<any> => {
    const question = questionOf(req.query);
    if (!question) throw new ValidationError("Invalid property", { error: "Check operation, department, zone, type and bedrooms" });
    return await redisCache.getOrSet(`property-estimate:v2:${JSON.stringify(question).toLowerCase()}`, () => estimateProperty(question), 1800);
  });

  /**
   * @openapi
   * /salario-real:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Salario real de Uruguay (INE, base julio 2008 = 100)
   *     description: Índice de salario real general, privado y público, variación interanual, variación nominal e IPC oficial de los mismos doce meses, máximo histórico, promedio contra 2019, serie mensual desde 2015 y promedios anuales desde 2009. Leído de las planillas del INE por el job `currency-salario-real`. `null` si todavía no hay foto guardada.
   *     responses:
   *       200:
   *         description: La foto calculada o null
   */
  server.getJson("salario-real", async (): Promise<any> => {
    return await redisCache.getOrSet("salario-real:ipc-oficial", async () => {
      const snapshot = await loadSalarioReal();
      // No volver a servir la foto anterior, que mezclaba IMSN e ISR.
      return Number.isFinite(snapshot?.ipcYoy) ? snapshot : null;
    }, 1800);
  });

  /**
   * @openapi
   * /site-analytics-realtime:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Actividad en vivo del sitio (últimos 30 minutos, GA4 Realtime)
   *     description: |
   *       Lo único de /estadisticas-del-sitio que no puede salir de la foto diaria: cuánta gente hay
   *       ahora, cómo se movió minuto a minuto en la última media hora y qué páginas están abiertas.
   *       Fuente: Google Analytics 4 Realtime API.
   *
   *       Sólo agregados: un conteo, una forma por minuto y TÍTULOS de página (la API en tiempo real
   *       no expone rutas, así que ni siquiera existe la posibilidad de filtrar un query string).
   *       `activeUsers` son usuarios ÚNICOS de los últimos 30 minutos: no es la suma de `perMinute`,
   *       donde la misma persona aparece en cada minuto en que estuvo activa.
   *
   *       Cacheado 45 s en Redis (compartido por las dos instancias del cluster). Si el servidor no
   *       tiene GA4 configurado responde todo en cero — nunca un 500.
   *     responses:
   *       200:
   *         description: Actividad de los últimos 30 minutos
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 asOf: { type: string, format: date-time }
   *                 activeUsers: { type: number, description: "Usuarios únicos, últimos 30 min" }
   *                 activeUsersLast5: { type: number, description: "Pico por minuto en los últimos 5 min" }
   *                 perMinute:
   *                   type: array
   *                   description: 30 entradas, de la más vieja a la más nueva.
   *                   items:
   *                     type: object
   *                     properties:
   *                       minutesAgo: { type: number }
   *                       activeUsers: { type: number }
   *                 pages:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       title: { type: string }
   *                       activeUsers: { type: number }
   *                       views: { type: number }
   */
  server.getJson("site-analytics-realtime", async (): Promise<any> => {
    // No GA4 credentials on this box → an honest empty answer. The page hides the live panel on a
    // zero count rather than showing a broken card, and a 500 here would look like an outage.
    if (!ga4Configured()) return emptyRealtime();
    return await redisCache.getOrSet(
      "site-analytics-realtime",
      async () => {
        try {
          return await fetchRealtime();
        } catch (e: any) {
          console.error("[site-analytics] realtime failed:", e?.response?.data || e?.message || e);
          return emptyRealtime();
        }
      },
      45
    );
  });

  /**
   * @openapi
   * /cost-of-living:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Figuras en vivo para el costo de vida en Uruguay (salario, boleto, alquileres)
   *     description: |
   *       Datos que alimentan /herramientas/costo-de-vida: salario mínimo, boleto común de
   *       Montevideo (STM) y alquileres típicos (monoambiente, 1 y 2 dormitorios) vía una búsqueda
   *       con grounding (Gemini + Google Search). Se sincroniza una vez por día (pm2
   *       `currency-costs`).
   *
   *       Devuelve SOLO las cinco figuras validadas — la app aplica esos valores sobre su propio
   *       modelo de costos (COST_MODEL), que no vive acá para no duplicar esa tabla. Cada figura
   *       debe caer dentro de una banda de plausibilidad para ser aceptada; una fuera de banda
   *       simplemente no aparece en `figures` ni en `updated`. `asOf: null` significa que todavía
   *       no se generó ningún dato en vivo.
   *     responses:
   *       200:
   *         description: Figuras en vivo de costo de vida
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 figures:
   *                   type: object
   *                   properties:
   *                     salarioMinimo: { type: number, nullable: true }
   *                     boletoStm: { type: number, nullable: true }
   *                     rentMono: { type: number, nullable: true }
   *                     rent1: { type: number, nullable: true }
   *                     rent2: { type: number, nullable: true }
   *                 asOf: { type: string, nullable: true }
   *                 updated:
   *                   type: array
   *                   items: { type: string }
   *                 sources:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       label: { type: string }
   *                       url: { type: string }
   */
  server.getJson("cost-of-living", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet("cost-of-living", async () => (await loadCosts()) ?? emptyLiveCosts(), 1800);
  });

  // Live financing figures (TPM, inflación, plazo fijo/fondo en pesos, tope de usura) for the app's
  // /conviene-comprar-en-cuotas. pm2 `currency-financing` refreshes them weekly; the app proxies
  // this route and applies its own INSTRUMENTOS baseline (app/server/utils/financingMerge.ts).
  server.getJson("financing-rates", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet("financing-rates", async () => (await loadFinancing()) ?? emptyLiveFinancing(), 1800);
  });

  /**
   * @openapi
   * /temas-analysis:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Lectura trimestral por IA de los temas de dinero más consultados en Uruguay
   *     description: >
   *       Análisis generado con Gemini (grounded) sobre el ranking de temas de dinero de Reddit,
   *       regenerado cada 90 días. Solo lee el último snapshot almacenado; nunca gasta una llamada
   *       de IA. Devuelve `{ overview: string[], topics: {id,trend,insight}[], sources, asOf }`.
   *     responses:
   *       200:
   *         description: Análisis almacenado (o vacío si aún no se generó).
   */
  server.getJson("temas-analysis", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet(
      "temas-analysis",
      async () => (await loadTemasAnalysis()) ?? emptyTemasAnalysis(),
      1800
    );
  });

  /**
   * @openapi
   * /debt-relief:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Topes de usura vigentes del BCU (crédito al consumo)
   *     description: |
   *       Datos que alimentan /saldar-deudas-uruguay: los topes de usura que publica el Banco
   *       Central del Uruguay (Ley 18.212) para crédito al consumo, con y sin autorización de
   *       descuento, tramo menor a 10.000 UI y hasta 366 días. Salen de la misma tabla oficial que
   *       `/bcu-rates`, leída a diario del PDF del BCU (pm2 `currency-bcu-rates`).
   *
   *       Devuelve SOLO los topes (`usuryCaps`, índice 0 = con descuento, 1 = sin) — `refiRates` y
   *       `period` son contenido estático de la página y no viven acá. `periodo` es el trimestre de
   *       las tasas medias y `vigenteDesde` el día desde el que rigen los topes. `nota` aclara qué
   *       créditos tienen un tope más bajo que el de la fila con descuento.
   *     responses:
   *       200:
   *         description: Topes de usura vigentes
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 usuryCaps:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       segmento: { type: string }
   *                       tasaMedia: { type: number }
   *                       topeTasa: { type: number }
   *                       topeMora: { type: number }
   *                 nota: { type: string }
   *                 periodo: { type: string, example: "agosto–octubre de 2026" }
   *                 vigenteDesde: { type: string, example: "2026-12-01" }
   *                 asOf: { type: string, nullable: true }
   *                 updated:
   *                   type: array
   *                   items: { type: string }
   *                 sources:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       label: { type: string }
   *                       url: { type: string }
   */
  server.getJson("debt-relief", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet("debt-relief-v2", async () => debtReliefOf(await loadBcuRates()), 1800);
  });

  /**
   * @openapi
   * /bcu-rates:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Tasas medias y topes de usura del BCU (Ley 18.212) para crédito al consumo
   *     description: |
   *       La grilla que publica el BCU cada mes (ventana trimestral móvil) para
   *       Familias > Consumo > SIN autorización de descuento, capital menor a 2:000.000 UI.
   *       Cuatro filas en pesos, por tramo de 10.000 UI y por plazo. Sin filas en dólares: la
   *       tabla del BCU no publica tasa de consumo en dólares con ese corte (desde 2026-12-14).
   *       `discountRows` trae las mismas cuatro filas CON autorización de descuento, y `upcoming`,
   *       la tabla siguiente cuando el BCU ya la publicó y todavía no rige.
   *
   *       Cada fila trae la tasa media publicada y los dos topes. Los topes se validan contra
   *       la aritmética de la Ley 18.212 (media x 1,55 y x 1,80) antes de almacenarse, así que
   *       una lectura mal hecha nunca llega a servirse: se conserva la anterior.
   *
   *       Se refresca a diario (pm2 `currency-bcu-rates`) porque la tabla entra en vigencia el
   *       día 1 y el comunicado aparece en un día impredecible del mes anterior.
   *     responses:
   *       200:
   *         description: Tabla vigente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 periodo: { type: string, example: "abril-junio de 2026" }
   *                 vigenteDesde: { type: string, example: "2026-08-01" }
   *                 asOf: { type: string, nullable: true }
   *                 rows:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       bracket: { type: string, enum: [menor10kUI, mayor10kUI] }
   *                       cortoPlazo: { type: boolean }
   *                       currency: { type: string, enum: [UYU] }
   *                       media: { type: number, example: 84.47 }
   *                       tope: { type: number, example: 130.9285 }
   *                       topeMora: { type: number, example: 152.046 }
   *                 sources:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       label: { type: string }
   *                       url: { type: string }
   */
  server.getJson("bcu-rates", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet(
      "bcu-rates",
      async () => {
        const table = (await loadBcuRates()) ?? baselineBcuRates();
        // A table stored before 2026-12-14 still carries the two dollar rows copied forward from
        // April–June; the daily job rewrites it, and until then they are not served.
        return { ...table, rows: table.rows.filter((r) => r.currency === "UYU") };
      },
      1800,
    );
  });

  /**
   * @openapi
   * /bcu-rates/history:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Topes de usura del BCU mes a mes
   *     description: |
   *       Las ediciones conocidas de la tabla de `/bcu-rates`, de la más vieja a la más nueva, con la
   *       del mes que viene si el BCU ya la publicó. Desde febrero de 2026 están todos los meses; antes,
   *       sólo las ediciones que guardó Internet Archive (desde setiembre de 2020), así que faltan meses.
   *       Desde febrero de 2027 `source` es la dirección de la tabla del mes en curso, que el BCU reemplaza.
   *     responses:
   *       200:
   *         description: Ediciones de la tabla
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 type: object
   *                 properties:
   *                   vigenteDesde: { type: string, example: "2026-12-01" }
   *                   periodo: { type: string, example: "agosto–octubre de 2026" }
   *                   rows: { type: array, description: "Sin autorización de descuento, como en `/bcu-rates`.", items: { type: object } }
   *                   discountRows: { type: array, description: Con autorización de descuento., items: { type: object } }
   *                   source:
   *                     type: object
   *                     properties:
   *                       label: { type: string }
   *                       url: { type: string }
   */
  server.getJson("bcu-rates/history", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet("bcu-rates-history", loadCapEditions, 1800);
  });

  /**
   * @openapi
   * /loan-rates:
   *   get:
   *     tags:
   *       - Indicators
   *     summary: Tasas efectivas anuales (TEA) publicadas por prestamistas uruguayos
   *     description: |
   *       Datos que alimentan /prestamos-uruguay: la tasa anual que cada prestamista (bancos, financieras,
   *       cooperativas, fintech) publica para un préstamo personal en pesos. Cada cifra se busca escrita
   *       en la página que se cita antes de guardarla; la que no está, no se publica. Cada prestamista se
   *       relee una vez por semana (pm2 `currency-loans`).
   *
   *       `rates` trae la última lectura comprobada, con su fecha; `refinancing`, lo mismo para los
   *       préstamos que cancelan otras deudas; `history`, una entrada por lectura. Desde el 24/12/2026
   *       son lecturas propias; lo anterior sale de las copias de esas mismas páginas en Internet
   *       Archive, y `source` lleva a la copia.
   *     responses:
   *       200:
   *         description: TEAs vigentes por prestamista
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 rates:
   *                   type: object
   *                   description: Por id de prestamista.
   *                   additionalProperties:
   *                     type: object
   *                     properties:
   *                       teaPct: { type: number, description: La tasa anual más baja que publica. }
   *                       teaMaxPct: { type: number, nullable: true, description: La más alta, si publica más de una. }
   *                       isTea: { type: boolean, description: false si la página no aclara que sea la tasa efectiva anual. }
   *                       plusVat: { type: boolean, nullable: true, description: Si el IVA va aparte; null si no lo dice. }
   *                       sourceUrl: { type: string }
   *                       period: { type: string, nullable: true, description: AAAA-MM de vigencia, si la página lo dice. }
   *                       conflict:
   *                         type: object
   *                         nullable: true
   *                         description: Otra cifra para el mismo préstamo en otra página del mismo sitio.
   *                         properties:
   *                           pct: { type: number }
   *                           url: { type: string }
   *                       scrapedAt: { type: string }
   *                 refinancing:
   *                   type: object
   *                   description: Préstamos para cancelar otras deudas; cada uno con la forma de `rates`.
   *                 history:
   *                   type: object
   *                   description: Por id de prestamista, un array con una entrada por día, de la más vieja a la más nueva.
   *                   additionalProperties:
   *                     type: array
   *                     items:
   *                       type: object
   *                       properties:
   *                         date: { type: string }
   *                         teaPct: { type: number }
   *                         teaMaxPct: { type: number, nullable: true }
   *                         source: { type: string }
   *                 updatedAt: { type: string }
   */
  server.getJson("loan-rates", async (req: Request): Promise<any> => {
    return await redisCache.getOrSet("loan-rates-v3", publicLoanRates, 1800);
  });

  /**
   * @openapi
   * /preferential-rates:
   *   get:
   *     tags:
   *       - Exchange Data
   *     summary: Cotizaciones preferenciales por proveedor y monto
   *     description: |
   *       Contrato común para bancos, fintech y plataformas que publican distintas
   *       cotizaciones según el monto. Devuelve la captura vigente y una captura por
   *       día calendario de Uruguay. Actualmente incluye Santander; nuevos proveedores
   *       se agregan mediante adaptadores sin cambiar el contrato.
   *
   *       `minAmount` es inclusivo, `maxAmount` es exclusivo y `null` significa que
   *       no existe límite superior. Al enviar `currency` y `amount`, cada captura
   *       incluye `selectedRate` con la franja aplicable. Las credenciales y sesiones
   *       usadas para consultar fuentes autenticadas nunca forman parte de la respuesta.
   *     parameters:
   *       - name: provider
   *         in: query
   *         required: false
   *         description: Limita el resultado a un proveedor registrado.
   *         schema: { type: string, enum: [santander], example: santander }
   *       - name: currency
   *         in: query
   *         required: false
   *         description: Código ISO 4217 de tres letras.
   *         schema: { type: string, pattern: '^[A-Za-z]{3}$', example: USD }
   *       - name: amount
   *         in: query
   *         required: false
   *         description: Monto en la moneda consultada. Requiere enviar currency.
   *         schema: { type: number, minimum: 0, example: 5000 }
   *     responses:
   *       200:
   *         description: Catálogo de tasas por monto y su histórico diario
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 currency: { type: string, nullable: true, example: USD }
   *                 amount: { type: number, nullable: true, example: 5000 }
   *                 providerCount: { type: integer, example: 1 }
   *                 updatedAt: { type: string, format: date-time }
   *                 providers:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       provider: { type: string, example: santander }
   *                       displayName: { type: string, example: Santander }
   *                       source: { type: string, format: uri }
   *                       requiresAuthentication: { type: boolean, example: true }
   *                       currencies:
   *                         type: array
   *                         items: { type: string }
   *                       boundaryRule: { type: string }
   *                       current:
   *                         type: object
   *                         nullable: true
   *                         properties:
   *                           date: { type: string, format: date }
   *                           scrapedAt: { type: string, format: date-time }
   *                           rates:
   *                             type: array
   *                             items:
   *                               type: object
   *                               properties:
   *                                 currency: { type: string, example: USD }
   *                                 buy: { type: number, example: 39.4 }
   *                                 sell: { type: number, example: 40.95 }
   *                                 minAmount: { type: number, example: 1001 }
   *                                 maxAmount: { type: number, nullable: true, example: 10000 }
   *                           selectedRate:
   *                             type: object
   *                             nullable: true
   *                       history:
   *                         type: array
   *                         items: { type: object }
   *                       updatedAt: { type: string, format: date-time }
   *       400:
   *         description: Proveedor, moneda o monto inválido
   */
  server.getJson(
    "preferential-rates",
    async (req: Request): Promise<any> => {
      const rawProvider = req.query.provider;
      const rawCurrency = req.query.currency;
      const rawAmount = req.query.amount;
      const provider =
        rawProvider === undefined
          ? undefined
          : String(rawProvider).trim().toLowerCase();
      const currency =
        rawCurrency === undefined
          ? undefined
          : String(rawCurrency).trim().toUpperCase();
      const amount =
        rawAmount === undefined ? undefined : Number(String(rawAmount));

      if (
        provider !== undefined &&
        !preferentialRateProviderIds.includes(provider)
      ) {
        throw new ValidationError(
          "Invalid provider parameter",
          createValidationError(
            "provider",
            String(rawProvider),
            preferentialRateProviderIds,
            "Use one of the registered preferential-rate providers"
          )
        );
      }
      if (currency !== undefined && !/^[A-Z]{3}$/.test(currency)) {
        throw new ValidationError(
          "Invalid currency parameter",
          createValidationError(
            "currency",
            String(rawCurrency),
            [],
            "Currency must be a three-letter ISO code such as USD"
          )
        );
      }
      if (
        amount !== undefined &&
        (!Number.isFinite(amount) || amount < 0)
      ) {
        throw new ValidationError(
          "Invalid amount parameter",
          createValidationError(
            "amount",
            String(rawAmount),
            [],
            "Amount must be a finite number greater than or equal to zero"
          )
        );
      }
      if (amount !== undefined && currency === undefined) {
        throw new ValidationError(
          "Currency is required when amount is provided",
          createValidationError(
            "currency",
            "",
            [],
            "Send currency together with amount so the applicable band can be selected"
          )
        );
      }

      return await loadPreferentialRatesCatalog(
        provider,
        currency,
        amount
      );
    }
  );

  /**
   * @openapi
   * /santander/preferential-rates:
   *   get:
   *     tags:
   *       - Exchange Data
   *     summary: Cotizaciones preferenciales de Santander por monto
   *     description: |
   *       Devuelve las franjas de compra y venta que Santander muestra dentro de Supernet,
   *       junto con una fotografía por día calendario de Uruguay. La sincronización normal
   *       de cotizaciones actualiza la entrada del día sin duplicarla; una falla nunca borra
   *       el último dato válido.
   *
   *       `minAmount` es inclusivo, `maxAmount` es exclusivo y `null` representa una franja
   *       sin límite superior. Si se envía `amount`, el endpoint agrega `selectedRate` para
   *       ese monto en la cotización vigente y en cada punto histórico. Cuando `amount` se
   *       envía sin `currency`, se usa USD.
   *     parameters:
   *       - name: currency
   *         in: query
   *         required: false
   *         description: Código ISO de tres letras. Si se omite, se devuelven todas las monedas.
   *         schema: { type: string, pattern: '^[A-Za-z]{3}$', example: USD }
   *       - name: amount
   *         in: query
   *         required: false
   *         description: Monto en la moneda consultada usado para elegir la franja.
   *         schema: { type: number, minimum: 0, example: 5000 }
   *     responses:
   *       200:
   *         description: Tasas vigentes e histórico diario
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 bank: { type: string, example: santander }
   *                 source: { type: string }
   *                 currency: { type: string, nullable: true }
   *                 amount: { type: number, nullable: true }
   *                 currencies:
   *                   type: array
   *                   items: { type: string }
   *                 boundaryRule: { type: string }
   *                 current:
   *                   type: object
   *                   nullable: true
   *                 history:
   *                   type: array
   *                   items: { type: object }
   *                 updatedAt: { type: string }
   *       400:
   *         description: Moneda o monto inválido
   */
  server.getJson(
    "santander/preferential-rates",
    async (req: Request): Promise<any> => {
      const rawCurrency = req.query.currency;
      const rawAmount = req.query.amount;
      const amount =
        rawAmount === undefined ? undefined : Number(String(rawAmount));
      const currency =
        rawCurrency === undefined
          ? amount === undefined
            ? undefined
            : "USD"
          : String(rawCurrency).trim().toUpperCase();

      if (currency !== undefined && !/^[A-Z]{3}$/.test(currency)) {
        throw new ValidationError(
          "Invalid currency parameter",
          createValidationError(
            "currency",
            String(rawCurrency),
            [],
            "Currency must be a three-letter ISO code such as USD"
          )
        );
      }
      if (
        amount !== undefined &&
        (!Number.isFinite(amount) || amount < 0)
      ) {
        throw new ValidationError(
          "Invalid amount parameter",
          createValidationError(
            "amount",
            String(rawAmount),
            [],
            "Amount must be a finite number greater than or equal to zero"
          )
        );
      }

      const doc = await loadSantanderPreferentialRates();
      const snapshots = doc.current
        ? [doc.current, ...doc.history]
        : doc.history;
      const availableCurrencies = [
        ...new Set(
          snapshots.flatMap((snapshot) =>
            snapshot.rates.map((rate) => rate.currency)
          )
        ),
      ].sort();
      if (
        currency !== undefined &&
        availableCurrencies.length > 0 &&
        !availableCurrencies.includes(currency)
      ) {
        throw new ValidationError(
          "Unsupported currency parameter",
          createValidationError(
            "currency",
            currency,
            availableCurrencies,
            "Use one of the currencies returned by this endpoint"
          )
        );
      }

      return buildSantanderPreferentialRatesResponse(
        doc,
        currency,
        amount
      );
    }
  );

  /**
   * @openapi
   * /fortex:
   *   get:
   *     tags:
   *       - Exchange Data
   *     summary: Obtener datos de Fortex
   *     description: |
   *       Retorna los tipos de cambio de Fortex para el día actual.
   *       Fortex es una plataforma de intercambio de divisas.
   *     responses:
   *       200:
   *         description: Datos de Fortex obtenidos exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/ExchangeData'
   */
  server.getJson("fortex", async (req: Request): Promise<any> => {
    // Ensure date is in Uruguay timezone for consistency
    const date = moment.tz("America/Montevideo").startOf("day").toDate();
    const cacheKey = `fortex:${moment(date).format("YYYY-MM-DD")}`;
    const res = await redisCache.getOrSet(cacheKey, async () => {
      const fortex = new CambioFortex();
      return fortex.get_conversions(date);
    }, 120);
    return res;
  });

  /**
   * @openapi
   * /position_stack:
   *   get:
   *     tags:
   *       - Geocoding
   *     summary: Geocodificación inversa con PositionStack
   *     description: |
   *       Convierte coordenadas geográficas en información de ubicación
   *       utilizando el servicio PositionStack.
   *     parameters:
   *       - name: query
   *         in: query
   *         required: true
   *         description: Coordenadas en formato "latitud,longitud"
   *         schema:
   *           type: string
   *           pattern: '^-?\d+\.?\d*,-?\d+\.?\d*$'
   *         example: "-34.9173,-56.1501"
   *       - name: limit
   *         in: query
   *         required: false
   *         description: Número máximo de resultados
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 100
   *           default: 1
   *     responses:
   *       200:
   *         description: Información de ubicación obtenida
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 data:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       latitude:
   *                         type: number
   *                       longitude:
   *                         type: number
   *                       label:
   *                         type: string
   *                       name:
   *                         type: string
   *                       country:
   *                         type: string
   *                       region:
   *                         type: string
   */
  server.getJson("position_stack", async (req: Request): Promise<any> => {
    const api = process.env.POSITIONSTACK_API_KEY;
    if (!api) {
      throw new Error("POSITIONSTACK_API_KEY is not configured");
    }
    const reverse = reverseGeocodeQuery(req.query.query, req.query.limit);
    if (!reverse) {
      throw new ValidationError(
        "Invalid query parameter",
        createValidationError("query", String(req.query.query ?? ""), [], 'Use "<latitude>,<longitude>", e.g. -34.9067,-56.1990')
      );
    }
    // The answer is the visitor's address: it is returned, never logged (the server keeps errors only).
    return axios
      .get(POSITIONSTACK_REVERSE_URL, {
        params: { access_key: api, query: reverse.query, limit: reverse.limit },
        timeout: 10_000,
      })
      .then((res) => res.data)
      .catch(() => null);
  });

  /**
   * @openapi
   * /exchanges/{origin}:
   *   get:
   *     tags:
   *       - Locations
   *     summary: Obtener sucursales de una casa de cambio
   *     description: |
   *       Retorna las sucursales de una casa de cambio específica.
   *       Opcionalmente filtrado por ubicación.
   *       
   *       Para obtener la lista de casas de cambio válidas, use `/parameters/origins`.
   *     parameters:
   *       - $ref: '#/components/parameters/OriginParam'
   *       - $ref: '#/components/parameters/LatitudeParam'
   *       - $ref: '#/components/parameters/LongitudeParam'
   *     responses:
   *       200:
   *         description: Lista de sucursales
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/Location'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   * 
   * /exchanges/{origin}/{location}:
   *   get:
   *     tags:
   *       - Locations
   *     summary: Obtener sucursales por casa de cambio y ubicación
   *     description: |
   *       Retorna las sucursales de una casa de cambio en una ubicación específica.
   *       
   *       Para obtener la lista de casas de cambio válidas, use `/parameters/origins`.
   *       Para obtener la lista de ubicaciones válidas, use `/parameters/locations`.
   *     parameters:
   *       - $ref: '#/components/parameters/OriginParam'
   *       - $ref: '#/components/parameters/LocationParam'
   *       - $ref: '#/components/parameters/LatitudeParam'
   *       - $ref: '#/components/parameters/LongitudeParam'
   *     responses:
   *       200:
   *         description: Lista de sucursales filtrada por ubicación
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/Location'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   */
  server.getJson("exchanges/:origin{/:location}", async (req: Request<{ origin: string; location?: string }>): Promise<any> => {
    const origin = req.params.origin;
    
    // Validate origin parameter
    const originValidation = validateOrigin(origin);
    if (!originValidation.isValid) {
      throw new ValidationError('Invalid origin parameter', originValidation.error);
    }
    
    const latitude = parseFloat(req.query.latitude as string);
    const longitude = parseFloat(req.query.longitude as string);
    const locationParam = req.params.location || "all";
    const cacheKey = `exchanges:${origin}:${locationParam}`;
    let res = await redisCache.getOrSet(cacheKey, () => cambio_info.getExchanges(req.params.origin, req.params.location), 180);
    if (latitude && longitude) {
      res = JSON.parse(JSON.stringify(res));
      // Add distance to entries if latitude and longitude are passed.
      console.log("Coords", latitude, longitude);
      for (let index = 0; index < res.length; index++) {
        const entry = res[index];
        console.log("Entry", entry.latitude, entry.longitude);
        if (entry.latitude && entry.longitude) {
          res[index].distance = cambio_info.getDistance({ latitude, longitude }, { latitude: entry.latitude, longitude: entry.longitude });
        } else {
          res[index].distance = 9999999;
        }
      }
    }
    return res;
  });

  /**
   * @openapi
   * /bcu/{origin}:
   *   get:
   *     tags:
   *       - BCU
   *     summary: Obtener detalles BCU por casa de cambio
   *     description: |
   *       Retorna información detallada del BCU para una casa de cambio específica.
   *       
   *       Para obtener la lista de casas de cambio válidas, use `/parameters/origins`.
   *     parameters:
   *       - $ref: '#/components/parameters/OriginParam'
   *     responses:
   *       200:
   *         description: Detalles BCU obtenidos exitosamente
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 origin:
   *                   type: string
   *                 data:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/ExchangeData'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   */
  server.getJson("bcu/:origin", async (req: Request<{ origin: string }>): Promise<any> => {
    const origin = req.params.origin;
    
    // Validate origin parameter
    const originValidation = validateOrigin(origin);
    if (!originValidation.isValid) {
      throw new ValidationError('Invalid origin parameter', originValidation.error);
    }
    
    const x = new BCU_Details();
    const reply = await x.get_by_origin(origin);
    return reply;
  });

  /**
   * @openapi
   * /evolution/{origin}/{code}:
   *   get:
   *     tags:
   *       - Evolution
   *     summary: Obtener evolución histórica de una moneda
   *     description: |
   *       Retorna datos históricos de evolución de precios para una moneda específica
   *       en una casa de cambio durante un período determinado.
   *       
   *       Para obtener la lista de casas de cambio válidas, use `/parameters/origins`.
   *       Para obtener la lista de monedas válidas, use `/parameters/currencies`.
   *     parameters:
   *       - $ref: '#/components/parameters/OriginParam'
   *       - $ref: '#/components/parameters/CurrencyCodeParam'
   *       - $ref: '#/components/parameters/PeriodParam'
   *     responses:
   *       200:
   *         description: Datos de evolución histórica
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/CurrencyEvolution'
   *             examples:
   *               evolution_data:
   *                 summary: Evolución del USD en La Favorita
   *                 value:
   *                   - date: "2025-08-01"
   *                     buy: 38.75
   *                     sell: 41.15
   *                     avg: 39.95
   *                   - date: "2025-08-02"
   *                     buy: 38.80
   *                     sell: 41.20
   *                     avg: 40.00
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   * 
   * /evolution/{origin}/{code}/{type}:
   *   get:
   *     tags:
   *       - Evolution
   *     summary: Obtener evolución histórica por tipo de cambio
   *     description: |
   *       Retorna datos históricos de evolución de precios para un tipo específico
   *       de cambio (BILLETE, CABLE, etc.) de una moneda en una casa de cambio.
   *       
   *       Para obtener la lista de casas de cambio válidas, use `/parameters/origins`.
   *       Para obtener la lista de monedas válidas, use `/parameters/currencies`.
   *       Para obtener la lista de tipos válidos, use `/parameters/types`.
   *     parameters:
   *       - $ref: '#/components/parameters/OriginParam'
   *       - $ref: '#/components/parameters/CurrencyCodeParam'
   *       - $ref: '#/components/parameters/ExchangeTypeParam'
   *       - $ref: '#/components/parameters/PeriodParam'
   *     responses:
   *       200:
   *         description: Datos de evolución histórica por tipo
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/CurrencyEvolution'
   *       400:
   *         $ref: '#/components/responses/ValidationError'
   */
  server.getJson("evolution/:origin/:code{/:type}", async (req: Request<{ origin: string; code: string; type?: string }>): Promise<any> => {
    const origin = req.params.origin;
    const code = req.params.code.toUpperCase().trim();
    const type = req.params.type;
    if (!/^[A-Z]{2,5}$/.test(code)) {
      throw new ValidationError(
        "Invalid code parameter",
        createValidationError("code", req.params.code, [], "Code must be a 2-5 letter currency code, e.g. USD")
      );
    }

    // Validate origin parameter
    const originValidation = validateOrigin(origin);
    if (!originValidation.isValid) {
      throw new ValidationError('Invalid origin parameter', originValidation.error);
    }

    // Parse period parameter (default to 6 months)
    let periodMonths = 6;
    if (req.query.period) {
      const period = parseInt(req.query.period as string);
      if (isNaN(period) || period <= 0 || period > 60) {
        const error = createValidationError('period', req.query.period as string, ['1', '2', '3', '6', '12', '24', '36', '48', '60'], 'Period must be a number between 1 and 60 months');
        throw new ValidationError('Invalid period parameter', error);
      }
      periodMonths = period;
    }

    console.log(`Evolution request: ${origin}/${code}${type ? `/${type}` : ""} for ${periodMonths} months`);

    try {
      const cacheKey = `evolution:${origin}:${code}:${type || "all"}:${periodMonths}`;
      const evolutionData = await redisCache.getOrSet(cacheKey, () =>
        cambio_info.get_currency_evolution(origin, code, periodMonths, type?.toLowerCase()),
        300 // 5 min cache for evolution data
      );
      return evolutionData;
    } catch (error) {
      if (error instanceof NoHistoricalDataError) {
        throw new NotFoundError({
          error: error.message,
          origin,
          code,
          type: type ?? null,
          period: periodMonths,
          suggestion: "Use /parameters/types?origin=<origin> to see the currencies and types this origin publishes",
        });
      }
      console.error("Evolution endpoint error:", error);
      throw error;
    }
  });

  /**
   * @openapi
   * /parameters/origins:
   *   get:
   *     tags:
   *       - Parameters
   *     summary: Obtener todas las casas de cambio disponibles
   *     description: |
   *       Retorna la lista completa de todas las casas de cambio (origins) disponibles
   *       en el sistema. Útil para validar parámetros y construir interfaces de usuario.
   *     responses:
   *       200:
   *         description: Lista de casas de cambio disponibles
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 origins:
   *                   type: array
   *                   items:
   *                     type: string
   *                   description: Lista de nombres de casas de cambio
   *                 count:
   *                   type: integer
   *                   description: Número total de casas de cambio
   *             examples:
   *               success:
   *                 summary: Casas de cambio disponibles
   *                 value:
   *                   origins: ["la_favorita", "cambio_minas", "brou", "cambio_regul", "itau", "oca", "prex", "santander", "bcu", "cambilex"]
   *                   count: 45
   */
  server.getJson("parameters/origins", async (req: Request): Promise<any> => {
    const availableOrigins = Object.keys(origins).sort();
    return {
      origins: availableOrigins,
      count: availableOrigins.length
    };
  });

  /**
   * @openapi
   * /parameters/currencies:
   *   get:
   *     tags:
   *       - Parameters
   *     summary: Obtener todas las monedas disponibles
   *     description: |
   *       Retorna la lista de todas las monedas (currency codes) disponibles
   *       en el sistema, obtenidas de los datos actuales.
   *     parameters:
   *       - $ref: '#/components/parameters/DateParam'
   *     responses:
   *       200:
   *         description: Lista de monedas disponibles
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 currencies:
   *                   type: array
   *                   items:
   *                     type: string
   *                   description: Lista de códigos de moneda (ISO 4217)
   *                 count:
   *                   type: integer
   *                   description: Número total de monedas
   *             examples:
   *               success:
   *                 summary: Monedas disponibles
   *                 value:
   *                   currencies: ["USD", "EUR", "ARS", "BRL"]
   *                   count: 4
   */
  server.getJson("parameters/currencies", async (req: Request): Promise<any> => {
    const { day: date, start: dateM } = dateQueryParam(req.query.date);
    
    try {
      const data = await cambio_info.get_data(dateM, req.query);
      const currencies = [...new Set(data.map(item => item.code))].sort();
      
      return {
        currencies: currencies,
        count: currencies.length
      };
    } catch (error) {
      // Return fallback currencies if no data available
      const fallbackCurrencies = ['USD', 'EUR', 'ARS', 'BRL', 'XAU', 'UR', 'UP', 'UI', 'PYG', 'PEN', 'MXN', 'JPY', 'GBP', 'COP', 'CLP', 'CHF', 'CAD', 'AUD'];
      return {
        currencies: fallbackCurrencies,
        count: fallbackCurrencies.length
      };
    }
  });

  /**
   * @openapi
   * /parameters/types:
   *   get:
   *     tags:
   *       - Parameters
   *     summary: Obtener todos los tipos de cambio disponibles
   *     description: |
   *       Retorna la lista de todos los tipos de cambio disponibles
   *       (BILLETE, CABLE, TRANSFERENCIA, etc.) en el sistema.
   *     parameters:
   *       - $ref: '#/components/parameters/DateParam'
   *       - name: origin
   *         in: query
   *         description: Filtrar por casa de cambio específica
   *         required: false
   *         schema:
   *           type: string
   *       - name: code
   *         in: query
   *         description: Filtrar por moneda específica
   *         required: false
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Lista de tipos de cambio disponibles
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 types:
   *                   type: array
   *                   items:
   *                     type: string
   *                   description: Lista de tipos de cambio
   *                 count:
   *                   type: integer
   *                   description: Número total de tipos
   *             examples:
   *               success:
   *                 summary: Tipos disponibles
   *                 value:
   *                   types: ["BILLETE", "CABLE", "TRANSFERENCIA"]
   *                   count: 3
   */
  server.getJson("parameters/types", async (req: Request): Promise<any> => {
    const { day: date, start: dateM } = dateQueryParam(req.query.date);
    
    const origin = req.query.origin as string;
    const code = req.query.code as string;
    
    let data = await cambio_info.get_data(dateM, req.query);
    
    // Apply filters if provided
    if (origin) {
      data = data.filter(item => item.origin === origin);
    }
    if (code) {
      data = data.filter(item => item.code === code);
    }
    
    const types = [...new Set(data.map(item => item.type).filter(Boolean))].sort();
    
    return {
      types: types,
      count: types.length
    };
  });

  /**
   * @openapi
   * /parameters/locations:
   *   get:
   *     tags:
   *       - Parameters
   *     summary: Obtener todas las ubicaciones disponibles
   *     description: |
   *       Retorna la lista de todas las ubicaciones/departamentos disponibles
   *       para buscar sucursales de casas de cambio.
   *     parameters:
   *       - name: origin
   *         in: query
   *         description: Filtrar por casa de cambio específica
   *         required: false
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Lista de ubicaciones disponibles
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 locations:
   *                   type: array
   *                   items:
   *                     type: string
   *                   description: Lista de departamentos/ubicaciones
   *                 count:
   *                   type: integer
   *                   description: Número total de ubicaciones
   *             examples:
   *               success:
   *                 summary: Ubicaciones disponibles
   *                 value:
   *                   locations: ["Montevideo", "Canelones", "Maldonado"]
   *                   count: 3
   */
  server.getJson("parameters/locations", async (req: Request): Promise<any> => {
    const origin = req.query.origin as string;
    const localData = await cambio_info.get_local_data();
    
    let locations = new Set<string>();
    
    if (origin && localData[origin]) {
      // Get locations for specific origin
      if (localData[origin].departments && Array.isArray(localData[origin].departments)) {
        localData[origin].departments.forEach((dept: string) => locations.add(dept));
      }
    } else {
      // Get all locations from all origins
      Object.values(localData).forEach((data: any) => {
        if (data.departments && Array.isArray(data.departments)) {
          data.departments.forEach((dept: string) => locations.add(dept));
        }
      });
    }
    
    const sortedLocations = Array.from(locations).sort();
    
    return {
      locations: sortedLocations,
      count: sortedLocations.length
    };
  });

  /**
   * @openapi
   * /parameters/all:
   *   get:
   *     tags:
   *       - Parameters
   *     summary: Obtener todos los parámetros disponibles
   *     description: |
   *       Retorna un objeto consolidado con todos los parámetros válidos
   *       del sistema: origins, currencies, types y locations.
   *     parameters:
   *       - $ref: '#/components/parameters/DateParam'
   *     responses:
   *       200:
   *         description: Todos los parámetros disponibles
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 origins:
   *                   type: array
   *                   items:
   *                     type: string
   *                 currencies:
   *                   type: array
   *                   items:
   *                     type: string
   *                 types:
   *                   type: array
   *                   items:
   *                     type: string
   *                 locations:
   *                   type: array
   *                   items:
   *                     type: string
   *                 counts:
   *                   type: object
   *                   properties:
   *                     origins:
   *                       type: integer
   *                     currencies:
   *                       type: integer
   *                     types:
   *                       type: integer
   *                     locations:
   *                       type: integer
   *             examples:
   *               success:
   *                 summary: Todos los parámetros
   *                 value:
   *                   origins: ["la_favorita", "brou", "cambio_minas", "itau", "oca", "prex", "santander"]
   *                   currencies: ["USD", "EUR", "ARS", "BRL", "XAU", "UI"]
   *                   types: ["", "BILLETE", "CABLE", "INTERBANCARIO"]
   *                   locations: ["Montevideo", "Canelones", "Maldonado"]
   *                   counts:
   *                     origins: 42
   *                     currencies: 18
   *                     types: 8
   *                     locations: 19
   */
  server.getJson("parameters/all", async (req: Request): Promise<any> => {
    const { day: date, start: dateM } = dateQueryParam(req.query.date);
    
    // Get origins
    const availableOrigins = Object.keys(origins).sort();
    
    // Get currencies and types from data
    const data = await cambio_info.get_data(dateM, req.query);
    const currencies = [...new Set(data.map(item => item.code))].sort();
    const types = [...new Set(data.map(item => item.type).filter(Boolean))].sort();
    
    // Get locations
    const localData = await cambio_info.get_local_data();
    const locationsSet = new Set<string>();
    Object.values(localData).forEach((data: any) => {
      if (data.departments && Array.isArray(data.departments)) {
        data.departments.forEach((dept: string) => locationsSet.add(dept));
      }
    });
    const locations = Array.from(locationsSet).sort();
    
    return {
      origins: availableOrigins,
      currencies: currencies,
      types: types,
      locations: locations,
      counts: {
        origins: availableOrigins.length,
        currencies: currencies.length,
        types: types.length,
        locations: locations.length
      }
    };
  });

  // Last: JSON 404 and error handler for whatever no route above answered.
  server.finish();
};

// Routes are registered inside main(), after the server is already listening: a route Express
// rejects at registration (Express 5 throws on v4 path syntax such as `:param?`) would otherwise
// leave a half-registered API serving 404s. Crash instead, so pm2 and the deploy notice.
main().catch((error) => {
  console.error("API boot failed:", error);
  process.exit(1);
});

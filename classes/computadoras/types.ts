// Las formas de `/computadoras-usadas-uruguay`. Las PÚBLICAS (lo que se escribe en
// `computercatalog`, `computerparts` y `computermetas`) tienen su espejo escrito a mano en
// `app/utils/computadorasPublic.ts`: un campo que cambia acá y no allá deja a la página leyendo
// `undefined` sin que nada falle.

export type ComputerSource = "facebook" | "mercadolibre";

export type MachineKind = "notebook" | "desktop" | "all-in-one" | "mini-pc";
export type PartKind = "gpu" | "cpu" | "ram" | "storage" | "motherboard" | "psu" | "combo";
export type ComputerKind = MachineKind | PartKind;

export const MACHINE_KINDS: readonly MachineKind[] = ["notebook", "desktop", "all-in-one", "mini-pc"];
export const isMachineKind = (kind: ComputerKind | null | undefined): kind is MachineKind =>
  !!kind && (MACHINE_KINDS as readonly string[]).includes(kind);

export type PartRole = "cpu" | "gpu" | "ram" | "storage" | "motherboard" | "psu" | "case" | "cooler";

export type Condition = "new" | "like-new" | "good" | "fair";

export type Fault =
  | "no-enciende"
  | "no-da-video"
  | "para-repuesto"
  | "pantalla"
  | "teclado"
  | "bateria"
  | "bloqueada"
  | "sin-disco"
  | "sin-cargador"
  | "falla";

export type Verdict = "muy-por-debajo" | "por-debajo" | "parejo" | "por-encima";

/**
 * De dónde sale un dato: el título, la descripción de la ficha, el selector de la plataforma, o una
 * foto del aviso donde se lee (`photo`, classes/computadoras/photos/).
 */
export type Basis = "title" | "description" | "facebook" | "mercadolibre" | "photo";

export type RamType = "ddr3" | "ddr4" | "ddr5";

export interface CpuIdentity {
  brand: "intel" | "amd" | "apple";
  /** `core-i5`, `core-ultra-7`, `ryzen-5`, `apple-m`, `celeron`, `xeon`, `fx`… */
  family: string;
  /** El modelo exacto («12400F», «5700G», «M2 Pro»); null cuando el texto sólo dice «i7». */
  model: string | null;
  /** La identidad que se valúa (`cpu:i5-12400f`); null sin modelo exacto. */
  slug: string | null;
  label: string;
  generation: number | null;
  socket: string | null;
  ramType: RamType | null;
  /** Procesador de notebook (sufijo U/H/HS/HX/P/G7…). */
  mobile: boolean;
  /** Año aproximado de lanzamiento de la SERIE, no del modelo exacto. */
  year: number | null;
}

export interface GpuIdentity {
  brand: "nvidia" | "amd" | "intel" | "apple";
  /** «RTX 3060 Ti», «RX 580»; null en una integrada sin nombre. */
  model: string | null;
  /** `gpu:rtx-3060-ti`, `gpu:rtx-3060-12gb`; null en integradas. */
  slug: string | null;
  /** La identidad sin VRAM de un modelo que se vende con dos memorias (`gpu:rtx-3060`). */
  baseSlug: string | null;
  label: string;
  vramGb: number | null;
  /** El aviso no dice la memoria: es la única con la que salió de fábrica ese modelo. */
  vramInferred?: boolean;
  /** El modelo salió con varias memorias y el aviso no dice cuál: la menor. */
  vramFloorGb?: number;
  integrated: boolean;
  /** Placa de notebook («RTX 4050» en una laptop, «GTX 970M», «MX450»): no se vende suelta. */
  mobile: boolean;
  year: number | null;
}

export type DriveType = "nvme" | "ssd" | "hdd" | "emmc" | "unknown";

export interface Drive {
  type: DriveType;
  gb: number;
}

export interface ComputerSpecs {
  kind: ComputerKind | null;
  /** Por qué no es una computadora ni una pieza (`tv`, `consola`, `lote`, `multi`…). */
  rejectReason: string | null;
  brand: string | null;
  cpu: (CpuIdentity & { basis: Basis }) | null;
  /** `inferred`: la integrada se deduce del procesador; el aviso no dice si hay además una dedicada. */
  gpu: (GpuIdentity & { basis: Basis; inferred?: boolean }) | null;
  ramGb: number | null;
  ramType: RamType | null;
  /** El tipo de RAM no lo dice el aviso: se deduce del procesador. */
  ramTypeInferred: boolean;
  /** Memoria suelta de notebook (SO-DIMM): no entra en una mother de escritorio. */
  ramSodimm: boolean;
  storage: Drive[];
  psuWatts: number | null;
  chipset: string | null;
  screenInches: number | null;
  includes: { monitor: boolean; monitorInches: number | null; peripherals: boolean };
  faults: Fault[];
  condition: Condition | null;
  basis: Partial<Record<"ram" | "storage" | "psu" | "chipset" | "screen", Basis>>;
  /** Qué campos salieron de una foto del aviso y de cuál; ausente si ninguno. */
  photoRead?: PhotoRead | null;
  /** Notebook: la línea (`macbook-air`, `thinkpad`), su etiqueta, el modelo que la sigue y, en Mac, el año del título. */
  line?: string | null;
  lineLabel?: string | null;
  model?: string | null;
  modelYear?: number | null;
}

/** Lo que una fuente entrega de un aviso, antes de leerlo. Privado (`computerlistings`). */
export interface RawComputerListing {
  /** `fb-<id>` / `ml-<MLU…>`. */
  slug: string;
  source: ComputerSource;
  sourceId: string;
  url: string;
  title: string;
  price: number;
  currency: "UYU" | "USD";
  image: string | null;
  /** La ciudad o departamento que da el origen. */
  location: string | null;
  /** Categoría de Mercado Libre (`MLU1649`…), o la de Marketplace. */
  category: string | null;
  /** ML: «Nuevo»/«Usado». */
  condition: string | null;
  /** ML: tienda oficial. */
  officialStore: boolean;
  /** Vendedor de ML (para contar vendedores distintos en una mediana; nunca se publica el de FB). */
  sellerId: string | null;
  firstSeen: string;
  lastSeen: string;
}

/** La ficha de Facebook de un aviso. Privada (`computerfbdetails`). */
export interface FacebookComputerDetail {
  id: string;
  readAt: string;
  found: boolean;
  description: string | null;
  /** `attribute_data` del aviso: `Condition` → `used_like_new`, `Brand`, `Operating System`… */
  attributes: Record<string, string>;
  /** `creation_time` del aviso, en ISO. */
  createdAt: string | null;
  /** Vendido, pausado o borrado al leer la ficha. */
  gone: boolean;
}

/** Qué muestra una foto de un aviso, para lo único que importa acá: si en ella se leen especificaciones. */
export type SpecPhotoKind = "pantalla_sistema" | "etiqueta" | "caja_o_ficha" | "texto_vendedor" | "captura_web" | "producto" | "otro";

/** Lo que se le pide al modelo que transcriba de una foto. */
export type PhotoFindingField = "cpu" | "gpu" | "ram" | "storage" | "screen" | "psu" | "motherboard";

/** Un dato leído en una foto: el renglón tal cual (`read`) y normalizado al estilo de un aviso (`value`). */
export interface PhotoFinding {
  field: PhotoFindingField;
  /** Posición de la foto entre las que se mandaron (indexa `ComputerPhotoRead.sent`). */
  photo: number;
  kind: SpecPhotoKind;
  read: string;
  value: string;
}

/**
 * La lectura de las fotos de un aviso de Facebook. Privada (`computerphotospecs`): `read` es texto de
 * una foto que sacó una persona, y nunca sale de acá. Un documento con `found: false` es un aviso que
 * todavía no tiene una lectura buena (falló y espera su reintento).
 */
export interface ComputerPhotoRead {
  slug: string;
  /** Versión de la pregunta (`COMPUTER_PHOTOS_VERSION`): si sube, todo se vuelve a leer. */
  version: number;
  readAt: string;
  found: boolean;
  /** Huella de la galería que se miró: si el vendedor cambia las fotos, se vuelve a leer. */
  photoSig: string;
  /** Las fotos que vio el modelo, en orden (`fb/<id>/<sha1>.jpg`, el nombre en el bucket). */
  sent: string[];
  /** Qué es cada una de `sent`. */
  kinds: SpecPhotoKind[];
  findings: PhotoFinding[];
  /** El modelo que la leyó (`claude-haiku-5-5`). */
  modelId: string | null;
  /** Fallas seguidas desde la última lectura buena; una falla no borra lo que esa lectura guardó. */
  failures: number;
  nextTryAt: string | null;
  failedAt?: string | null;
  lastError?: string | null;
  /** Lo gastado en este aviso, por mes (`2026-12`): el tope mensual se suma de acá. */
  spend?: Record<string, number>;
}

/** Los campos de la fila que una foto puede llenar. */
export type PhotoSpecField = "cpu" | "gpu" | "ram" | "storage" | "screen" | "psu" | "chipset";

/** Lo que las fotos de un aviso aportan, ya pasado por los lectores (`photoSpecsOf`). */
export interface PhotoSpecs {
  cpu: CpuIdentity | null;
  gpu: GpuIdentity | null;
  ramGb: number | null;
  ramType: RamType | null;
  storage: Drive[];
  screenInches: number | null;
  psuWatts: number | null;
  chipset: string | null;
  /** La foto (nombre en el bucket) de la que salió cada campo. */
  photos: Partial<Record<PhotoSpecField, string>>;
}

/** Lo que la fila pública dice de las fotos: qué campos salieron de una y cuál mirar. */
export interface PhotoRead {
  fields: PhotoSpecField[];
  /** La foto que sostiene más campos (nombre en el bucket de fotos). */
  photo: string | null;
}

export interface PriceStat {
  medianUsd: number;
  p25Usd: number;
  minUsd: number;
  n: number;
}

export interface PartRow {
  slug: string;
  role: PartRole;
  label: string;
  facts: {
    year?: number | null;
    socket?: string | null;
    ramType?: string | null;
    vramGb?: number | null;
    gb?: number | null;
    driveType?: string | null;
    watts?: number | null;
    chipset?: string | null;
    brand?: string | null;
  };
  new: (PriceStat & { sellers: number; cheapest: { title: string; url: string; priceUsd: number; image: string | null } | null }) | null;
  used: PriceStat | null;
  inCatalog: number;
  history: Array<{ day: string; newUsd: number | null; usedUsd: number | null }>;
  updatedAt: string;
}

/** Un precio de una pieza sola, nueva o usada, visto hoy. */
export interface PartObservation {
  slug: string;
  role: PartRole;
  label: string;
  facts: PartRow["facts"];
  condition: "new" | "used";
  priceUsd: number;
  sellerId: string;
  title: string;
  url: string;
  image: string | null;
  /** El aviso del directorio, en una observación usada. */
  listing?: ComparableListing;
}

export interface ValuedPart {
  role: PartRole;
  label: string;
  slug: string | null;
  estimated: boolean;
  newUsd: number | null;
  usedUsd: number | null;
  newN: number;
  usedN: number;
  /** Pieza supuesta sin precio usado: entra al total usado al nuevo más barato del cuartil. */
  usedFromNew: boolean;
  /** La identidad de la que salió `usedUsd`: sus avisos, en `computercomparables`. Null si no es una mediana de usados. */
  usedSlug: string | null;
}

export interface Valuation {
  parts: ValuedPart[];
  newTotalUsd: number | null;
  usedTotalUsd: number | null;
  newPartialUsd: number;
  usedPartialUsd: number;
  missingNew: string[];
  missingUsed: string[];
  ratio: number | null;
  /** Contra qué se compara: las piezas usadas, las nuevas, o las computadoras iguales del directorio. */
  reference: "used" | "new" | "comparables" | null;
  verdict: Verdict | null;
  sameNew: { label: string; medianUsd: number; n: number } | null;
}

/** Un aviso de los que forman una mediana, como lo publica `computercomparables`. */
export interface ComparableListing {
  slug: string;
  source: ComputerSource;
  title: string;
  url: string;
  image: string | null;
  price: number;
  currency: "UYU" | "USD";
  priceUsd: number;
  department: string | null;
  city: string | null;
  lastSeen: string;
}

/** Una mediana con los avisos que la forman, del más barato al más caro. */
export interface ComparableGroup {
  id: string;
  label: string;
  medianUsd: number;
  n: number;
  items: ComparableListing[];
}

export interface Comparables {
  /** El grupo en `computercomparables`: los avisos que forman la mediana. */
  id: string;
  label: string;
  medianUsd: number;
  n: number;
  basis: "cpu+gpu" | "cpu" | "model" | "line" | "part";
}

/** Un aviso que pide bastante menos que su referencia (classes/computadoras/opportunity.ts). */
export interface Opportunity {
  tier: "solida" | "exploratoria";
  reference: "used" | "comparables" | "part";
  referenceUsd: number;
  referenceLabel: string;
  n: number;
  savingsUsd: number;
  savingsPct: number;
}

/**
 * El rendimiento esperado de un aviso según sus piezas declaradas (classes/computadoras/performance.ts):
 * un índice que ordena la lista, no un benchmark. Espejo: `ComputerPublicPerformance`.
 */
export interface Performance {
  /** 0–100: el índice del equipo; en una pieza suelta (placa, procesador, combo), el de la pieza. */
  score: number;
  cpu: number | null;
  gpu: number | null;
  /** null cuando el aviso no declara la memoria (cuenta como la más chica). */
  ram: number | null;
  storage: number | null;
  /** Alguna pieza se estimó por su gama o no se pudo identificar: el índice es un piso, no una lectura. */
  approx: boolean;
}

/**
 * Los watts estimados en el enchufe (classes/computadoras/server.ts). Sin pesos: el sitio los calcula
 * con la tarifa vigente de UTE. Espejo: `ComputerPublicPower`.
 */
export interface Power {
  /** Prendida sin hacer nada, con la pantalla apagada. */
  idleW: number;
  /** El promedio de 24 horas haciendo de servidor en casa. */
  averageW: number;
  /** Con el procesador a pleno. */
  loadW: number;
  /** Con el procesador y la placa de video a pleno; null sin placa dedicada o si no se conoce su consumo. */
  fullW: number | null;
  /** El aviso dice sólo la familia del procesador («i5»). */
  approx: boolean;
}

/** Qué tan buena es como servidor en casa. Espejo: `ComputerPublicServerFit`. */
export interface ServerFit {
  /** 0–100: procesador, memoria, consumo y disco. */
  score: number;
  cpu: number;
  ram: number | null;
  /** 100 = casi no gasta. */
  power: number;
  storage: number | null;
  /** 1–100: rendimiento del procesador por watt. */
  efficiency: number;
  /** Capacidad por lo que cuesta comprarla y tenerla prendida tres años; sólo ordena. Null si no llega al mínimo. */
  value: number | null;
  /** Llega al mínimo (procesador exacto, 8 GB) y no declara una falla que la frene. */
  fit: boolean;
}

/** La fila pública: espejo de `ComputerPublicListing` (`app/utils/computadorasPublic.ts`). */
export interface ComputerCatalogRow {
  slug: string;
  source: ComputerSource;
  url: string;
  title: string;
  image: string | null;
  kind: ComputerKind;
  kindGroup: "computer" | "part";
  price: number;
  currency: "UYU" | "USD";
  priceUsd: number;
  priceUyu: number;
  currencyInferred: boolean;
  department: string | null;
  city: string | null;
  condition: Condition | null;
  sellerType: "tienda" | "particular" | null;
  brand: string | null;
  cpu: (Omit<CpuIdentity, never> & { basis: Basis }) | null;
  cpuBrand: CpuIdentity["brand"] | null;
  cpuFamily: string | null;
  gpu: (Omit<GpuIdentity, "baseSlug" | "mobile"> & { basis: Basis }) | null;
  gpuSlug: string | null;
  /** El modelo de la placa dedicada (`rtx-4060`), también en una notebook: el filtro «Placa de video». */
  gpuModel: string | null;
  gpuDedicated: boolean | null;
  ramGb: number | null;
  ramType: RamType | null;
  storage: Drive[];
  storageGb: number | null;
  hasSsd: boolean | null;
  screenInches: number | null;
  psuWatts: number | null;
  chipset: string | null;
  includes: ComputerSpecs["includes"];
  faults: Fault[];
  detailRead: boolean;
  specCount: number;
  valuation: Valuation | null;
  comparables: Comparables | null;
  line: string | null;
  lineLabel: string | null;
  model: string | null;
  modelYear: number | null;
  opportunity: Opportunity | null;
  performance: Performance | null;
  power: Power | null;
  server: ServerFit | null;
  /** Los campos que se leyeron de una foto del aviso; null si todo salió del texto. */
  photoRead: PhotoRead | null;
  firstSeen: string;
  lastSeen: string;
  publishedAt: string;
}

export interface Preset {
  id: string;
  label: string;
  description: string;
  parts: Array<{ role: PartRole; label: string; slug: string; newUsd: number | null }>;
  totalUsd: number | null;
  missing: string[];
}

export interface SourceRun {
  id: string;
  label: string;
  ok: boolean;
  note: string;
  lastOkAt: string | null;
}

export interface ComputerMeta {
  generatedAt: string;
  freshDays: number;
  usdUyu: number;
  counts: {
    total: number;
    computers: number;
    parts: number;
    facebook: number;
    mercadolibre: number;
    withValuation: number;
    withNewTotal: number;
    withUsedTotal: number;
    opportunities?: number;
    /** Máquinas de Facebook con precio dudoso que esperan la lectura de su ficha. */
    heldForDetail?: number;
    detailRead: number;
    /** Avisos con algún dato leído de una foto. */
    photoRead?: number;
  };
  sources: SourceRun[];
  partsPriced: number;
  presets: Preset[];
}

/** Un aviso deja de publicarse si no se lo vio en estos días (la horaria nunca retira por ausencia). */
export const COMPUTER_FRESH_DAYS = 4;
export const COMPUTER_META_ID = "uy-computadoras";

// ---------------------------------------------------------------------------------------------
// El informe de precios de notebooks: espejo de `ComputerPublicNotebookReport`.

export interface ReportCell {
  id: string;
  label: string;
  n: number;
  medianUsd: number;
  p25Usd: number;
  p75Usd: number;
}

export interface NotebookBudget {
  id: string;
  label: string;
  minUsd: number;
  maxUsd: number | null;
  n: number;
  ramGb: number | null;
  ramShare: number | null;
  ssdShare: number | null;
  dedicatedShare: number;
  families: Array<{ label: string; n: number }>;
  lines: Array<{ label: string; n: number }>;
}

export interface NotebookReport {
  generatedAt: string;
  total: number;
  minSample: number;
  ladderSample: number;
  headline: { medianUsd: number; p25Usd: number; p75Usd: number; appleShare: number; dedicatedShare: number; under300Share: number };
  priceBands: Array<{ id: string; label: string; minUsd: number; maxUsd: number | null; n: number }>;
  brands: ReportCell[];
  families: ReportCell[];
  generations: Array<ReportCell & { family: string; generation: number; year: number | null }>;
  macLadder: Array<ReportCell & { line: string; step: string; kind: "year" | "chip"; order: number }>;
  ram: Array<ReportCell & { gb: number }>;
  gpus: ReportCell[];
  models: Array<ReportCell & { line: string }>;
  usedVsNew: Array<{ id: string; label: string; usedUsd: number; usedN: number; newUsd: number; newN: number; share: number }>;
  budgets: NotebookBudget[];
}

export const NOTEBOOK_REPORT_ID = "uy-computadoras-notebooks";

// ---------------------------------------------------------------------------------------------
// Ofertas, armados y análisis (23/12/2026): `computerpartoffers` y dos documentos de `computermetas`.
// Espejo en `app/utils/pcBuilder.ts`.

export interface PartOfferFacts {
  brand?: string | null;
  year?: number | null;
  /** Procesador y mother. */
  socket?: string | null;
  /** Procesador: los chipsets que lo aceptan, y los que lo aceptan con la BIOS al día. */
  chipsets?: string[];
  biosChipsets?: string[];
  /** Procesador: el índice de sus gráficos integrados; null si sin placa no da imagen. */
  graphics?: number | null;
  /** Procesador: si la caja trae cooler. */
  coolerIncluded?: boolean;
  /** Procesador: el nivel de cooler que pide. Cooler: el que da. 1 básico, 2 torre, 3 doble torre o líquida. */
  coolerLevel?: 1 | 2 | 3 | null;
  chipset?: string | null;
  /** RAM y mother. */
  ramType?: RamType | null;
  /** RAM y disco. */
  gb?: number | null;
  sodimm?: boolean;
  driveType?: DriveType | null;
  vramGb?: number | null;
  /** Placa de video: la fuente que pide. */
  needsWatts?: number | null;
  /** Fuente. */
  watts?: number | null;
  /** Fuente: el título dice una certificación 80 Plus. */
  certified?: boolean;
}

/** Una oferta de una pieza: un aviso de una tienda, de Mercado Libre o de Marketplace. */
export interface PartOffer {
  id: string;
  source: "store" | "mercadolibre" | "facebook";
  /** `store:<key>` o el vendedor de ML. Nunca sale de la API para un particular. */
  sellerId: string;
  /** El nombre de la tienda; null en Mercado Libre y Marketplace. */
  sellerName: string | null;
  role: PartRole;
  slug: string;
  /** Todas las identidades que cumple (la placa con su memoria y la placa a secas). */
  slugs: string[];
  label: string;
  title: string;
  url: string;
  image: string | null;
  condition: "new" | "used";
  price: number;
  currency: "UYU" | "USD";
  priceUsd: number;
  priceUyu: number;
  currencyInferred: boolean;
  facts: PartOfferFacts;
  /** Procesador y placa: su índice de rendimiento, 1 a 100. */
  score: number | null;
  /** Su precio cierra con la mediana de su pieza: se puede recomendar sin mirarla. */
  credible: boolean;
  /** La mediana de su pieza en el mismo estado, y cuánto menos pide (negativo: pide más). */
  medianUsd: number | null;
  belowPct: number | null;
  department: string | null;
  /** El slug de su ficha en el directorio, si es un aviso usado. */
  listing: string | null;
  firstSeen: string;
  lastSeen: string;
}

export type BuildUse = "juegos" | "trabajo" | "diseno" | "oficina";
export type BuildMode = "nuevo" | "mixto";

export interface PcBuild {
  parts: Array<{ role: PartRole; offer: string; label: string; priceUsd: number; condition: "new" | "used" }>;
  totalUsd: number;
  score: number;
  cpuScore: number;
  gpuScore: number;
}

/** La grilla de armados: `grid[uso][modo][i]` es el índice en `builds` del armado para `budgets[i]`. */
export interface BuildGrid {
  generatedAt: string;
  budgets: number[];
  builds: PcBuild[];
  grid: Record<BuildUse, Record<BuildMode, number[]>>;
}
export const BUILD_GRID_ID = "uy-computadoras-armados";

export interface ValueRow {
  slug: string;
  label: string;
  score: number;
  year: number | null;
  vramGb: number | null;
  newUsd: number | null;
  newN: number;
  usedUsd: number | null;
  usedN: number;
  /** Puntos de índice cada US$ 100. */
  newPer100: number | null;
  usedPer100: number | null;
  /** Hay otra nueva igual o mejor por bastante menos: su precio nuevo es de stock viejo. */
  outpriced: boolean;
}

export interface SavingRow {
  slug: string;
  role: PartRole;
  label: string;
  newUsd: number;
  newN: number;
  usedUsd: number;
  usedN: number;
  savingUsd: number;
  savingPct: number;
}

export interface TrendRow {
  slug: string;
  role: PartRole;
  label: string;
  state: "new" | "used";
  fromUsd: number;
  toUsd: number;
  pct: number;
}

export interface RoleTrend {
  role: PartRole;
  state: "new" | "used";
  /** Piezas que tienen precio en las dos puntas: la misma pieza contra sí misma. */
  n: number;
  pct: number;
  /** Base 100 en el primer día. */
  points: Array<{ day: string; index: number }>;
}

export interface BudgetComparison {
  budgetUsd: number;
  nuevo: PcBuild | null;
  mixto: PcBuild | null;
  /** Las PCs de escritorio usadas ya armadas que piden entre el 80 % y el 100 % del presupuesto. */
  armed: { n: number; medianUsd: number; medianScore: number; topScore: number } | null;
}

export interface PartsAnalysis {
  generatedAt: string;
  minSample: number;
  counts: { offers: number; stores: number; newOffers: number; usedOffers: number };
  savings: SavingRow[];
  savingsByRole: Array<{ role: PartRole; n: number; medianPct: number }>;
  cpus: ValueRow[];
  gpus: ValueRow[];
  trend: { fromDay: string; toDay: string; days: number; roles: RoleTrend[]; parts: TrendRow[] } | null;
  budgets: BudgetComparison[];
}
export const PARTS_ANALYSIS_ID = "uy-computadoras-analisis";

// ── Lo que sale en EE.UU. (`abroad.ts`) ────────────────────────────────────

/** El precio de un modelo en una tienda de EE.UU., antes del impuesto de Florida y del flete. */
export interface AbroadPrice {
  slug: string;
  role: PartRole;
  label: string;
  /** `other`: una tienda de usados o reacondicionados que no es ninguna de las dos (`seller`). */
  store: "amazon" | "ebay" | "other";
  condition: "new" | "used";
  usd: number;
  medianUsd: number;
  /** De cuántos avisos creíbles sale. */
  n: number;
  title: string;
  /** Amazon: el producto. Las demás: la búsqueda, porque la fuente no da la dirección del aviso. */
  url: string;
  /** Qué tienda es, cuando `store` es `other`. */
  seller?: string;
  image: string | null;
  day: string;
}
export interface AbroadTask {
  id: string;
  source: "google" | "amazon";
  slug: string;
  at: string;
}
/** La memoria del job: no sale a ninguna API. */
export interface AbroadTasks {
  pending: AbroadTask[];
  /** Cuándo se preguntó por última vez cada modelo. */
  asked: Record<string, string>;
  /** Lo gastado por mes, en dólares. */
  spend: Record<string, number>;
}
export const ABROAD_ID = "uy-computadoras-eeuu";
export const ABROAD_TASKS_ID = "uy-computadoras-eeuu-pedidos";

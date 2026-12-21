import type { PartPosition, PartSide, PartSystem } from "./pieces";

export type PartSource = "gil" | "aler" | "diego" | "mercadolibre" | "facebook";
export type PartCondition = "usado" | "nuevo";
/** Una pieza suelta, o un vehículo entero que se vende por partes o para repuestos. */
export type PartKind = "pieza" | "vehiculo";

/** Lo que una fuente leyó de un aviso, sin interpretar. */
export interface RawPart {
  source: PartSource;
  /** El identificador del aviso en su fuente (SKU, id de producto, MLU…). */
  sourceId: string;
  title: string;
  /** El texto donde la fuente nombra el auto, si lo tiene aparte del título. */
  carText?: string | null;
  /** La marca según la propia fuente. */
  brand?: string | null;
  /** El texto donde la fuente declara los años, si lo tiene aparte. */
  yearText?: string | null;
  /** El sistema según el rubro de la tienda; sólo decide lo que el título no dice. */
  systemHint?: PartSystem | null;
  oem?: string | null;
  url: string;
  image: string | null;
  price: number | null;
  currency: "UYU" | "USD";
  condition: PartCondition;
  /** Sólo comercios. El nombre de un particular no se guarda. */
  sellerName?: string | null;
  department?: string | null;
  kind?: PartKind;
  /** Cuándo lo vio quien leyó la fuente, si no fue esta corrida (los vehículos los lee `currency-autos`). */
  seenAt?: string;
}

/** La fila que se publica (`carpartlistings`). */
export interface CarPartListing {
  listingId: string;
  kind: PartKind;
  source: PartSource;
  sellerName: string | null;
  title: string;
  url: string;
  image: string | null;
  system: PartSystem;
  piece: string | null;
  side: PartSide | null;
  position: PartPosition | null;
  condition: PartCondition;
  price: number | null;
  currency: "UYU" | "USD";
  /** null = «A consultar»: el aviso no trae precio o trae uno de relleno. */
  priceUyu: number | null;
  brandSlug: string;
  brand: string;
  /** `marketSlug` del directorio de autos; un repuesto puede servir para varios modelos. */
  modelSlugs: string[];
  modelNames: string[];
  /** Lo que escribió la fuente, cuando el diccionario no reconoce el modelo. */
  modelLabel: string | null;
  yearFrom: number | null;
  yearTo: number | null;
  oem: string | null;
  department: string | null;
  /** Palabras del título, el auto y el número OEM, sin tildes: el índice del buscador. */
  words: string[];
  contentHash: string;
}

export interface PartSourceRun {
  source: PartSource;
  ok: boolean;
  read: number;
  published: number;
  requests: number;
  note: string | null;
}

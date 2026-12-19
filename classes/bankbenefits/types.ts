// Tope y vigencia de los descuentos con tarjeta, leídos de la página OFICIAL de beneficios de cada
// banco. Bankos (la fuente del mapa de /descuentos-con-tarjeta-uruguay) trae el porcentaje y los
// días, pero ninguno de sus 277 textos distintos dice cuánto es el tope ni hasta cuándo rige
// (medido 18/12/2026): eso lo publica cada banco en sus bases.

/** Qué limita el tope, según las palabras del banco. No se muestra: se guarda para ordenar después. */
export type CapKind = "purchase" | "discount" | "unspecified";

export interface OfficialCap {
  /**
   * La frase del banco, sin el monto en letras entre paréntesis. Es lo que se publica: «Tope de
   * compra $10.000» y «Tope de descuento $10.000» dicen cosas distintas y no nos toca elegir.
   */
  text: string;
  /** El monto, sólo si la frase trae UNO. Dos montos (uno por tipo de tarjeta) quedan en `text`. */
  amount: number | null;
  currency: "UYU" | "USD" | null;
  kind: CapKind;
  /** «por compra», «por mes y por cuenta»…: de una lista cerrada, o null si la frase dice otra cosa. */
  per: string | null;
}

/** Un beneficio como lo publica el banco, antes de cruzarlo con nuestro catálogo. */
export interface OfficialBenefit {
  bankId: string;
  /** El nombre del comercio como lo escribe el banco. */
  name: string;
  /** Día ISO (AAAA-MM-DD) desde el que rige, si el banco lo dice. */
  from: string | null;
  /** Último día ISO en que rige; null = el banco no publica fecha de fin. */
  until: string | null;
  /** Los días de la semana como los escribe el banco («Jueves y Domingos»). */
  days: string | null;
  cap: OfficialCap | null;
  /** Las bases dicen expresamente que no hay tope. */
  noCap: boolean;
  /** Departamento o localidad a la que el banco acota el beneficio, si lo hace. */
  place: string | null;
  sourceUrl: string;
}

/** Lo que se guarda por marca de nuestro catálogo: lo mínimo que la página muestra. */
export interface BenefitTerms {
  /** El nombre con el que el banco lo publica (para mostrar de dónde salió el cruce). */
  name: string;
  from: string | null;
  until: string | null;
  days: string | null;
  capText: string | null;
  capAmount: number | null;
  capCurrency: "UYU" | "USD" | null;
  capKind: CapKind | null;
  capPer: string | null;
  noCap: boolean;
  sourceUrl: string;
  /** Cuándo se leyó de la página del banco. Una fuente caída conserva la fecha vieja. */
  checkedAt: string;
}

export interface SourceReport {
  bankId: string;
  url: string;
  ok: boolean;
  /** Beneficios que el banco publica hoy como vigentes. */
  live: number;
  /** Cuántas marcas de nuestro catálogo quedaron con sus condiciones. */
  matched: number;
  /** Marcas con dos beneficios vigentes que no coinciden entre sí: no se publica ninguno. */
  ambiguous: number;
  checkedAt: string;
  note: string | null;
}

export interface BankBenefitsSnapshot {
  generatedAt: string;
  sources: SourceReport[];
  /** bankId → brandId → condiciones. */
  terms: Record<string, Record<string, BenefitTerms>>;
}

/** Una marca del catálogo de Bankos, con los bancos que le dan descuento. */
export interface CatalogBrand {
  brandId: string;
  name: string;
  bankIds: string[];
}

/** Un lector de la página oficial de un banco. */
export interface BenefitSource {
  bankId: string;
  url: string;
  /** Menos beneficios vigentes que esto es una página rota, no un banco sin beneficios. */
  minLive: number;
  load: (today: string) => Promise<OfficialBenefit[]>;
}

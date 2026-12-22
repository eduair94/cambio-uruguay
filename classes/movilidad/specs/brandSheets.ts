// La ficha que publica la MARCA de un modelo, cuando la leímos y dice algo que los avisos no dicen (o
// dicen mal). La del modelo sale del consenso de sus avisos (`models/build.ts`), y un aviso resume: el
// de la Snake F500 decía "50 km" sin decir que son sólo con acelerador, y la página los trataba como
// medidos con la asistencia más baja, que es el caso contrario.
//
// Reglas: sólo entra una ficha publicada en una página que se pueda enlazar, con la fecha en que se
// leyó; se copia lo que dice, sin completar lo que calla (el peso o si es plegable siguen saliendo de
// los avisos); y nunca una afirmación legal ("no requiere patente") ni un precio.
import { BICICLETA_CATEGORY, type MovilidadSpecCategory } from "./profiles";
import type { MonopatinSpecs, SpecField } from "./types";

export interface BrandSheet {
  category: MovilidadSpecCategory;
  /** El `slug` del modelo en `movilidadmodels`. */
  slug: string;
  brand: string;
  url: string;
  /** El día en que se leyó, `YYYY-MM-DD`. */
  readAt: string;
  /** Lo que la ficha declara, con las reglas de `MonopatinSpecs`: de un rango de carga, el extremo alto. */
  values: Partial<Omit<MonopatinSpecs, "from">>;
  /**
   * Sólo si la ficha separa las dos autonomías: la que da pedaleando con asistencia. Entonces
   * `values.rangeKm` es la de sólo acelerador, y la regla del 60 % no se le aplica.
   */
  rangeAssistKm: number | null;
  /** El extremo bajo del tiempo de carga, si la ficha da un rango. */
  chargeHoursMin: number | null;
  /** El material del cuadro. */
  frame: string | null;
}

/** Lo que viaja en el documento del modelo: de dónde sale cada dato y lo que no entra en `specs`. */
export interface ModelBrandSheet extends Pick<
  BrandSheet,
  "brand" | "url" | "readAt" | "rangeAssistKm" | "chargeHoursMin" | "frame"
> {
  fields: SpecField[];
}

export const BRAND_SHEETS: readonly BrandSheet[] = [
  {
    category: BICICLETA_CATEGORY,
    slug: "snake-f500",
    brand: "Snake",
    url: "https://snakeshop.uy/snake-f500/",
    readAt: "2026-12-21",
    values: {
      rangeKm: 50,
      maxSpeedKmh: 45,
      motorW: 500,
      batteryV: 48,
      batteryAh: 16,
      batteryWh: 768,
      chargeHours: 6,
      maxLoadKg: 200,
      wheelInches: 20,
      gears: 7,
      suspension: true,
      discBrake: true,
      brakes: "Disco hidráulico, con aceite mineral",
      throttle: true,
    },
    rangeAssistKm: 60,
    chargeHoursMin: 4,
    frame: "Aleación de aluminio",
  },
];

export function brandSheetFor(category: MovilidadSpecCategory, slug: string): BrandSheet | null {
  return BRAND_SHEETS.find((sheet) => sheet.category === category && sheet.slug === slug) ?? null;
}

export function modelBrandSheet(sheet: BrandSheet): ModelBrandSheet {
  const { brand, url, readAt, rangeAssistKm, chargeHoursMin, frame } = sheet;
  return {
    brand,
    url,
    readAt,
    rangeAssistKm,
    chargeHoursMin,
    frame,
    fields: Object.keys(sheet.values) as SpecField[],
  };
}

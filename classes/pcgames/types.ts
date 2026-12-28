// Los requisitos de un juego, llevados a la escala de `classes/computadoras/performance.ts`. Lo público
// (`PcGameDoc` menos `fields`) tiene su espejo a mano en `app/utils/pcGames.ts`.

/** Lo que dice la ficha del juego, renglón por renglón y sin interpretar. */
export interface RequirementFields {
  cpu: string | null;
  gpu: string | null;
  ram: string | null;
  storage: string | null;
  notes: string | null;
}

/** Un requisito comparable con una computadora. `null` = la ficha no lo dice de un modo comparable. */
export interface GameNeed {
  /** Índice 1–100 del procesador y de la placa: la MENOR de las alternativas que nombra el juego. */
  cpu: number | null;
  gpu: number | null;
  vramGb: number | null;
  ramGb: number | null;
  storageGb: number | null;
  /** Exige una placa con trazado de rayos por hardware. */
  rt: boolean;
  /** El renglón original, para mostrarlo. */
  cpuText: string | null;
  gpuText: string | null;
}

export type GameSource = "steam" | "oficial";

export interface PcGameDoc {
  slug: string;
  name: string;
  source: GameSource;
  steamId: number | null;
  /** La página de donde salieron los requisitos. */
  url: string;
  image: string | null;
  year: number | null;
  /** 1 = el más jugado. Ordena la lista. */
  rank: number;
  min: GameNeed | null;
  rec: GameNeed | null;
  /** Alcanza para comparar: sin eso el juego no se ofrece como filtro. */
  comparable: boolean;
  /** Cuándo se leyó la página, no cuándo corrió el job. */
  readAt: string;
  fields: { min: RequirementFields | null; rec: RequirementFields | null };
}

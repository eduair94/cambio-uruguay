// Ideas de emprendimientos uruguayos que se detuvieron, según la incubadora o la agencia que los
// apoyaba, evaluadas con una rúbrica fija, para /ideas-de-negocio-para-retomar-uruguay. Diseño:
// docs/superpowers/specs/2026-12-23-incubadoras-ideas-design.md

/** Quién publica que el proyecto se detuvo. Una fuente nueva se suma en `sources/`. */
export type SourceId = "cie-ort" | "anii";

export const SECTORS = [
  "agro",
  "alimentos",
  "comercio",
  "construccion",
  "cultura",
  "educacion",
  "empresas",
  "finanzas",
  "industria",
  "mascotas",
  "movilidad",
  "salud",
  "turismo",
] as const;
export type Sector = (typeof SECTORS)[number];

/** Las cinco notas, de 0 a 3. Siempre 3 es lo mejor para quien arranca hoy. */
export const DIMENSIONS = ["demanda", "ia", "espacio", "capital", "permisos"] as const;
export type Dimension = (typeof DIMENSIONS)[number];
export type Scores = Record<Dimension, 0 | 1 | 2 | 3>;

/** Qué conviene hacer con la idea; lo decide `pathOf` en rubric.ts. */
export const PATHS = ["probar", "vender", "invertir", "paso"] as const;
export type Path = (typeof PATHS)[number];

/** Un dato del registro oficial, listo para mostrar: «Apoyo aprobado · US$ 20.000». */
export interface RecordEntry {
  label: string;
  value: string;
}

/** Lo que dice la ficha de la fuente. `text` no se publica ni se guarda: se lee para evaluar. */
export interface ProjectSheet {
  source: SourceId;
  /** El identificador de la ficha en la fuente. */
  slug: string;
  name: string;
  url: string;
  startYear: number | null;
  website: string | null;
  /** Las cuentas del proyecto en redes que la ficha enlaza. */
  accounts: string[];
  record: RecordEntry[];
  text: string;
  /** Nombres de los emprendedores: sirven para buscar y para comprobar que ningún texto los repita. */
  people: string[];
}

/** Lo que contesta la IA sobre una idea. */
export interface Evaluation {
  sector: Sector;
  /** Cannabis y apuestas: el sitio no las publica. */
  outOfScope: boolean;
  /** Dependía de una moda, un precio o una regla que ya no está. */
  momentPassed: boolean;
  scores: Scores;
  /** Qué proponía, en una frase. */
  idea: string;
  /** Quién lo pagaría. */
  payer: string;
  /** Qué cambió desde entonces y qué hace la IA de hoy. */
  whyNow: string;
  /** La primera versión que se puede armar. */
  firstVersion: string;
  /** Lo que la IA no resuelve. */
  hardPart: string;
  /** Cómo saber si alguien lo quiere antes de construirlo. */
  cheapTest: string;
}

export interface EvaluationRecord extends Evaluation {
  /** Huella del texto evaluado y de la versión de la rúbrica: si cambia, se evalúa de nuevo. */
  hash: string;
  model: string;
  /** YYYY-MM-DD. */
  evaluatedAt: string;
}

/** Un dato con la frase textual que lo sostiene y la página donde está. */
export interface Sourced {
  text: string;
  /** YYYY o YYYY-MM. */
  when: string;
  quote: string;
  url: string;
}

export const TODAY_STATUSES = ["active", "renamed", "closed"] as const;
export type TodayStatus = (typeof TODAY_STATUSES)[number];

/** Las copias que guardó Internet Archive del sitio propio. */
export interface SiteArchive {
  /** YYYY-MM de la primera y de la última. */
  first: string;
  last: string;
  /** La última copia. */
  url: string;
}

/** Todo lo que se encontró de un proyecto fuera de su ficha. Cada `Sourced` pasó por verify.ts. */
export interface Dossier {
  /** Qué era y cómo nació, contado a partir de la ficha. */
  story: string;
  /** Por qué se detuvo; `null` si nadie lo publicó. */
  reason: Sourced | null;
  /** Qué es de él hoy; `null` si no se encontró. */
  today: (Sourced & { status: TodayStatus }) | null;
  /** Del más viejo al más nuevo. */
  facts: Sourced[];
  archive: SiteArchive | null;
  /** Huella del texto de la ficha y de la versión de la pregunta. */
  hash: string;
  model: string;
  /** YYYY-MM-DD. */
  researchedAt: string;
}

export interface SiteCheck {
  status: "up" | "down";
  /** YYYY-MM-DD. */
  checkedAt: string;
}

/** Un documento por proyecto en `incubatedprojects`. */
export interface IncubatedProject {
  key: string;
  source: SourceId;
  /** El identificador en la fuente. */
  slug: string;
  /** La dirección de su página en el sitio; no cambia una vez dada. */
  pageSlug: string;
  name: string;
  url: string;
  startYear: number | null;
  /** `null` si la ficha no declara sitio o si nunca se pudo comprobar. */
  site: SiteCheck | null;
  /** Falso cuando la fuente lo sacó de la lista. */
  listed: boolean;
  record: RecordEntry[];
  accounts: string[];
  /** Su sitio propio declarado, conteste o no. */
  website: string | null;
  evaluation: EvaluationRecord | null;
  dossier: Dossier | null;
  score: number | null;
  path: Path | null;
}

/** Cuántos proyectos tiene la fuente en cada estado; `null` si esta vez no se pudo leer. */
export interface SourceCounts {
  stopped: number;
  /** Graduados en el CIE, terminados en ANII. */
  finished: number | null;
  active: number | null;
}

/** El documento `key: "uy"` de `incubatedprojectmetas`. */
export interface IncubatedProjectMeta {
  key: string;
  /** YYYY-MM-DD de la última corrida que terminó. */
  checkedAt: string;
  counts: Partial<Record<SourceId, SourceCounts>>;
}

export const INCUBATORS_META_KEY = "uy";
export const projectKey = (source: SourceId, slug: string): string => `${source}:${slug}`;

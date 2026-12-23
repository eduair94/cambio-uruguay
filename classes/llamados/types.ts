// Llamados públicos abiertos de Uruguay Concursa para /llamados-publicos-uruguay. Lo que dice el portal
// viaja tal cual; lo que se deduce del texto (`reading`) lleva siempre la frase del llamado que lo sostiene.

/** De menos a más. «ninguno» sólo cuando el llamado lo dice (leer y escribir, sin exigencia de estudios). */
export const STUDY_LEVELS = [
  "ninguno",
  "primaria",
  "ciclo-basico",
  "bachillerato",
  "tecnico",
  "terciario",
] as const;
export type StudyLevel = (typeof STUDY_LEVELS)[number];

export const DEPARTMENTS = [
  "Artigas",
  "Canelones",
  "Cerro Largo",
  "Colonia",
  "Durazno",
  "Flores",
  "Florida",
  "Lavalleja",
  "Maldonado",
  "Montevideo",
  "Paysandú",
  "Río Negro",
  "Rivera",
  "Rocha",
  "Salto",
  "San José",
  "Soriano",
  "Tacuarembó",
  "Treinta y Tres",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const PAY_BASES = ["nominal", "liquido", "sin-aclarar"] as const;
export type PayBasis = (typeof PAY_BASES)[number];

/** Lo que se leyó del texto. `null` en un campo = el texto del portal no lo dice, nunca «no lo piden». */
export interface CallReading {
  summary: string;
  studies: { level: StudyLevel; quote: string } | null;
  experience: { required: boolean; quote: string } | null;
  licence: string | null;
  age: { min: number | null; max: number | null; quote: string } | null;
  /** Hay que estar estudiando (pasantías y becas). */
  student: string | null;
  /** Se elige por sorteo, o hay un sorteo antes de mirar méritos. */
  draw: string | null;
  pay: { amount: number; basis: PayBasis; quote: string } | null;
  departments: Department[];
}

export interface CallReadingRecord extends CallReading {
  hash: string;
  model: string;
  readAt: string;
}

export const QUOTAS = ["afro", "trans", "discapacidad", "violencia"] as const;
export type Quota = (typeof QUOTAS)[number];

/** Un llamado como lo entrega el portal, con el texto ya sin HTML. */
export interface CallSheet {
  /** El `LlaId` del portal: arma la dirección pública del llamado. */
  callId: string;
  number: string;
  title: string;
  organism: string;
  unit: string;
  taskType: string;
  opensOn: string;
  closesOn: string;
  positions: number | null;
  quotas: Quota[];
  /** `true` si la postulación es dentro de Uruguay Concursa. */
  applyInPortal: boolean;
  applyUrl: string | null;
  applyText: string;
  place: string;
  hours: string;
  contract: string;
  tasks: string;
  requirements: string;
  payText: string;
  /** Las etapas del concurso, una por línea: prueba, entrevista, sorteo («ordenamiento aleatorio»). */
  stages: string;
}

export interface PublicCall extends CallSheet {
  listed: boolean;
  reading: CallReadingRecord | null;
}

export interface PublicCallMeta {
  key: string;
  /** ISO, el momento de la última lectura completa. */
  checkedAt: string;
  /** Los que están en la lista. */
  calls: number;
  /** Los docentes abiertos, que la página nombra y no lista. */
  teaching: number;
}

export const CALLS_META_KEY = "uy";

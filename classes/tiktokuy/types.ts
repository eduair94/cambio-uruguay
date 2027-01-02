import type { VideoRelatedPage } from "../videos/types";
import type { RejectReason } from "./judge";
import type { TiktokUySection } from "./sections";

/** Un clip ya juzgado. */
export interface TiktokClip {
  videoId: string;
  handle: string;
  /** El nombre de la cuenta. */
  name: string;
  title: string;
  caption: string;
  /** Qué muestra, en una oración nuestra. Vacío si la que propuso Claude no pasó el control. */
  about: string;
  ok: boolean;
  section: TiktokUySection | null;
  reason: RejectReason | null;
  method: number;
  /** Nuestra copia de la portada: las de TikTok vencen en horas. */
  thumbnail: string;
  publishedAt: Date;
  views: number | null;
  relatedPage: VideoRelatedPage | null;
  judgedAt: Date;
  goneAt: Date | null;
}

export interface TiktokAccount {
  handle: string;
  name: string;
  bio: string;
  /** `lista`: leída a mano (seeds.ts). `busqueda`: la encontró una búsqueda. `mencion`: la nombra un clip aceptado. */
  origin: "lista" | "busqueda" | "mencion";
  /** La búsqueda o la cuenta que la trajo. */
  found: string;
  judged: number;
  accepted: number;
  lastVideoAt: Date | null;
  readAt: Date | null;
  nextReadAt: Date;
  failures: number;
}

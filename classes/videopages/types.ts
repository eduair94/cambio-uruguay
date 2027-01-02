// Una página por video (/videos/<slug>) y el resumen de cada semana. Ver docs/app/VIDEO_PAGINAS.md.
import type { VideoRelatedPage } from "../videos/types";

export type VideoPlatform = "youtube" | "tiktok";

/** `yt-<id>` o `tt-<id>`: la identidad de un video en todas las colecciones de las páginas. */
export const videoRef = (platform: VideoPlatform, videoId: string): string => `${platform === "tiktok" ? "tt" : "yt"}-${videoId}`;

/** Lo que se dice en un video, leído en la OMEN 15. PRIVADO: nunca va a una página. */
export interface VideoTranscript {
  ref: string;
  platform: VideoPlatform;
  videoId: string;
  /** `none`: el video no publica subtítulos. `failed`: no se pudo leer, se vuelve a pedir. */
  status: "ok" | "none" | "failed";
  language: string;
  /** `[m:ss] texto`, una marca cada tantos segundos. */
  text: string;
  durationSec: number | null;
  tries: number;
  readAt: Date;
  /** Cuántas veces se pidió un resumen que no pasó los controles, y por qué el último. */
  summaryTries: number;
  summaryWhy: string;
}

/** Lo que hace falta de un video para resumirlo, venga de YouTube o de TikTok. */
export interface VideoSource {
  ref: string;
  platform: VideoPlatform;
  videoId: string;
  title: string;
  description: string;
  url: string;
  embedUrl: string;
  thumbnail: string;
  publishedAt: string;
  views: number | null;
  channel: { key: string; name: string; handle: string; country: string };
  /** Los temas del bolsillo (classes/videos/topics.ts). */
  topics: string[];
  /** La sección de /videos-de-tiktok-uruguay, sólo de un clip. */
  section: string | null;
  relatedPage: VideoRelatedPage | null;
}

export interface VideoPoint {
  text: string;
  /** Segundo en que se dice, o null. */
  at: number | null;
}

export interface VideoFigure {
  value: string;
  label: string;
  at: number | null;
}

export const VIDEO_KINDS = ["noticia", "explicacion", "opinion", "entrevista", "recorrido"] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];

export interface VideoSummary {
  title: string;
  search: string;
  lead: string;
  kind: VideoKind;
  points: VideoPoint[];
  figures: VideoFigure[];
}

/** Un video con su página. Se crea cuando el resumen está hecho; la dirección no cambia nunca. */
export interface VideoPage extends Omit<VideoSource, "title" | "description">, Omit<VideoSummary, "title" | "search"> {
  slug: string;
  /** El título de nuestra página. */
  title: string;
  /** El que le puso su autor. */
  videoTitle: string;
  durationSec: number | null;
  indexable: boolean;
  summaryVersion: number;
  summarizedAt: Date;
  /** Cuándo la plataforma dijo por última vez que el video existe. */
  checkedAt: Date | null;
  /** Desde cuándo la plataforma contesta que no está. Con una sola respuesta no se saca nada. */
  missingSince: Date | null;
  /** Cuándo lo contestó por segunda vez, otro día. La página deja de mostrarse. */
  goneAt: Date | null;
}

export interface WeeklyTheme {
  heading: string;
  text: string;
  /** Direcciones de los videos de los que sale. */
  videos: string[];
}

/** El resumen de una semana, de lunes a domingo, en hora de Montevideo. */
export interface VideoWeekly {
  /** El lunes, `AAAA-MM-DD`. */
  week: string;
  slug: string;
  title: string;
  lead: string;
  themes: WeeklyTheme[];
  /** Todos los videos de la semana con página, del más visto al menos. */
  videos: string[];
  createdAt: Date;
}

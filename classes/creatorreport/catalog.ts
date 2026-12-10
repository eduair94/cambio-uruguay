// Qué videos de qué creador están en qué páginas: lo que publica `GET /api/creator-videos` del app
// (`app/utils/creatorVideos.ts` es la fuente). Puro, salvo `fetchCreatorCatalog`.
import axios from "axios";

export interface CatalogCreator {
  id: string;
  name: string;
  handle: string;
}

export interface CatalogVideo {
  videoId: string;
  title: string;
  publishedAt: string;
  creatorId: string;
  pages: string[];
}

export interface CreatorCatalog {
  creators: CatalogCreator[];
  videos: CatalogVideo[];
  /** El creador que la portada muestra en su sección propia, si hay uno. */
  homeCreatorId: string | null;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * Valida la respuesta del app. Una respuesta sin creadores o sin videos no es un catálogo vacío: es
 * una ruta rota, y con ella el informe diría "cero" de algo que sí pasó. Tira.
 */
export function parseCreatorCatalog(raw: unknown): CreatorCatalog {
  const data = (raw ?? {}) as Record<string, unknown>;
  const creators: CatalogCreator[] = (Array.isArray(data.creators) ? data.creators : [])
    .map((c: any) => ({ id: str(c?.id), name: str(c?.name), handle: str(c?.handle) }))
    .filter((c) => c.id && c.name);
  const videos: CatalogVideo[] = (Array.isArray(data.videos) ? data.videos : [])
    .map((v: any) => ({
      videoId: str(v?.videoId),
      title: str(v?.title),
      publishedAt: str(v?.publishedAt),
      creatorId: str(v?.creatorId),
      pages: (Array.isArray(v?.pages) ? v.pages : []).map(str).filter((p: string) => p.startsWith("/")),
    }))
    .filter((v) => /^[\w-]{11}$/.test(v.videoId) && v.creatorId && v.title);
  if (!creators.length || !videos.length) {
    throw new Error("creator-videos: la respuesta no trae creadores o videos");
  }
  const home = (data.home ?? {}) as Record<string, unknown>;
  const homeCreatorId = str(home.creatorId) || null;
  return { creators, videos, homeCreatorId };
}

export function siteBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return String(env.SITE_BASE_URL || "https://cambio-uruguay.com").replace(/\/+$/, "");
}

export async function fetchCreatorCatalog(baseUrl = siteBaseUrl()): Promise<CreatorCatalog> {
  const { data } = await axios.get(`${baseUrl}/api/creator-videos`, {
    timeout: 20000,
    headers: { accept: "application/json", "user-agent": "CambioUruguayBot/1.0 (creator-report)" },
  });
  return parseCreatorCatalog(data);
}

/** Las rutas donde un video del creador está embebido, sin repetir, en el orden del catálogo. */
export function creatorPages(catalog: CreatorCatalog, creatorId: string): string[] {
  const out: string[] = [];
  for (const v of catalog.videos) {
    if (v.creatorId !== creatorId) continue;
    for (const p of v.pages) if (!out.includes(p)) out.push(p);
  }
  return out;
}

/**
 * Las páginas donde aparecen SÓLO videos de este creador. Un clic medido por la ruta (el respaldo de
 * antes de que existiera `creator_id`) sólo se le puede atribuir en esas: en una página compartida
 * no se sabe de quién fue.
 */
export function exclusivePages(catalog: CreatorCatalog, creatorId: string): string[] {
  return creatorPages(catalog, creatorId).filter((page) =>
    catalog.videos.every((v) => v.creatorId === creatorId || !v.pages.includes(page))
  );
}

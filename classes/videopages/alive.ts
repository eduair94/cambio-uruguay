// ¿El video sigue publicado? Lo contesta el oEmbed de cada plataforma, sin clave.
import type { StillThere } from "./refresh";

const OEMBED = { youtube: "https://www.youtube.com/oembed?format=json&url=", tiktok: "https://www.tiktok.com/oembed?url=" } as const;
/** YouTube contesta 401 a un video que no se puede insertar y 404 al que no está; TikTok, 400 o 404. */
const GONE = { youtube: new Set([400, 401, 404]), tiktok: new Set([400, 404]) } as const;

export const stillThere: StillThere = async ({ platform, url }) => {
  try {
    const response = await fetch(`${OEMBED[platform]}${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(15_000) });
    return response.ok ? true : GONE[platform].has(response.status as never) ? false : null;
  } catch {
    return null;
  }
};

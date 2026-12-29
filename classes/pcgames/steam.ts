// Los juegos y sus requisitos, de las API públicas de Steam (sin clave): la lista de los más vendidos en
// Uruguay sale de `IStoreQueryService/Query` (100 por pedido) y la ficha de `appdetails` (de a una). No se
// leen las páginas de la tienda. `appdetails` admite unos 200 pedidos cada 5 minutos por IP.
import axios from "axios";
import type { RequirementFields } from "./types";
import { requirementFields } from "./requirements";

const QUERY = "https://api.steampowered.com/IStoreQueryService/Query/v1/";
const DETAILS = "https://store.steampowered.com/api/appdetails";
/** Orden de `Query`: los más vendidos ahora. */
const TOP_SELLERS = 10;
const PAGE = 100;

/** Juegos muy jugados que Steam no vende más o no lista entre los más vendidos (medido el 28/12/2026). */
export const EXTRA_STEAM_IDS: readonly number[] = [271590, 252950];

/** `[id, …]` del más vendido al menos. Una página que falla corta la lista: lo leído sirve igual. */
export async function topSteamIds(games: number, pause: () => Promise<void>): Promise<number[]> {
  const ids = new Set<number>();
  for (let start = 0; start < games; start += PAGE) {
    const input = { query: { start, count: PAGE, sort: TOP_SELLERS, filters: { released_only: true, type_filters: { include_games: true } } }, context: { country_code: "UY" } };
    try {
      const { data } = await axios.get(QUERY, { params: { input_json: JSON.stringify(input) }, timeout: 20_000 });
      const page: Array<{ appid?: number }> = data?.response?.ids ?? [];
      if (!page.length) break;
      for (const { appid } of page) if (appid) ids.add(appid);
    } catch (error) {
      console.warn(`[pc-games] la lista de Steam se cortó en ${start}: ${(error as Error).message}`);
      break;
    }
    await pause();
  }
  return [...ids];
}

export interface SteamGame {
  name: string;
  image: string | null;
  year: number | null;
  min: RequirementFields | null;
  rec: RequirementFields | null;
}

/** «Adult Only Sexual Content» en los descriptores de Steam. */
const ADULT_ONLY = 3;
const IMAGE = /^https:\/\/(?:shared\.\w+\.steamstatic\.com|cdn\.\w+\.steamstatic\.com)\//;

/** La ficha leída, o null si no es un juego de Windows que se pueda publicar. */
export function parseSteamDetails(data: any): SteamGame | null {
  if (data?.type !== "game" || !data.platforms?.windows || typeof data.name !== "string") return null;
  if ((data.content_descriptors?.ids ?? []).includes(ADULT_ONLY)) return null;
  const year = Number(/\b(19[89]\d|20\d{2})\b/.exec(data.release_date?.date ?? "")?.[1]);
  return {
    name: data.name.replace(/[®™©]/g, "").replace(/\s+/g, " ").trim(),
    image: IMAGE.test(data.capsule_image ?? "") ? data.capsule_image : null,
    year: year || null,
    // Sin requisitos Steam manda `[]` en vez de un objeto.
    min: requirementFields(data.pc_requirements?.minimum),
    rec: requirementFields(data.pc_requirements?.recommended),
  };
}

/** `null` = Steam contestó que esa ficha no existe acá o no es un juego. Un error de red o un freno, lanza. */
export async function readSteamGame(appid: number): Promise<SteamGame | null> {
  const { data } = await axios.get(DETAILS, { params: { appids: appid, cc: "uy", l: "english" }, timeout: 20_000 });
  const entry = data?.[appid];
  // Con el límite alcanzado Steam contesta 200 con un cuerpo `null`.
  if (!entry) throw new Error("Steam contestó sin la ficha");
  return entry.success ? parseSteamDetails(entry.data) : null;
}

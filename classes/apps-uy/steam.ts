// Lo que se lee de Steam para una ficha de juego de /apps-hechas-en-uruguay: portada, capturas, si ya salió,
// precio de lista en pesos y reseñas. Sale de la API pública de la tienda (`IStoreBrowseService/GetItems`,
// sin clave), con todos los juegos en UN pedido. No se leen las páginas de store.steampowered.com: después de
// unos pocos pedidos seguidos contestan 403.
//
// `parseSteamItem` es puro. Un juego que la respuesta no trae, o que Steam marca como no visible, devuelve
// null y la ficha conserva lo último que se leyó: la ausencia nunca borra un dato bueno.
import axios from "axios";
import type { AppUySteamInfo, AppUySteamState } from "./types";

const API = "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/";
const ASSETS = "https://shared.akamai.steamstatic.com/store_item_assets/";
/** Las capturas que dibuja la ficha: las primeras, en el orden en que las puso el estudio. */
export const STEAM_SCREENSHOTS_MAX = 4;
/** Con menos reseñas el porcentaje no dice nada («100 % de 1»). */
export const STEAM_MIN_REVIEWS = 10;

export interface SteamItem {
  appid: number;
  success?: number;
  visible?: boolean;
  is_free?: boolean;
  release?: {
    steam_release_date?: number;
    original_steam_release_date?: number;
    is_coming_soon?: boolean;
    is_early_access?: boolean;
    coming_soon_display?: string;
  };
  best_purchase_option?: { final_price_in_cents?: string; original_price_in_cents?: string };
  assets?: { asset_url_format?: string; header?: string };
  reviews?: { summary_filtered?: { review_count?: number; percent_positive?: number } };
  screenshots?: { all_ages_screenshots?: { filename: string; ordinal?: number }[] };
}

const day = (seconds: number): string => new Date(seconds * 1000).toISOString().slice(0, 10);

/** «el 9 de marzo de 2027» lo arma el app con la fecha; acá sólo qué tan precisa es. */
function comingSoonDate(release: SteamItem["release"]): Pick<AppUySteamInfo, "releaseDate" | "releasePrecision"> {
  const at = release?.steam_release_date;
  const precision = ({ date_full: "dia", date_month: "mes", date_quarter: "trimestre", date_year: "anio" } as const)[
    release?.coming_soon_display ?? ""
  ];
  return at && precision ? { releaseDate: day(at), releasePrecision: precision } : { releaseDate: null, releasePrecision: null };
}

export function parseSteamItem(item: SteamItem | undefined, now: string): AppUySteamInfo | null {
  if (!item || item.success !== 1 || item.visible === false) return null;
  const release = item.release;
  const state: AppUySteamState = release?.is_coming_soon
    ? "proximamente"
    : release?.is_early_access
      ? "acceso-anticipado"
      : "disponible";
  const firstRelease = release?.original_steam_release_date || release?.steam_release_date;

  // El precio de LISTA: una rebaja dura días y la ficha se relee una vez por semana.
  const cents = Number(item.best_purchase_option?.original_price_in_cents ?? item.best_purchase_option?.final_price_in_cents);
  const reviews = item.reviews?.summary_filtered;
  const asset = item.assets;
  return {
    state,
    ...(state === "proximamente"
      ? comingSoonDate(release)
      : { releaseDate: firstRelease ? day(firstRelease) : null, releasePrecision: firstRelease ? "dia" : null }),
    isFree: Boolean(item.is_free),
    listPriceUyu: !item.is_free && Number.isFinite(cents) && cents > 0 ? Math.round(cents / 100) : null,
    coverUrl: asset?.asset_url_format && asset.header ? `${ASSETS}${asset.asset_url_format.replace("${FILENAME}", asset.header)}` : null,
    // Sólo las aptas para todo público: Steam lista las demás aparte.
    screenshots: [...(item.screenshots?.all_ages_screenshots ?? [])]
      .sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0))
      .slice(0, STEAM_SCREENSHOTS_MAX)
      .map(shot => `${ASSETS}${shot.filename.replace(/\.jpg/, ".600x338.jpg")}`),
    reviews:
      reviews?.review_count && reviews.review_count >= STEAM_MIN_REVIEWS && reviews.percent_positive
        ? { count: reviews.review_count, percentPositive: reviews.percent_positive }
        : null,
    checkedAt: now,
  };
}

/** Los juegos pedidos, por id. Un pedido fallido tira: quien llama decide si corta o sigue sin Steam. */
export async function fetchSteamItems(ids: readonly string[]): Promise<Map<string, SteamItem>> {
  if (ids.length === 0) return new Map();
  const input = {
    ids: ids.map(id => ({ appid: Number(id) })),
    context: { language: "spanish", country_code: "UY", steam_realm: 1 },
    data_request: { include_release: true, include_assets: true, include_reviews: true, include_screenshots: true },
  };
  const { data } = await axios.get<{ response?: { store_items?: SteamItem[] } }>(API, {
    params: { input_json: JSON.stringify(input) },
    timeout: 20_000,
  });
  return new Map((data.response?.store_items ?? []).map(item => [String(item.appid), item]));
}

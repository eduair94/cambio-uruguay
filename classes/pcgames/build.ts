// De una ficha leída al documento público, y qué fichas tocan en esta corrida. Puro.
import { gameNeed, needIsComparable } from "./requirements";
import type { SteamGame } from "./steam";
import type { GameNeed, PcGameDoc, RequirementFields } from "./types";

/** Cada cuánto se relee una ficha: los requisitos de un juego publicado casi no cambian. */
export const REREAD_DAYS = 90;

export const gameSlug = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    // Con el id de respaldo tiene que entrar en los 61 caracteres que admite el filtro del sitio.
    .slice(0, 50)
    .replace(/-+$/, "");

const higher = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b));

/** Lo recomendado nunca pide menos que lo mínimo: un renglón que falta o que quedó por debajo toma el mínimo. */
function atLeast(rec: GameNeed | null, min: GameNeed | null): GameNeed | null {
  if (!rec || !min) return rec;
  return {
    ...rec,
    cpu: higher(rec.cpu, min.cpu),
    gpu: higher(rec.gpu, min.gpu),
    vramGb: higher(rec.vramGb, min.vramGb),
    ramGb: higher(rec.ramGb, min.ramGb),
    storageGb: higher(rec.storageGb, min.storageGb),
    rt: rec.rt || min.rt,
  };
}

/** Los niveles salen SIEMPRE del texto guardado: mejorar el lector o el índice no obliga a releer Steam. */
export function levelsOf(fields: PcGameDoc["fields"]): Pick<PcGameDoc, "min" | "rec" | "comparable"> {
  const min = gameNeed(fields.min);
  const rec = atLeast(gameNeed(fields.rec), min);
  return { min, rec, comparable: needIsComparable(min) };
}

export function steamDoc(appid: number, game: SteamGame, rank: number, slug: string, readAt: string): PcGameDoc {
  const fields = { min: game.min, rec: game.rec };
  return {
    slug, name: game.name, source: "steam", steamId: appid, url: `https://store.steampowered.com/app/${appid}/`,
    image: game.image, year: game.year, rank, ...levelsOf(fields), readAt, fields,
  };
}

/** Un juego que no está en Steam, cargado a mano desde la página de su editor (`official.json`). */
export interface OfficialGame {
  name: string;
  url: string;
  year: number | null;
  /** Se ordena como si estuviera en este puesto de los más vendidos. */
  rank: number;
  readAt: string;
  min: RequirementFields;
  rec: RequirementFields | null;
}

export function officialDoc(game: OfficialGame): PcGameDoc {
  const fields = { min: game.min, rec: game.rec };
  return { slug: gameSlug(game.name), name: game.name, source: "oficial", steamId: null, url: game.url, image: null, year: game.year, rank: game.rank, ...levelsOf(fields), readAt: game.readAt, fields };
}

/** El slug de un juego nuevo: su nombre, con el id si ya es de otro. Uno dado no cambia nunca. */
export function freeSlug(name: string, appid: number, taken: ReadonlySet<string>): string {
  const slug = gameSlug(name);
  return !slug ? `steam-${appid}` : taken.has(slug) ? `${slug}-${appid}` : slug;
}

/** Qué ids se leen: primero los nunca leídos, del más vendido al menos; después los vencidos, el más viejo primero. */
export function dueSteamIds(top: readonly number[], read: ReadonlyMap<number, string>, now: Date, limit: number): number[] {
  const before = new Date(now.getTime() - REREAD_DAYS * 86_400_000).toISOString();
  const fresh = top.filter((id) => !read.has(id));
  const stale = [...read].filter(([, at]) => at < before).sort((a, b) => a[1].localeCompare(b[1])).map(([id]) => id);
  return [...fresh, ...stale].slice(0, limit);
}

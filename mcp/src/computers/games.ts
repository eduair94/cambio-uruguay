// Does a used computer run a game? The site holds each game's published requirements on the same
// scale as its adverts and answers with a verdict; here it is only put into words.

import { siteUrl } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { SiteError, TTL, type SiteApi } from "../site.js";
import { COMPUTERS_PATH } from "./compact.js";
import { computerKey } from "./search.js";

interface GameNeed {
  cpuText?: string | null;
  gpuText?: string | null;
  vramGb?: number | null;
  ramGb?: number | null;
}
type Part = "cpu" | "gpu" | "vram" | "ram" | "rt" | "mac";
export interface RawGame {
  slug: string;
  name: string;
  url: string;
  year?: number | null;
  min?: GameNeed | null;
  rec?: GameNeed | null;
  verdict?: { state: "rec" | "min" | "no" | "unknown"; parts: Part[]; short: Part[]; unsure?: boolean; uncompared?: Part[] };
}
interface GamesResponse {
  status?: string;
  items?: RawGame[];
}

const PART: Record<Part, string> = {
  cpu: "el procesador",
  gpu: "la placa de video",
  vram: "la memoria de la placa",
  ram: "la RAM",
  rt: "el trazado de rayos",
  mac: "Windows (los requisitos no son para Mac)",
};
const named = (parts: Part[]) => parts.map((part) => PART[part] ?? part).join(", ");

async function gamesOf(site: SiteApi, params: { q: string; aviso?: string; limit: number }): Promise<RawGame[]> {
  const res = await site.get<GamesResponse>("/api/computadoras/juegos", params, { ttlMs: TTL.search });
  if (res.status !== "ok") throw new SiteError(503, "Los requisitos de los juegos no están disponibles ahora; reintentá en unos minutos.");
  return res.items ?? [];
}

/** The site's best match for each name; one it does not have is an error, never a dropped filter. */
export async function findGames(site: SiteApi, names: string[]): Promise<RawGame[]> {
  return Promise.all(
    names.map(async (name) => {
      const [game] = await gamesOf(site, { q: name, limit: 1 });
      if (!game) throw new UserInputError(`No tenemos los requisitos de "${name}". Probá con el nombre completo en inglés.`);
      return game;
    })
  );
}

const needText = (need: GameNeed | null | undefined): string =>
  need
    ? [need.cpuText, need.gpuText, need.vramGb && `${need.vramGb} GB de video`, need.ramGb && `${need.ramGb} GB de RAM`].filter(Boolean).join(", ")
    : "";

/** «Resident Evil 4 (mínimo: …)» */
export const needsLine = (game: RawGame): string => `${game.name} (mínimo: ${needText(game.min) || "no publicado"})`;

function verdictText(game: RawGame): string {
  const skipped = game.verdict?.uncompared ?? [];
  return `${verdictOf(game)}${skipped.length ? ` (sin comparar: ${named(skipped)}, el juego no lo escribe de un modo comparable)` : ""}`;
}

function verdictOf({ verdict }: RawGame): string {
  if (!verdict) return "sin requisitos comparables";
  if (verdict.state === "rec") return "cumple lo recomendado";
  if (verdict.state === "no") return `no llega a lo mínimo por ${named(verdict.parts)}`;
  if (verdict.state === "unknown") return `no se puede saber: el aviso no aclara ${named(verdict.parts)}`;
  if (!verdict.short.length) return "cumple lo mínimo (no publica recomendados)";
  return verdict.unsure
    ? `cumple lo mínimo; para lo recomendado el aviso no aclara ${named(verdict.short)}`
    : `cumple lo mínimo; no llega a lo recomendado por ${named(verdict.short)}`;
}

export async function canComputerRunGame(site: SiteApi, input: { key: string; game: string; limit?: number }): Promise<ToolOutput> {
  const key = computerKey(input.key);
  const games = await gamesOf(site, { q: input.game, aviso: key, limit: Math.max(1, Math.min(20, input.limit ?? 8)) });
  if (!games.length) throw new UserInputError(`No tenemos los requisitos de "${input.game}". Probá con el nombre completo en inglés.`);
  const page = siteUrl(`${COMPUTERS_PATH}/aviso/${key}`);
  const lines = games.map((game) => {
    const needs = [game.min && `mínimo: ${needText(game.min)}`, game.rec && `recomendado: ${needText(game.rec)}`].filter(Boolean).join(" | ");
    return `• ${game.name}${game.year ? ` (${game.year})` : ""}: ${verdictText(game)}. Pide ${needs || "requisitos no publicados"}. Fuente: ${game.url}`;
  });
  lines.push(`Ficha de la computadora: ${page}`);
  lines.push("Es una estimación con lo que declara el vendedor y lo que publica cada juego: no dice cuadros por segundo ni mira el espacio en disco. Pedí verlo andando.");
  return {
    text: lines.join("\n"),
    data: { key, siteUrl: page, games: games.map(({ slug, name, url, year, verdict, min, rec }) => ({ slug, name, url, year: year ?? null, verdict: verdict ?? null, min: min ?? null, rec: rec ?? null })) },
  };
}

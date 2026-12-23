// Una corrida de `currency-incubadoras` sobre una fuente: lee la lista y las fichas, reutiliza lo ya
// evaluado y le pregunta a la IA sólo por lo nuevo o lo que cambió. No conoce la base: recibe lo guardado
// y avisa por `onProject` cada proyecto listo, para que quede guardado en el momento.
import { evaluationHash, type Evaluate } from "./evaluate";
import { checkSite as httpCheckSite, ownSiteUrl, type Http } from "./http";
import type { ReviewedEvaluations } from "./reviewed";
import { pathOf, scoreOf } from "./rubric";
import type { IdeaSource } from "./sources/source";
import {
  projectKey,
  type EvaluationRecord,
  type IncubatedProject,
  type ProjectSheet,
  type SiteCheck,
  type SourceCounts,
} from "./types";

/** Una lista que cae más que esto de una semana a la otra es un problema de lectura, no una baja. */
const MIN_LIST_SHARE = 0.7;
/** Si falla más que esto de las fichas, la fuente está caída o cambió. */
const MAX_FAILED_SHARE = 0.5;
/** Evaluaciones nuevas por fuente y corrida: una avalancha de fichas no puede gastar de más. */
export const MAX_EVALUATIONS = 20;

export interface RefreshDeps {
  day: string;
  http: Http;
  previous: readonly IncubatedProject[];
  reviewed: ReviewedEvaluations;
  evaluate: Evaluate;
  onProject: (project: IncubatedProject) => Promise<void>;
  checkSite?: (url: string) => Promise<SiteCheck["status"] | null>;
  maxEvaluations?: number;
}

export interface RefreshResult {
  counts: SourceCounts;
  /** Los que siguen en la lista, se hayan podido leer hoy o no. */
  urls: string[];
  evaluated: number;
  /** Sin evaluación vigente: por el tope o porque la IA no contestó. Quedan para la próxima. */
  pending: string[];
  failedSheets: string[];
}

function assertListIsWhole(found: number, previous: readonly IncubatedProject[]): void {
  const before = previous.filter(project => project.listed).length;
  if (found < before * MIN_LIST_SHARE) {
    throw new Error(`la lista trajo ${found} proyectos y la vez anterior ${before}: no se toca nada`);
  }
}

function buildProject(
  sheet: ProjectSheet,
  evaluation: EvaluationRecord | null,
  site: SiteCheck | null
): IncubatedProject {
  const { source, slug, name, url, startYear } = sheet;
  return {
    key: projectKey(source, slug),
    source,
    slug,
    name,
    url,
    startYear,
    site,
    listed: true,
    evaluation,
    score: evaluation ? scoreOf(evaluation.scores) : null,
    path: evaluation ? pathOf(evaluation) : null,
  };
}

export async function refreshSource(source: IdeaSource, deps: RefreshDeps): Promise<RefreshResult> {
  const checkSite = deps.checkSite ?? httpCheckSite;
  const maxEvaluations = deps.maxEvaluations ?? MAX_EVALUATIONS;
  const previous = new Map(deps.previous.map(project => [project.key, project]));

  const { urls, counts } = await source.readList(deps.http);
  assertListIsWhole(urls.length, deps.previous);
  const result: RefreshResult = { counts, urls, evaluated: 0, pending: [], failedSheets: [] };

  /** La evaluación que vale para este texto: la guardada, la de la tanda revisada o una nueva. */
  const evaluationOf = async (sheet: ProjectSheet, stored?: EvaluationRecord | null) => {
    const hash = evaluationHash(sheet);
    const current = [stored, deps.reviewed[projectKey(sheet.source, sheet.slug)]].find(item => item?.hash === hash);
    if (current) return current;
    if (result.evaluated < maxEvaluations) {
      const fresh = await deps.evaluate(sheet, deps.day);
      if (fresh) {
        result.evaluated++;
        return fresh;
      }
    }
    result.pending.push(sheet.slug);
    // Con el texto cambiado y sin respuesta nueva, la evaluación anterior sigue publicada.
    return stored ?? null;
  };

  const siteOf = async (sheet: ProjectSheet, stored: SiteCheck | null): Promise<SiteCheck | null> => {
    const url = ownSiteUrl(sheet.website);
    if (!url) return null;
    const status = await checkSite(url);
    return status ? { status, checkedAt: deps.day } : stored;
  };

  for (const url of urls) {
    let sheet: ProjectSheet | null;
    try {
      sheet = source.parseSheet(await deps.http.get(url), url);
    } catch (error) {
      console.warn(`[incubadoras] ${url}: ${(error as Error).message}`);
      result.failedSheets.push(url);
      continue;
    }
    if (!sheet) continue;
    const stored = previous.get(projectKey(sheet.source, sheet.slug));
    const evaluation = await evaluationOf(sheet, stored?.evaluation);
    await deps.onProject(buildProject(sheet, evaluation, await siteOf(sheet, stored?.site ?? null)));
  }

  if (result.failedSheets.length > urls.length * MAX_FAILED_SHARE) {
    throw new Error(`fallaron ${result.failedSheets.length} de ${urls.length} fichas`);
  }
  return result;
}

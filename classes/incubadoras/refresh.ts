// Una corrida de `currency-incubadoras` sobre una fuente: lee la lista y las fichas, reutiliza lo ya
// escrito y le pregunta a la IA sólo por lo nuevo, lo que cambió o lo que envejeció. No conoce la base:
// recibe lo guardado y avisa por `onProject` cada proyecto listo, para que quede guardado en el momento.
import { checkSite as httpCheckSite, ownSiteUrl, type Http } from "./http";
import type { Keeper } from "./keeper";
import type { PageSlugs } from "./pageSlug";
import { pathOf, scoreOf } from "./rubric";
import type { IdeaSource } from "./sources/source";
import {
  projectKey,
  type Dossier,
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

export interface RefreshDeps {
  day: string;
  http: Http;
  previous: readonly IncubatedProject[];
  pageSlugs: PageSlugs;
  evaluations: Keeper<EvaluationRecord>;
  dossiers: Keeper<Dossier>;
  onProject: (project: IncubatedProject) => Promise<void>;
  checkSite?: (url: string) => Promise<SiteCheck["status"] | null>;
}

export interface RefreshResult {
  counts: SourceCounts;
  /** Los que siguen en la lista, se hayan podido leer hoy o no. */
  urls: string[];
  failedSheets: string[];
}

function assertListIsWhole(found: number, previous: readonly IncubatedProject[]): void {
  const before = previous.filter(project => project.listed).length;
  if (found < before * MIN_LIST_SHARE) {
    throw new Error(`la lista trajo ${found} proyectos y la vez anterior ${before}: no se toca nada`);
  }
}

export async function refreshSource(source: IdeaSource, deps: RefreshDeps): Promise<RefreshResult> {
  const checkSite = deps.checkSite ?? httpCheckSite;
  const previous = new Map(deps.previous.map(project => [project.key, project]));

  const { urls, counts } = await source.readList(deps.http);
  assertListIsWhole(urls.length, deps.previous);
  const result: RefreshResult = { counts, urls, failedSheets: [] };

  const siteOf = async (website: string | null, stored: SiteCheck | null): Promise<SiteCheck | null> => {
    if (!website) return null;
    const status = await checkSite(website);
    return status ? { status, checkedAt: deps.day } : stored;
  };

  const projectOf = async (sheet: ProjectSheet): Promise<IncubatedProject> => {
    const { slug, name, url, startYear, accounts, record } = sheet;
    const key = projectKey(sheet.source, slug);
    const stored = previous.get(key);
    const website = ownSiteUrl(sheet.website);
    const evaluation = await deps.evaluations.recordFor(sheet, stored?.evaluation);
    // Lo que el sitio no publica (cannabis, apuestas) no se investiga.
    const isPublished = evaluation !== null && !evaluation.outOfScope;
    return {
      key,
      source: sheet.source,
      slug,
      pageSlug: deps.pageSlugs.for(key, name),
      name,
      url,
      startYear,
      website,
      accounts,
      record,
      site: await siteOf(website, stored?.site ?? null),
      listed: true,
      evaluation,
      dossier: isPublished ? await deps.dossiers.recordFor(sheet, stored?.dossier) : null,
      score: evaluation ? scoreOf(evaluation.scores) : null,
      path: evaluation ? pathOf(evaluation) : null,
    };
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
    if (sheet) await deps.onProject(await projectOf(sheet));
  }

  if (result.failedSheets.length > urls.length * MAX_FAILED_SHARE) {
    throw new Error(`fallaron ${result.failedSheets.length} de ${urls.length} fichas`);
  }
  return result;
}

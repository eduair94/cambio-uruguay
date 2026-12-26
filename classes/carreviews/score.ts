// De las opiniones sueltas al puntaje de cada modelo. Módulo puro.
import { montevideoDay } from "../apikeys/window";
import type {
  PublicCarReviewCountry, PublicCarReviewGrade, PublicCarReviewReport, PublicCarReviewTheme, PublicCarReviewThemeCount,
} from "../autos/publicTypes";
import { REVIEW_THEME_KEYS } from "./themes";

export const REVIEW_SCORE_POLICY = {
  /** Con menos personas el modelo queda sin puntaje. */
  minPeople: 8,
  /** De esas, las que tienen que venir de un foro: los votos solos no hacen una nota. */
  minForumPeople: 4,
  /** Opiniones imaginarias con la nota media: diez conformes no son un 5. */
  priorPeople: 8,
  /** Votos del sitio que cuentan por modelo y por día. */
  siteVotesPerDay: 5,
  /** Un tema se nombra si lo dijeron al menos dos personas. */
  minThemePeople: 2,
  threads: 5,
};

/** Una opinión de cualquiera de las dos vías, reducida a lo que suma. */
export interface CountedOpinion {
  marketSlug: string;
  person: string;
  rating: number;
  likes: readonly PublicCarReviewTheme[];
  dislikes: readonly PublicCarReviewTheme[];
  at: string;
  /** Sólo las de un foro. */
  country?: PublicCarReviewCountry;
  postId?: string;
}

export interface ReviewThread {
  postId: string;
  sub: string;
  title: string;
  url: string;
}

/** Lo que haya votado una automotora en una tarde no mueve la nota: cuentan los primeros de cada día. */
export function countedVotes(votes: readonly CountedOpinion[]): CountedOpinion[] {
  const perDay = new Map<string, number>();
  return [...votes]
    .sort((a, b) => a.at.localeCompare(b.at))
    .filter(vote => {
      const key = `${vote.marketSlug}|${montevideoDay(new Date(vote.at))}`;
      const count = (perDay.get(key) ?? 0) + 1;
      perDay.set(key, count);
      return count <= REVIEW_SCORE_POLICY.siteVotesPerDay;
    });
}

/** Una persona, una opinión por modelo: la más nueva. */
function onePerPerson(opinions: readonly CountedOpinion[]): CountedOpinion[] {
  const latest = new Map<string, CountedOpinion>();
  for (const opinion of opinions) {
    const key = `${opinion.marketSlug}|${opinion.person}`;
    const known = latest.get(key);
    if (!known || known.at < opinion.at) latest.set(key, opinion);
  }
  return [...latest.values()];
}

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

function themeCounts(opinions: readonly CountedOpinion[], side: "likes" | "dislikes"): PublicCarReviewThemeCount[] {
  return REVIEW_THEME_KEYS
    .map(theme => ({ theme, people: opinions.filter(opinion => opinion[side].includes(theme)).length }))
    .filter(row => row.people >= REVIEW_SCORE_POLICY.minThemePeople)
    .sort((a, b) => b.people - a.people);
}

/**
 * La nota de un modelo, o `null` si no alcanza. Los votos del sitio se cuentan todos y pesan, juntos, a lo
 * sumo lo mismo que los foros: quien junte cien votos de a cinco por día mueve la mitad, no la nota.
 */
function scoreOf(opinions: readonly CountedOpinion[], mean: number): number | null {
  const { minPeople, minForumPeople, priorPeople } = REVIEW_SCORE_POLICY;
  const forum = opinions.filter(opinion => opinion.country).map(opinion => opinion.rating);
  const site = opinions.filter(opinion => !opinion.country).map(opinion => opinion.rating);
  if (opinions.length < minPeople || forum.length < minForumPeople) return null;
  const weight = site.length ? Math.min(1, forum.length / site.length) : 0;
  const score = (sum(forum) + weight * sum(site) + mean * priorPeople) / (forum.length + weight * site.length + priorPeople);
  return Math.round(score * 10) / 10;
}

export function buildReviewReports(
  forum: readonly CountedOpinion[],
  votes: readonly CountedOpinion[],
  names: ReadonlyMap<string, { brand: string; model: string }>,
  threads: ReadonlyMap<string, ReviewThread>,
  updatedAt: string,
): PublicCarReviewReport[] {
  const all = onePerPerson([...forum, ...countedVotes(votes)]).filter(opinion => names.has(opinion.marketSlug));
  if (!all.length) return [];
  const mean = sum(all.map(opinion => opinion.rating)) / all.length;
  const byModel = new Map<string, CountedOpinion[]>();
  for (const opinion of all) byModel.set(opinion.marketSlug, [...(byModel.get(opinion.marketSlug) ?? []), opinion]);
  return [...byModel].map(([marketSlug, opinions]) => {
    const people = opinions.length;
    const countries: PublicCarReviewReport["countries"] = {};
    const perThread = new Map<string, number>();
    for (const { country, postId } of opinions) {
      if (country) countries[country] = (countries[country] ?? 0) + 1;
      if (postId) perThread.set(postId, (perThread.get(postId) ?? 0) + 1);
    }
    return {
      marketSlug, ...names.get(marketSlug)!,
      score: scoreOf(opinions, mean),
      people,
      histogram: [1, 2, 3, 4, 5].map(rating => opinions.filter(opinion => opinion.rating === rating).length),
      likes: themeCounts(opinions, "likes"),
      dislikes: themeCounts(opinions, "dislikes"),
      countries,
      site: opinions.filter(opinion => !opinion.country).length,
      threads: [...perThread]
        .flatMap(([postId, count]) => {
          const thread = threads.get(postId);
          return thread ? [{ title: thread.title, sub: thread.sub, url: thread.url, people: count }] : [];
        })
        .sort((a, b) => b.people - a.people || a.url.localeCompare(b.url))
        .slice(0, REVIEW_SCORE_POLICY.threads),
      updatedAt,
    };
  });
}

/** Lo que lleva cada aviso, por modelo. */
export const reviewGrades = (reports: readonly PublicCarReviewReport[]): Map<string, PublicCarReviewGrade> =>
  new Map(reports.flatMap(({ marketSlug, score, people }) => (score === null ? [] : [[marketSlug, { score, people }] as const])));

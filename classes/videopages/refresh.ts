// Las páginas de los videos: resumir los que ya tienen su texto, revisar que sigan publicados y armar la semana.
//
// Cada resumen se guarda apenas vuelve. Un video sin texto todavía no es un error: lo trae la OMEN 15 (texts.ts del
// colector), y mientras tanto la tarjeta lleva a YouTube como siempre.
import { acceptSummary, isIndexable, MIN_TRANSCRIPT, needsRewrite, pageSlug, questionBatches, SUMMARY_SCHEMA, SUMMARY_SYSTEM, SUMMARY_VERSION, summaryPrompt, type SummaryInput } from "./summary";
import type { VideoPage, VideoSource, VideoTranscript, VideoWeekly } from "./types";
import { acceptWeekly, closedWeeks, MIN_WEEK_VIDEOS, videosOfWeek, WEEKLY_SCHEMA, WEEKLY_SYSTEM, weeklyPrompt } from "./weekly";

/** Ocho corridas por día, 32 preguntas como mucho: el plan contesta 120 por día entre todos los jobs (claude_work/queue.ts). */
export const VIDEO_PAGES_LIMITS = Object.freeze({ questions: 3, weeks: 1, minutes: 100, checks: 40 });
/** Un video que no dio un resumen se vuelve a preguntar hasta acá. */
export const MAX_SUMMARY_TRIES = 3;
/** Cuántas semanas hacia atrás se completan. */
const WEEKS_BACK = 6;
/** La semana se escribe cuando casi todos sus videos tienen página, o dos días después aunque falten. */
const WEEK_SHARE = 0.8;
const WEEK_PATIENCE_DAYS = 2;
/** Los textos de YouTube llegan de a cinco por hora: recién arrancado, lo que falta todavía viene en camino. */
const START_DAYS = 7;
/** Una semana cuya respuesta no pasó los controles se pregunta una vez por día, hasta acá. */
export const MAX_WEEK_TRIES = 3;
/** La segunda respuesta de «no está» tiene que ser de otro día. */
const ANOTHER_DAY = 20 * 3_600_000;
const DAY = 86_400_000;

/** `null`: la plataforma no contestó y no se sabe. */
export type StillThere = (page: Pick<VideoPage, "platform" | "videoId" | "url">) => Promise<boolean | null>;

export interface VideoPagesStore {
  /** Los videos que hoy muestra el sitio, de YouTube y de TikTok. */
  sources(): Promise<VideoSource[]>;
  pages(): Promise<VideoPage[]>;
  transcripts(refs: readonly string[]): Promise<Map<string, Pick<VideoTranscript, "text" | "durationSec">>>;
  /** Cuántas veces se preguntó por un video sin conseguir un resumen. */
  failedTries(): Promise<Map<string, number>>;
  countFailure(ref: string, why: string): Promise<void>;
  addPage(page: VideoPage): Promise<void>;
  updatePage(ref: string, fields: Partial<VideoPage>): Promise<void>;
  weeks(): Promise<string[]>;
  addWeek(week: VideoWeekly): Promise<void>;
  /** Las semanas que se preguntaron sin conseguir un resumen. */
  weekTries(): Promise<Map<string, { tries: number; lastAt: Date }>>;
  countWeekFailure(week: string, at: Date): Promise<void>;
}

export interface VideoPagesDeps {
  store: VideoPagesStore;
  ask(question: { system: string; prompt: string; schema: unknown }): Promise<unknown>;
  stillThere: StillThere;
  now(): Date;
  log(line: string): void;
}

/** Lo que cambia solo en la ficha de un video: vistas, portada y la página del sitio que trata lo mismo. */
function livelyFields(page: VideoPage, source: VideoSource): Partial<VideoPage> {
  const fields: Partial<VideoPage> = {};
  if (source.views !== null && source.views !== page.views) fields.views = source.views;
  if (source.thumbnail && source.thumbnail !== page.thumbnail) fields.thumbnail = source.thumbnail;
  if (source.relatedPage && source.relatedPage.path !== page.relatedPage?.path) fields.relatedPage = source.relatedPage;
  return fields;
}

export async function refreshVideoPages(deps: VideoPagesDeps, limits: typeof VIDEO_PAGES_LIMITS = VIDEO_PAGES_LIMITS) {
  const { store } = deps;
  const deadline = deps.now().getTime() + limits.minutes * 60_000;
  const summary = { videos: 0, pages: 0, waiting: 0, questions: 0, unanswered: 0, added: 0, rewritten: 0, rejected: 0, gone: 0, weeks: [] as string[] };
  const sources = await store.sources();
  const pages = await store.pages();
  const byRef = new Map(pages.map(page => [page.ref, page]));
  const slugs = new Set(pages.map(page => page.slug));
  summary.videos = sources.length;

  for (const source of sources) {
    const page = byRef.get(source.ref);
    const fields = page ? livelyFields(page, source) : {};
    if (!Object.keys(fields).length) continue;
    await store.updatePage(source.ref, fields);
    Object.assign(page!, fields);
  }

  const failed = await store.failedTries();
  const unwritten = (ref: string): boolean => {
    const page = byRef.get(ref);
    return !page || (!page.goneAt && needsRewrite(page));
  };
  const missing = sources.filter(source => unwritten(source.ref) && (failed.get(source.ref) ?? 0) < MAX_SUMMARY_TRIES);
  const transcripts = await store.transcripts(missing.map(source => source.ref));
  const ready: SummaryInput[] = missing
    .flatMap(source => {
      const transcript = transcripts.get(source.ref);
      return transcript && transcript.text.length >= MIN_TRANSCRIPT ? [{ source, text: transcript.text, durationSec: transcript.durationSec }] : [];
    })
    // Primero lo uruguayo, que es lo que va a Google, y de eso lo más nuevo.
    .sort((a, b) => Number(b.source.channel.country === "UY") - Number(a.source.channel.country === "UY") || b.source.publishedAt.localeCompare(a.source.publishedAt));

  const batches = questionBatches(ready);
  for (const batch of batches) {
    if (summary.questions >= limits.questions || deps.now().getTime() > deadline) break;
    summary.questions++;
    const reply = (await deps.ask({ system: SUMMARY_SYSTEM, prompt: summaryPrompt(batch), schema: SUMMARY_SCHEMA })) as { videos?: unknown } | null;
    if (!Array.isArray(reply?.videos)) {
      if (++summary.unanswered >= 2) break;
      continue;
    }
    const replies = reply.videos as Array<Record<string, unknown>>;
    for (const [index, input] of batch.entries()) {
      const raw = replies.find(row => Number(row?.n) === index + 1);
      const result = raw ? acceptSummary(raw, input) : { why: "Claude no lo resumió" };
      if ("why" in result) {
        summary.rejected++;
        await store.countFailure(input.source.ref, result.why);
        deps.log(`sin página ${input.source.ref}: ${result.why}`);
        continue;
      }
      const { title, search, ...rest } = result.summary;
      const before = byRef.get(input.source.ref);
      if (before) {
        // La dirección no cambia: puede estar en Google.
        const fields = { title, ...rest, summaryVersion: SUMMARY_VERSION, summarizedAt: deps.now() };
        await store.updatePage(before.ref, fields);
        Object.assign(before, fields);
        summary.rewritten++;
        continue;
      }
      const slug = pageSlug({ title, search }, slugs);
      const { title: videoTitle, description: _description, ...source } = input.source;
      const page: VideoPage = {
        ...source,
        ...rest,
        slug,
        title,
        videoTitle,
        durationSec: input.durationSec,
        indexable: isIndexable(input.source, result.summary),
        summaryVersion: SUMMARY_VERSION,
        summarizedAt: deps.now(),
        checkedAt: deps.now(),
        missingSince: null,
        goneAt: null,
      };
      await store.addPage(page);
      slugs.add(slug);
      pages.push(page);
      byRef.set(page.ref, page);
      summary.added++;
    }
  }
  summary.waiting = ready.filter(input => unwritten(input.source.ref)).length;

  // Un video que su autor borró deja un reproductor roto. Los que hace más que nadie mira, primero.
  const oldest = pages.filter(page => !page.goneAt).sort((a, b) => (a.checkedAt?.getTime() ?? 0) - (b.checkedAt?.getTime() ?? 0));
  const answers: { page: VideoPage; there: boolean }[] = [];
  for (const page of oldest.slice(0, limits.checks)) {
    if (deps.now().getTime() > deadline || deps.now().getTime() - (page.checkedAt?.getTime() ?? 0) < 7 * DAY) break;
    const there = await deps.stillThere(page);
    if (there !== null) answers.push({ page, there });
  }
  const absent = answers.filter(answer => !answer.there).length;
  // Cinco o más, y más de la mitad: cambió la respuesta de la plataforma, no los videos.
  const doubtful = absent >= 5 && absent > answers.length / 2;
  if (doubtful) deps.log(`${absent} de ${answers.length} videos «no están»: no se saca ninguno`);
  for (const { page, there } of answers) {
    if (!there && doubtful) continue;
    const since = page.missingSince ?? deps.now();
    const gone = !there && deps.now().getTime() - since.getTime() > ANOTHER_DAY;
    const fields: Partial<VideoPage> = there ? { checkedAt: deps.now(), missingSince: null } : { missingSince: since, ...(gone ? { goneAt: deps.now() } : {}) };
    await store.updatePage(page.ref, fields);
    Object.assign(page, fields);
    if (gone) summary.gone++;
  }

  const written = new Set(await store.weeks());
  const weekTries = await store.weekTries();
  const startedFor = deps.now().getTime() - Math.min(deps.now().getTime(), ...pages.map(page => page.summarizedAt.getTime()));
  let weekQuestions = 0;
  for (const week of closedWeeks(deps.now(), WEEKS_BACK)) {
    if (written.has(week) || weekQuestions >= limits.weeks || deps.now().getTime() > deadline) continue;
    const tried = weekTries.get(week);
    if (tried && (tried.tries >= MAX_WEEK_TRIES || deps.now().getTime() - tried.lastAt.getTime() < ANOTHER_DAY)) continue;
    const videos = videosOfWeek(pages, week);
    const published = videosOfWeek(sources.map(source => ({ ...source, goneAt: null })), week).length;
    const closedFor = deps.now().getTime() - Date.parse(`${week}T03:00:00Z`) - 7 * DAY;
    const complete = videos.length >= published * WEEK_SHARE || (closedFor > WEEK_PATIENCE_DAYS * DAY && startedFor > START_DAYS * DAY);
    // Con resúmenes todavía en la cola, una semana vieja también espera: se escribe una sola vez.
    const stillComing = ready.some(input => !byRef.has(input.source.ref) && videosOfWeek([{ ...input.source, goneAt: null }], week).length);
    if (videos.length < MIN_WEEK_VIDEOS || !complete || stillComing) continue;
    const reply = await deps.ask({ system: WEEKLY_SYSTEM, prompt: weeklyPrompt(videos, week), schema: WEEKLY_SCHEMA });
    weekQuestions++;
    if (!reply) break;
    const weekly = acceptWeekly(reply, videos, week, deps.now());
    if (!weekly) {
      await store.countWeekFailure(week, deps.now());
      deps.log(`semana del ${week}: la respuesta no pasó los controles`);
      continue;
    }
    await store.addWeek(weekly);
    summary.weeks.push(week);
  }
  summary.pages = pages.filter(page => !page.goneAt).length;
  return summary;
}

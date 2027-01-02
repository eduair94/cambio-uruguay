// Los clips de /videos-de-tiktok-uruguay: leer las cuentas que tocan, juzgar lo nuevo y guardar lo que entra.
//
// Cada tanda juzgada se guarda apenas vuelve: una corrida cortada no pregunta dos veces. Una cuenta con clips sin
// juzgar (se terminó el cupo de la corrida) queda como estaba y se lee de nuevo en la próxima.
import { titleFromCaption, type ChannelRead, type ChannelVideo } from "../tiktok/creator";
import { withoutReplyLabel } from "../videos/tiktok";
import type { VideoRelatedPage } from "../videos/types";
import { mentionsIn, nextRead, saysUruguay } from "./accounts";
import { JUDGE_BATCH, JUDGE_METHOD, JUDGE_SCHEMA, JUDGE_SYSTEM, judgePrompt, saysSomething, toVerdicts, type ClipToJudge, type ClipVerdict } from "./judge";
import type { TiktokAccount, TiktokClip } from "./types";

/** Lo que una cuenta publicó antes ya no se busca. */
export const CLIP_MAX_AGE_DAYS = 60;
/** Cuatro corridas por día, 12 preguntas: el plan contesta 120 por día entre todos los jobs (claude_work/queue.ts). */
export const TIKTOK_UY_LIMITS = Object.freeze({ accounts: 250, questions: 3, mentions: 20, minutes: 100, pauseMs: 400 });
/** De una cuenta que nadie miró, unos pocos clips alcanzan para saber si sirve. */
const FIRST_LOOK = 6;
/** TikTok contestó, y la que no está es la cuenta. */
const NO_ACCOUNT = /^(la cuenta no existe|usuario inválido|HTTP 404)$/;

export interface TiktokUyStore {
  dueAccounts(now: Date, limit: number): Promise<TiktokAccount[]>;
  /** Alta de cuentas: la que ya está no se toca. Devuelve cuántas son nuevas. */
  addAccounts(accounts: readonly Pick<TiktokAccount, "handle" | "origin" | "found">[], now: Date): Promise<number>;
  saveAccount(handle: string, fields: Partial<TiktokAccount>): Promise<void>;
  knownClips(videoIds: readonly string[]): Promise<Map<string, { ok: boolean; thumbnail: string }>>;
  saveClips(clips: readonly TiktokClip[]): Promise<void>;
  /** Reproducciones del día y portada, de un clip ya publicado. */
  updateClips(rows: readonly { videoId: string; views?: number; thumbnail?: string }[]): Promise<void>;
}

export interface TiktokUyDeps {
  store: TiktokUyStore;
  read(handle: string): Promise<ChannelRead>;
  ask(question: { system: string; prompt: string; schema: unknown }): Promise<unknown>;
  mirrorCover(videoId: string, cover: string): Promise<string | null>;
  relate(title: string): Promise<VideoRelatedPage | null | undefined>;
  sleep(ms: number): Promise<void>;
  now(): Date;
  log(line: string): void;
}

interface Pending {
  account: TiktokAccount;
  nickname: string;
  video: ChannelVideo;
}

export async function refreshTiktokUy(deps: TiktokUyDeps, limits: typeof TIKTOK_UY_LIMITS = TIKTOK_UY_LIMITS) {
  const { store } = deps;
  const deadline = deps.now().getTime() + limits.minutes * 60_000;
  const summary = { accounts: 0, unread: 0, clips: 0, judged: 0, accepted: 0, questions: 0, unanswered: 0, discovered: 0, tiktokDown: false };
  const accounts = await store.dueAccounts(deps.now(), limits.accounts);
  const pending: Pending[] = [];
  const settled = new Map<string, TiktokAccount>();
  const covers = new Map<string, string>();

  // Las que no se leyeron se anotan recién cuando está claro que TikTok contesta.
  const unread: TiktokAccount[] = [];
  let silent = 0;
  const saveUnread = async (): Promise<void> => {
    for (const account of unread.splice(0)) {
      const failures = account.failures + 1;
      await store.saveAccount(account.handle, { failures, readAt: deps.now(), nextReadAt: nextRead({ ...account, failures }, deps.now()) });
    }
  };

  for (const account of accounts) {
    if (deps.now().getTime() > deadline) break;
    const read = await deps.read(account.handle);
    await deps.sleep(limits.pauseMs);
    summary.accounts++;
    if (read.failure) {
      summary.unread++;
      if (!NO_ACCOUNT.test(read.failure)) silent++;
      unread.push(account);
      // Diez sin una sola lectura, y la mitad ni contestó: el que falla es TikTok, y ninguna cuenta tiene la culpa.
      if (summary.accounts === 10 && summary.unread === 10 && silent >= 5) {
        summary.tiktokDown = true;
        return summary;
      }
      if (summary.accounts >= 10 || summary.unread < summary.accounts) await saveUnread();
      continue;
    }
    const now = deps.now();
    const newest = Math.max(0, ...read.videos.map(video => video.createTime));
    const current: TiktokAccount = {
      ...account,
      name: read.nickname || account.name,
      bio: read.bio ?? account.bio,
      failures: 0,
      readAt: now,
      lastVideoAt: newest ? new Date(newest * 1000) : account.lastVideoAt,
    };
    settled.set(account.handle, current);
    if (!current.judged && !saysUruguay(`${current.handle} ${current.name} ${current.bio} ${read.videos.map(video => video.caption).join(" ")}`)) {
      current.nextReadAt = new Date(now.getTime() + 60 * 86_400_000);
      continue;
    }
    const recent = read.videos.filter(video => now.getTime() - video.createTime * 1000 <= CLIP_MAX_AGE_DAYS * 86_400_000);
    const known = await store.knownClips(recent.map(video => video.id));
    const published: { videoId: string; views?: number; thumbnail?: string }[] = [];
    for (const video of recent) {
      const clip = known.get(video.id);
      if (!clip?.ok) continue;
      const thumbnail = clip.thumbnail || !video.cover ? null : await deps.mirrorCover(video.id, video.cover);
      const fields = { ...(video.plays === null ? {} : { views: video.plays }), ...(thumbnail ? { thumbnail } : {}) };
      if (Object.keys(fields).length) published.push({ videoId: video.id, ...fields });
    }
    if (published.length) await store.updateClips(published);
    // Una leyenda sin texto no se juzga ni se guarda: su autor la puede completar, y leerla de nuevo no cuesta nada.
    const fresh = recent.filter(video => !known.has(video.id) && saysSomething(withoutReplyLabel(video.caption)));
    for (const video of account.judged ? fresh : fresh.slice(0, FIRST_LOOK)) {
      if (video.cover) covers.set(video.id, video.cover);
      pending.push({ account: current, nickname: current.name, video });
    }
  }
  await saveUnread();
  summary.clips = pending.length;

  const waiting = new Set(pending.map(row => row.account.handle));
  const left = new Map<string, number>();
  for (const row of pending) left.set(row.account.handle, (left.get(row.account.handle) ?? 0) + 1);
  const settle = async (account: TiktokAccount): Promise<void> => {
    const { handle, name, bio, judged, accepted, failures, readAt, lastVideoAt } = account;
    const skipped = account.nextReadAt.getTime() > deps.now().getTime();
    await store.saveAccount(handle, { name, bio, judged, accepted, failures, readAt, lastVideoAt, nextReadAt: skipped ? account.nextReadAt : nextRead(account, deps.now()) });
  };
  for (const account of settled.values()) if (!waiting.has(account.handle)) await settle(account);

  const mentioned = new Map<string, string>();
  for (let start = 0; start < pending.length && summary.questions < limits.questions && deps.now().getTime() < deadline; start += JUDGE_BATCH) {
    const rows = pending.slice(start, start + JUDGE_BATCH);
    const batch: ClipToJudge[] = rows.map(({ account, nickname, video }) => ({ videoId: video.id, handle: account.handle, name: nickname, bio: account.bio, caption: video.caption }));
    summary.questions++;
    const verdicts = toVerdicts(await deps.ask({ system: JUDGE_SYSTEM, prompt: judgePrompt(batch), schema: JUDGE_SCHEMA }), batch);
    if (!verdicts) {
      // Dos preguntas sin respuesta: hoy no contesta nadie. Lo que falta espera a la próxima corrida.
      if (++summary.unanswered >= 2) break;
      continue;
    }
    const byId = new Map<string, ClipVerdict>(verdicts.map(verdict => [verdict.videoId, verdict]));
    const clips: TiktokClip[] = [];
    for (const { account, nickname, video } of rows) {
      const verdict = byId.get(video.id);
      if (!verdict) continue;
      const caption = withoutReplyLabel(video.caption);
      const title = titleFromCaption(caption);
      const cover = covers.get(video.id);
      clips.push({
        videoId: video.id,
        handle: account.handle,
        name: nickname,
        title,
        caption: caption.slice(0, 2_200),
        about: verdict.about,
        ok: verdict.ok,
        section: verdict.section,
        reason: verdict.reason,
        method: JUDGE_METHOD,
        thumbnail: verdict.ok && cover ? ((await deps.mirrorCover(video.id, cover)) ?? "") : "",
        publishedAt: new Date(video.createTime * 1000),
        views: video.plays,
        relatedPage: verdict.ok ? ((await deps.relate(verdict.about || title)) ?? null) : null,
        judgedAt: deps.now(),
        goneAt: null,
      });
      account.judged++;
      summary.judged++;
      left.set(account.handle, left.get(account.handle)! - 1);
      if (!verdict.ok) continue;
      account.accepted++;
      summary.accepted++;
      for (const handle of mentionsIn(video.caption)) if (handle !== account.handle.toLowerCase()) mentioned.set(handle, account.handle);
    }
    await store.saveClips(clips);
    for (const handle of new Set(rows.map(row => row.account.handle))) if (!left.get(handle)) await settle(settled.get(handle)!);
  }
  summary.discovered = await store.addAccounts([...mentioned].slice(0, limits.mentions).map(([handle, found]) => ({ handle, origin: "mencion" as const, found })), deps.now());
  return summary;
}

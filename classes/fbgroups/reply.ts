// Answers «busco» posts of the Facebook groups with a link to the directory, filters set to what the
// person asked (sync_fb_groups_reply.ts). Owner's request, 2026-12-12: «si alguien busca alquiler /
// comprar un auto usado compartir el enlace de cambio uruguay pertinente con los filtros de acuerdo
// a lo solicitado», with three decisions of his: only in groups whose rules allow it, at most 10 a
// day, a short and useful text.
//
// The account is the owner's real profile and the backup session of every Marketplace reader, so
// the pace is a person's and every doubt is a skip:
//   - one comment per run, 09–20 h in Uruguay, at least 45–75 min apart, ≤ FB_GROUPS_REPLY_MAX_DAY;
//   - one per group per day, never twice to the same author in 30 days, never twice to a post;
//   - only requests read in the last 48 h whose wording the parser understands (requests.ts);
//   - the group's rules re-read when older than a day; promotion, spam or links banned = no comment;
//   - Facebook refusing a comment pauses the replies 72 h; a wall pauses the session for every reader.
// Every attempt is stored (APP DB `fbgroupreplies`, private) and every comment goes to Telegram.
import type { Browser } from "puppeteer-core";
import { FacebookSessionError } from "../facebook/browser";
import type { FacebookSeat } from "../facebook/instances";
import { COMMENT_FINDER_VERSION, type CommentOptions, type CommentResult, type GroupRules } from "./comment";
import { requestLink } from "./links";
import { uruguayDay } from "./plan";
import { describeRequest, parseRequest, type ParsedRequest } from "./requests";

export const REPLY_INSTANCE = "backup-1";

type Env = Readonly<Record<string, string | undefined>>;

export interface ReplyCandidate {
  postId: string;
  groupIds: string[];
  url: string | null;
  text: string | null;
  authorKey: string | null;
  firstSeen: string;
}

export type ReplyStatus = CommentResult | "rules" | "dry-run";

export interface ReplyRecord {
  postId: string;
  groupId: string;
  authorKey: string | null;
  at: string;
  status: ReplyStatus;
  vertical: ParsedRequest["vertical"];
  link: string;
  text: string;
}

export interface CachedRules extends GroupRules {
  rulesCheckedAt: string | null;
}

export interface ReplyStore {
  candidates: (since: string) => Promise<ReplyCandidate[]>;
  /** Every reply record since `since`, any status. */
  replies: (since: string) => Promise<ReplyRecord[]>;
  /** Whether any record exists for these posts (a post is answered, or skipped, once). */
  repliedPostIds: (postIds: readonly string[]) => Promise<Set<string>>;
  saveReply: (record: ReplyRecord) => Promise<void>;
  groupRules: (groupId: string) => Promise<CachedRules | null>;
  saveGroupRules: (groupId: string, rules: GroupRules, now: Date) => Promise<void>;
  readMeta: () => Promise<{ pausedUntil?: string | null; verifiedAt?: string | null; verifiedFinder?: number | null } | null>;
  saveMeta: (patch: { pausedUntil?: string | null; pauseReason?: string | null; verifiedAt?: string | null; verifiedFinder?: number }) => Promise<void>;
}

export interface ReplyDeps {
  env: Env;
  now: () => Date;
  random: () => number;
  log: (line: string) => void;
  acquireSeat: () => Promise<FacebookSeat | null>;
  connect: (cdpUrl: string) => Promise<Browser>;
  store: ReplyStore;
  readRules: (browser: Browser, groupId: string) => Promise<GroupRules>;
  comment: (browser: Browser, url: string, text: string, marker: string, options: CommentOptions) => Promise<CommentResult>;
  pauseInstance: (instance: FacebookSeat["instance"], hours: number, reason: string) => void;
  notify: (text: string) => Promise<unknown>;
}

export interface ReplyOptions {
  /** Reads the rules and types the comment without sending it; stores nothing. */
  dryRun: boolean;
  /** Ignores the hours and the pace (never the rules, the daily cap or a pause). */
  force?: boolean;
  /** Only this post. */
  postId?: string;
}

export interface ReplySummary {
  candidates: number;
  understood: number;
  rulesRead: number;
  skippedByRules: number;
  status: ReplyStatus | null;
  postId: string | null;
  note: string | null;
}

const HOUR = 3_600_000;
const FIRST_HOUR = 9;
const LAST_HOUR = 20;
const MIN_GAP_MIN = 45;
const EXTRA_GAP_MIN = 30;
const FRESH_HOURS = 48;
const AUTHOR_DAYS = 30;
const RULES_MAX_AGE_HOURS = 24;
const REFUSED_PAUSE_HOURS = 72;
const WALL_PAUSE_HOURS = 24;
/** Rules pages one run may read looking for a group that allows the comment. */
const MAX_RULE_READS = 3;
const SITE = "cambio-uruguay.com";

/**
 * The comment, in the owner's chosen tone (2026-12-12: «útil y breve»), rotated so the account never
 * repeats one text. It says whose site it is: the account is the owner's.
 *
 * The site is named «Cambio Uruguay», never by its domain: Facebook builds the link card from the
 * FIRST link it finds in the comment, and a bare «cambio-uruguay.com» before the filtered link is a
 * link. The first comment (13/12/2026) went out with the home page's card («Dólar hoy…») under a
 * rentals search. `tests/fbgroups/reply.test.ts` keeps any domain out of the text before {link}.
 */
const TEXTS: Readonly<Record<ParsedRequest["vertical"], readonly string[]>> = {
  alquiler: [
    "¡Hola! En Cambio Uruguay juntamos avisos de alquiler de varios portales. Acá tenés {what}: {link}",
    "Hola, por si te sirve: en Cambio Uruguay juntamos avisos de InfoCasas, Mercado Libre, Facebook y otros portales. Estos son {what}: {link}",
    "¡Buenas! Te dejo una búsqueda ya armada de {what}, con avisos de varios portales en un solo lugar: {link}",
  ],
  auto: [
    "¡Hola! En Cambio Uruguay juntamos avisos de autos usados de Mercado Libre, Facebook y automotoras. Acá tenés los {what}: {link}",
    "Hola, por si te sirve: acá están los {what} de varios sitios juntos, con el precio comparado contra autos iguales: {link}",
    "¡Buenas! Te dejo una búsqueda ya armada de {what} en Cambio Uruguay: {link}",
  ],
};

export function replyText(request: ParsedRequest, link: string, variant: number): string {
  const options = TEXTS[request.vertical];
  return options[variant % options.length]!.replace("{what}", describeRequest(request)).replace("{link}", link);
}

const number = (env: Env, name: string, fallback: number): number => {
  const raw = Number(env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

const uyHour = (now: Date): number => new Date(now.getTime() - 3 * HOUR).getUTCHours();

export async function runReplies(deps: ReplyDeps, options: ReplyOptions): Promise<ReplySummary> {
  const { env, store } = deps;
  const now = deps.now();
  const summary: ReplySummary = { candidates: 0, understood: 0, rulesRead: 0, skippedByRules: 0, status: null, postId: null, note: null };
  if (env.FB_GROUPS_REPLY_ENABLED === "0") return { ...summary, note: "apagado (FB_GROUPS_REPLY_ENABLED=0)" };

  const meta = await store.readMeta();
  if (meta?.pausedUntil && Date.parse(meta.pausedUntil) > now.getTime()) return { ...summary, note: `en pausa hasta ${meta.pausedUntil}` };
  if (!options.force && (uyHour(now) < FIRST_HOUR || uyHour(now) > LAST_HOUR)) return { ...summary, note: "fuera de horario" };
  // The first run ever is a rehearsal: it types into a real post's box and does not send. Only a
  // box found and typed into lets the next runs send: a Facebook page that changed never gets a
  // comment written somewhere else in the owner's name.
  // A new way of finding the box (COMMENT_FINDER_VERSION) rehearses again too.
  const rehearsal = !options.dryRun && (!meta?.verifiedAt || meta.verifiedFinder !== COMMENT_FINDER_VERSION);

  const maxDay = number(env, "FB_GROUPS_REPLY_MAX_DAY", 10);
  const recent = await store.replies(new Date(now.getTime() - AUTHOR_DAYS * 24 * HOUR).toISOString());
  const sent = recent.filter(record => record.status === "posted" || record.status === "unconfirmed");
  const today = sent.filter(record => uruguayDay(new Date(record.at)) === uruguayDay(now));
  if (today.length >= maxDay) return { ...summary, note: `tope del día (${maxDay})` };
  const last = sent.reduce<string | null>((max, record) => (!max || record.at > max ? record.at : max), null);
  if (!options.force && last) {
    const gap = (MIN_GAP_MIN + deps.random() * EXTRA_GAP_MIN) * 60_000;
    if (now.getTime() - Date.parse(last) < gap) return { ...summary, note: "espera entre comentarios" };
  }

  const groupsToday = new Set(today.map(record => record.groupId));
  const authors = new Set(sent.map(record => record.authorKey).filter(Boolean) as string[]);
  const since = new Date(now.getTime() - FRESH_HOURS * HOUR).toISOString();
  const all = (await store.candidates(since)).filter(candidate => !options.postId || candidate.postId === options.postId);
  summary.candidates = all.length;
  const answered = await store.repliedPostIds(all.map(candidate => candidate.postId));
  const queue = all
    .filter(candidate => candidate.url && !answered.has(candidate.postId))
    .filter(candidate => !candidate.authorKey || !authors.has(candidate.authorKey))
    .map(candidate => ({ candidate, request: parseRequest(candidate.text ?? ""), groupId: candidate.groupIds.find(id => !groupsToday.has(id)) ?? null }))
    .filter((entry): entry is { candidate: ReplyCandidate; request: ParsedRequest; groupId: string } => !!entry.request && !!entry.groupId)
    .sort((a, b) => (b.candidate.firstSeen > a.candidate.firstSeen ? 1 : b.candidate.firstSeen < a.candidate.firstSeen ? -1 : 0));
  summary.understood = queue.length;
  if (!queue.length) return { ...summary, note: "ningún pedido para responder" };

  const seat = await deps.acquireSeat();
  if (!seat || !seat.instance) return { ...summary, note: `sesión ${REPLY_INSTANCE} no disponible u ocupada` };
  let browser: Browser | null = null;
  try {
    browser = await deps.connect(seat.instance.cdpUrl);
    for (const { candidate, request, groupId } of queue) {
      let rules = await store.groupRules(groupId);
      const stale = !rules?.rulesCheckedAt || now.getTime() - Date.parse(rules.rulesCheckedAt) > RULES_MAX_AGE_HOURS * HOUR;
      if (stale) {
        if (summary.rulesRead >= MAX_RULE_READS) break;
        summary.rulesRead++;
        const read = await deps.readRules(browser, groupId);
        if (!options.dryRun) await store.saveGroupRules(groupId, read, now);
        rules = { ...read, rulesCheckedAt: now.toISOString() };
      }
      const link = requestLink(request);
      const text = replyText(request, link, sent.length);
      if (rules!.promoBanned) {
        summary.skippedByRules++;
        // Stored so the post is not weighed again; the group's rules are re-read for the next one.
        if (!options.dryRun) await store.saveReply({ postId: candidate.postId, groupId, authorKey: candidate.authorKey, at: now.toISOString(), status: "rules", vertical: request.vertical, link, text });
        continue;
      }
      const result = await deps.comment(browser, candidate.url!, text, SITE, { submit: !options.dryRun && !rehearsal, postText: candidate.text });
      summary.status = options.dryRun || rehearsal ? "dry-run" : result;
      summary.postId = candidate.postId;
      deps.log(`[fb-groups-reply] ${JSON.stringify({ postId: candidate.postId, groupId, result, dryRun: options.dryRun, rehearsal, text })}`);
      if (options.dryRun) break;
      if (rehearsal) {
        if (result === "unconfirmed") {
          await store.saveMeta({ verifiedAt: now.toISOString(), verifiedFinder: COMMENT_FINDER_VERSION });
          await deps.notify(`Grupos de Facebook: ensayo de respuesta bien (escribió en el cuadro de comentarios sin enviar). Desde la próxima corrida responde los «busco» de verdad, hasta ${maxDay} por día.`).catch(() => undefined);
          summary.note = "ensayo bien: respuestas habilitadas";
        } else {
          summary.note = `ensayo sin cuadro de comentarios (${result}): sigue sin enviar`;
        }
        break;
      }
      await store.saveReply({ postId: candidate.postId, groupId, authorKey: candidate.authorKey, at: deps.now().toISOString(), status: result, vertical: request.vertical, link, text });
      if (result === "refused") {
        const until = new Date(now.getTime() + REFUSED_PAUSE_HOURS * HOUR).toISOString();
        await store.saveMeta({ pausedUntil: until, pauseReason: `Facebook no dejó comentar en ${groupId}` });
        await deps.notify(`Grupos de Facebook: Facebook no dejó comentar con ${REPLY_INSTANCE} (${candidate.url}). Respuestas en pausa ${REFUSED_PAUSE_HOURS} h.`).catch(() => undefined);
        summary.note = "Facebook no dejó comentar: respuestas en pausa";
      } else if (result === "posted" || result === "unconfirmed") {
        await deps.notify(`Grupos de Facebook: respondí un pedido (${describeRequest(request)})${result === "unconfirmed" ? " (sin confirmar en la página)" : ""}. ${candidate.url}`).catch(() => undefined);
      }
      break;
    }
  } catch (error) {
    if (!(error instanceof FacebookSessionError)) throw error;
    summary.note = `Facebook frenó la sesión: ${error.reason}`;
    deps.pauseInstance(seat.instance, WALL_PAUSE_HOURS, error.reason);
    if (!options.dryRun) await store.saveMeta({ pausedUntil: new Date(now.getTime() + WALL_PAUSE_HOURS * HOUR).toISOString(), pauseReason: error.reason });
    await deps.notify(`Grupos de Facebook: la sesión ${REPLY_INSTANCE} mostró «${error.reason}» al responder. Todos los lectores de esa sesión quedan en pausa ${WALL_PAUSE_HOURS} h.`).catch(() => undefined);
  } finally {
    browser?.disconnect();
    seat.release();
  }
  return summary;
}

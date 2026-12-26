// Preguntas para Claude que contesta la OMEN 15 con el plan del dueño (23–24/12/2026: «tiene todo que
// correr en la OMEN 15, rotando y usando el plan que tenga saldo de los tres»).
//
// Un job del servidor deja la pregunta en Redis; la OMEN 15 la retira por HTTPS, la contesta con
// `claude -p` en la cuenta con más cupo (scripts/claude-worker) y devuelve la respuesta. La conexión sale
// siempre de la OMEN 15: el servidor no la alcanza ni guarda credenciales de Claude.
//
// Nada acá tira ni espera sin límite: sin la OMEN 15, el que pregunta recibe `null` y sigue con el
// proveedor siguiente (classes/llm.ts).
import { createHash } from "crypto";
import { pinnedToGemini } from "../anthropic";
import { RedisCacheService } from "../redis_cache";

export interface WorkQuestion {
  system: string;
  prompt: string;
  schema: unknown;
  /** Un nivel del CLI: el modelo más nuevo de ese nivel. */
  model: "haiku" | "sonnet" | "opus";
  /** `false` si alcanza con lo que lleva la pregunta. Sin decirlo, puede buscar en la web. */
  web?: boolean;
}

export interface WorkAnswer {
  value: unknown;
  /** Las páginas que Claude vio de verdad en esta búsqueda. */
  pages: string[];
  model: string;
}

/** Lo que devuelve la OMEN 15: la respuesta, o por qué no la hay. */
export interface WorkOutcome {
  answer: WorkAnswer | null;
  why?: string;
}

/** Lo poco de Redis que hace falta; en los tests, un mapa. */
export interface WorkRedis {
  get(key: string): Promise<string | null>;
  setex(key: string, seconds: number, value: string): Promise<unknown>;
  lpush(key: string, value: string): Promise<unknown>;
  rpop(key: string): Promise<string | null>;
  lrem(key: string, count: number, value: string): Promise<unknown>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
}

const PENDING = "claude-work:pending";
const BEAT = "claude-work:beat";
const questionKey = (id: string): string => `claude-work:q:${id}`;
const outcomeKey = (id: string): string => `claude-work:a:${id}`;
const countKey = (day: string): string => `claude-work:count:${day}`;

/** La OMEN 15 pregunta cada 5 minutos, y contestando una puede tardar 8. */
const BEAT_SECONDS = 30 * 60;
const QUESTION_SECONDS = 3 * 3600;
/** Una respuesta sirve para repetir la corrida del día sin volver a preguntar. */
const ANSWER_SECONDS = 20 * 3600;
const FAILURE_SECONDS = 10 * 60;
const WAIT_MS = 30 * 60_000;
const POLL_MS = 5_000;
/** Lo que tarda en volver a preguntar una OMEN 15 recién prendida, o después de un deploy de la API. */
const BEAT_WAIT_MS = 6 * 60_000;
/** Un job en bucle no puede gastar el plan que el dueño usa para trabajar. */
export const MAX_QUESTIONS_PER_DAY = 120;
const MAX_FAILURES = 2;
const ID = /^[0-9a-f]{32}$/;

export const questionId = (question: WorkQuestion): string =>
  createHash("sha256")
    .update(JSON.stringify([question.system, question.prompt, question.schema, question.model, ...(question.web === false ? [false] : [])]))
    .digest("hex").slice(0, 32);

// ── El lado de la OMEN 15 (classes/claude_work/routes.ts) ─────────────────────────────────────────

/** La pregunta más vieja que alguien todavía espera. Pedir trabajo es también dar señales de vida. */
export async function takeQuestion(redis: WorkRedis, now = Date.now()): Promise<(WorkQuestion & { id: string }) | null> {
  await redis.setex(BEAT, BEAT_SECONDS, String(now));
  for (let id = await redis.rpop(PENDING); id; id = await redis.rpop(PENDING)) {
    const question = await redis.get(questionKey(id));
    if (question) return { id, ...(JSON.parse(question) as WorkQuestion) };
  }
  return null;
}

/** `false` si nadie hizo esa pregunta. Una respuesta que llega tarde queda para la próxima corrida. */
export async function keepOutcome(redis: WorkRedis, id: unknown, outcome: WorkOutcome): Promise<boolean> {
  if (typeof id !== "string" || !ID.test(id) || !(await redis.get(questionKey(id)))) return false;
  await redis.setex(outcomeKey(id), outcome.answer ? ANSWER_SECONDS : FAILURE_SECONDS, JSON.stringify(outcome));
  return true;
}

// ── El lado del job ──────────────────────────────────────────────────────────────────────────────

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

interface AskOptions {
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
}

/** Deja la pregunta y espera. Tira si no se puede preguntar o si la respuesta fue un error. */
export async function askThrough(redis: WorkRedis, question: WorkQuestion, { now = Date.now, wait = sleep }: AskOptions = {}): Promise<WorkAnswer> {
  const id = questionId(question);
  const outcome = async (): Promise<WorkOutcome | null> => {
    const raw = await redis.get(outcomeKey(id));
    return raw ? (JSON.parse(raw) as WorkOutcome) : null;
  };

  let found = await outcome();
  if (!found) {
    const giveUp = now() + BEAT_WAIT_MS;
    while (!(await redis.get(BEAT))) {
      if (now() >= giveUp) throw new Error("la OMEN 15 no da señales");
      await wait(POLL_MS);
    }
    const day = countKey(new Date(now()).toISOString().slice(0, 10));
    const asked = await redis.incr(day);
    await redis.expire(day, 2 * 86_400);
    if (asked > MAX_QUESTIONS_PER_DAY) throw new Error(`tope de ${MAX_QUESTIONS_PER_DAY} preguntas por día`);
    await redis.setex(questionKey(id), QUESTION_SECONDS, JSON.stringify(question));
    await redis.lpush(PENDING, id);
    const deadline = now() + WAIT_MS;
    while (!found && now() < deadline) {
      await wait(POLL_MS);
      // Una lectura perdida no es una respuesta: la que sigue vuelve a mirar.
      found = await outcome().catch(() => null);
    }
    if (!found) {
      await redis.lrem(PENDING, 0, id);
      throw new Error(`sin respuesta en ${WAIT_MS / 60_000} minutos`);
    }
  }
  if (!found.answer) throw new Error(found.why || "sin respuesta");
  return found.answer;
}

let failures = 0;
let last: Promise<unknown> = Promise.resolve();

/** Los mismos interruptores que la búsqueda paga: ANTHROPIC_GROUNDED y AI_LLM_PROVIDER. */
export const workEnabled = (): boolean => !pinnedToGemini() && process.env.ANTHROPIC_GROUNDED === "1";

/**
 * Una pregunta a la OMEN 15, de a una por proceso. Nunca tira: `null` si está apagada, no contesta o falló.
 * Dos fallas seguidas y no se insiste en toda la corrida: cada una puede costar media hora de espera.
 */
export function askWork(question: WorkQuestion): Promise<WorkAnswer | null> {
  const answer = last.then(async () => {
    if (!workEnabled() || failures >= MAX_FAILURES) return null;
    // Una conexión propia y corta: una abierta dejaría colgado al job que no termina con process.exit.
    const connection = new RedisCacheService();
    try {
      await connection.connect();
      const redis = connection.getClient();
      if (!redis) throw new Error("sin Redis");
      const reply = await askThrough(redis, question);
      failures = 0;
      return reply;
    } catch (error) {
      failures++;
      console.warn(`[claude-work] ${(error as Error).message}`);
      return null;
    } finally {
      await connection.disconnect();
    }
  });
  last = answer;
  return answer;
}

export function __resetWorkForTests(): void {
  failures = 0;
  last = Promise.resolve();
}

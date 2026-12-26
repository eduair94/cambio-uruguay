import { describe, expect, it } from "vitest";
import { askThrough, keepOutcome, MAX_QUESTIONS_PER_DAY, questionId, takeQuestion, type WorkQuestion, type WorkRedis } from "../../classes/claude_work/queue";

const question: WorkQuestion = { system: "Buscás.", prompt: "¿tasa?", schema: { type: "object" }, model: "sonnet" };
const answer = { value: { tasa: 9 }, pages: ["https://x.uy/tasas"], model: "claude-sonnet" };

function fakeRedis(): WorkRedis & { map: Map<string, any> } {
  const map = new Map<string, any>();
  const list = (key: string): string[] => map.get(key) ?? map.set(key, []).get(key);
  return {
    map,
    get: async key => map.get(key) ?? null,
    setex: async (key, _seconds, value) => map.set(key, value),
    lpush: async (key, value) => list(key).unshift(value),
    rpop: async key => list(key).pop() ?? null,
    lrem: async (key, _count, value) => map.set(key, list(key).filter(item => item !== value)),
    incr: async key => map.set(key, (map.get(key) ?? 0) + 1).get(key),
    expire: async () => 1,
  };
}

/** Un reloj que sólo avanza cuando alguien espera, y lo que pasa en cada espera. */
function clock(onWait: () => Promise<unknown> = async () => undefined) {
  let at = Date.parse("2026-12-25T08:47:00Z");
  return {
    now: () => at,
    wait: async (ms: number) => {
      at += ms;
      await onWait();
    },
  };
}

describe("una pregunta para la OMEN 15", () => {
  it("la retira la OMEN 15 y la respuesta vuelve al que preguntó", async () => {
    const redis = fakeRedis();
    expect(await takeQuestion(redis)).toBeNull();
    const work = async () => {
      const taken = await takeQuestion(redis);
      if (taken) expect(await keepOutcome(redis, taken.id, { answer })).toBe(true);
    };
    expect(await askThrough(redis, question, clock(work))).toEqual(answer);
  });

  it("decir que no hace falta buscar en la web llega a la OMEN 15 y es otra pregunta; no decir nada no cambia el número", async () => {
    expect(questionId({ ...question, web: true })).toBe(questionId(question));
    expect(questionId({ ...question, web: false })).not.toBe(questionId(question));
    const redis = fakeRedis();
    let taken: WorkQuestion | null = null;
    const work = async () => {
      const next = await takeQuestion(redis);
      if (next) await keepOutcome(redis, (taken = next).id, { answer });
    };
    await askThrough(redis, { ...question, web: false }, clock(work));
    expect(taken).toMatchObject({ web: false });
  });

  it("sin señales de la OMEN 15 no espera", async () => {
    await expect(askThrough(fakeRedis(), question, clock())).rejects.toThrow("no da señales");
  });

  it("sin respuesta a tiempo se va y saca la pregunta de la cola", async () => {
    const redis = fakeRedis();
    await takeQuestion(redis);
    await expect(askThrough(redis, question, clock())).rejects.toThrow("sin respuesta en 30 minutos");
    expect(await takeQuestion(redis)).toBeNull();
  });

  it("una respuesta que llegó tarde sirve para la corrida siguiente, sin preguntar otra vez", async () => {
    const redis = fakeRedis();
    await takeQuestion(redis);
    let id = "";
    await askThrough(redis, question, clock(async () => (id ||= (await takeQuestion(redis))?.id ?? ""))).catch(() => undefined);
    await keepOutcome(redis, id, { answer });
    expect(await askThrough(redis, question, clock())).toEqual(answer);
  });

  it("una lectura perdida mientras espera no es una falla", async () => {
    const redis = fakeRedis();
    await takeQuestion(redis);
    const get = redis.get;
    let reads = 0;
    redis.get = async key => {
      if (key.includes(":a:") && ++reads === 2) throw new Error("Command timed out");
      return get(key);
    };
    const work = async () => keepOutcome(redis, questionId(question), { answer });
    expect(await askThrough(redis, question, clock(work))).toEqual(answer);
  });

  it("dice por qué no hay respuesta", async () => {
    const redis = fakeRedis();
    await takeQuestion(redis);
    const work = async () => keepOutcome(redis, questionId(question), { answer: null, why: "ninguna cuenta del plan tiene cupo" });
    await expect(askThrough(redis, question, clock(work))).rejects.toThrow("ninguna cuenta del plan tiene cupo");
  });

  it("tiene un tope por día", async () => {
    const redis = fakeRedis();
    await takeQuestion(redis);
    redis.map.set("claude-work:count:2026-12-25", MAX_QUESTIONS_PER_DAY);
    await expect(askThrough(redis, question, clock())).rejects.toThrow("tope");
    expect(await takeQuestion(redis)).toBeNull();
  });

  it("no guarda la respuesta de una pregunta que nadie hizo", async () => {
    const redis = fakeRedis();
    expect(await keepOutcome(redis, "a".repeat(32), { answer })).toBe(false);
    expect(await keepOutcome(redis, "../otra", { answer })).toBe(false);
  });
});

import { describe, expect, it, vi } from "vitest";
import { ClaudePlanLimit } from "../../classes/claude_cli";
import { answerWith, drain, type Account, type WorkerDeps } from "../../classes/claude_work/worker";

const ACCOUNTS: Account[] = [
  { label: "edu", dir: null },
  { label: "shellix", dir: "C:/cuentas/shellix" },
  { label: "aira", dir: "C:/cuentas/aira" },
];
const question = { id: "1", system: "s", prompt: "p", schema: {}, model: "sonnet" as const };
const reply = { text: "", value: { ok: 1 }, model: "claude-sonnet", pages: ["https://x.uy"], listPriceUsd: 0 };

const deps = (over: Partial<WorkerDeps> = {}): WorkerDeps => {
  let at = 0;
  return {
    next: async () => null,
    deliver: vi.fn(async () => undefined),
    pickAccount: async tried => ACCOUNTS.find(({ label }) => !tried.includes(label)) ?? null,
    ask: async () => reply,
    wait: async ms => void (at += ms),
    now: () => at,
    log: () => undefined,
    ...over,
  };
};

describe("el que contesta en la OMEN 15", () => {
  it("si una cuenta se queda sin cupo sigue con la siguiente", async () => {
    const used: string[] = [];
    const ask = async (_question: unknown, { label }: Account) => {
      used.push(label);
      if (label !== "aira") throw new ClaudePlanLimit("You've hit your weekly limit");
      return reply;
    };
    expect(await answerWith(question, deps({ ask }))).toMatchObject({ answer: { value: { ok: 1 }, pages: ["https://x.uy"] } });
    expect(used).toEqual(["edu", "shellix", "aira"]);
  });

  it("una cuenta sin sesión no deja sin respuesta: contesta la siguiente", async () => {
    const ask = async (_question: unknown, { label }: Account) => (label === "edu" ? Promise.reject(new Error("Not logged in")) : reply);
    expect(await answerWith(question, deps({ ask }))).toHaveProperty("answer.value", { ok: 1 });
    const none = async () => Promise.reject(new Error("Not logged in"));
    expect(await answerWith(question, deps({ ask: none }))).toEqual({ answer: null, why: "Not logged in" });
  });

  it("sin cupo en ninguna lo dice, y una pregunta que no termina no gasta otra cuenta", async () => {
    const limit = async () => Promise.reject(new ClaudePlanLimit("limit"));
    expect(await answerWith(question, deps({ ask: limit }))).toEqual({ answer: null, why: "ninguna cuenta del plan tiene cupo" });
    let at = 0;
    const broken = vi.fn(async () => {
      at += 480_000;
      throw new Error("el CLI no contestó en 480 s");
    });
    expect(await answerWith(question, deps({ ask: broken, now: () => at }))).toEqual({ answer: null, why: "el CLI no contestó en 480 s" });
    expect(broken).toHaveBeenCalledTimes(1);
  });

  it("sin preguntas termina sin esperar; después de una, espera un rato por la siguiente", async () => {
    const wait = vi.fn(async () => undefined);
    expect(await drain(deps({ wait }))).toBe(0);
    expect(wait).not.toHaveBeenCalled();

    const queue = [question, null, null, { ...question, id: "2" }];
    const run = deps({ next: async () => queue.shift() ?? null });
    expect(await drain(run)).toBe(2);
    expect(run.deliver).toHaveBeenCalledTimes(2);
  });
});

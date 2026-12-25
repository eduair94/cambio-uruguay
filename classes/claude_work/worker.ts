// El lado de la OMEN 15: retira preguntas, elige la cuenta con más cupo y contesta con el CLI. Los
// efectos (red, cuentas, CLI) entran por `WorkerDeps`; los arma scripts/claude-worker/run.ts.
import { ClaudePlanLimit, type CliReply } from "../claude_cli";
import type { WorkOutcome, WorkQuestion } from "./queue";

export interface Account {
  label: string;
  /** Su carpeta de configuración, o `null` si es la del usuario. */
  dir: string | null;
}

export interface WorkerDeps {
  next: () => Promise<(WorkQuestion & { id: string }) | null>;
  deliver: (id: string, outcome: WorkOutcome) => Promise<void>;
  /** La cuenta del plan con más saldo, sin contar las que ya se probaron; `null` si ninguna tiene. */
  pickAccount: (tried: readonly string[]) => Promise<Account | null>;
  ask: (question: WorkQuestion, account: Account) => Promise<CliReply<unknown> | null>;
  wait: (ms: number) => Promise<void>;
  now: () => number;
  log: (line: string) => void;
}

const POLL_MS = 10_000;
/** Un job pregunta de a una: después de contestar se espera un poco por la siguiente. */
const LINGER_MS = 2 * 60_000;
/** Un error más rápido que esto es de la cuenta (sin sesión, sin servicio); uno más lento, de la pregunta. */
const ACCOUNT_ERROR_MS = 60_000;
/** Menos que el límite de la tarea programada (4 h). */
const MAX_RUN_MS = 3.5 * 3_600_000;

/** Pasa a la cuenta siguiente si la que contestaba no tiene cupo o no anda. */
export async function answerWith(question: WorkQuestion, { pickAccount, ask, now, log }: Pick<WorkerDeps, "pickAccount" | "ask" | "now" | "log">): Promise<WorkOutcome> {
  const tried: string[] = [];
  let why = "ninguna cuenta del plan tiene cupo";
  for (;;) {
    const account = await pickAccount(tried);
    if (!account) return { answer: null, why };
    const start = now();
    try {
      const reply = await ask(question, account);
      if (!reply) return { answer: null, why: "una respuesta fuera del esquema" };
      log(`contestó ${account.label} (${reply.model}, ${reply.pages.length} páginas)`);
      return { answer: { value: reply.value, pages: reply.pages, model: reply.model } };
    } catch (error) {
      log(`${account.label}: ${(error as Error).message}`);
      if (!(error instanceof ClaudePlanLimit)) {
        why = (error as Error).message;
        if (now() - start >= ACCOUNT_ERROR_MS) return { answer: null, why };
      }
      tried.push(account.label);
    }
  }
}

/** Contesta lo que haya y termina: enseguida si no hay nada, o al rato de la última pregunta. */
export async function drain(deps: WorkerDeps): Promise<number> {
  const start = deps.now();
  let answered = 0;
  let lastAt: number | null = null;
  while (deps.now() - start < MAX_RUN_MS) {
    const question = await deps.next();
    if (question) {
      await deps.deliver(question.id, await answerWith(question, deps));
      answered++;
      lastAt = deps.now();
    } else if (lastAt === null || deps.now() - lastAt >= LINGER_MS) {
      break;
    } else {
      await deps.wait(POLL_MS);
    }
  }
  return answered;
}

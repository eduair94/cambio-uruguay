// One run of `currency-feedback-answer`: the pending messages, one by one, each saved as soon as it is
// settled. What the job cannot answer stays untouched for the daily task, which reads the same box.
import type { SendResult } from "./send";
import type { AutoAnswerRecord, PendingMessage, Verdict } from "./types";

export const MAX_PER_RUN = 5;
export const MAX_PER_DAY = 20;
/** pm2 kills a run that is still going at the next tick, 15 minutes later: no message starts after the
 *  first limit, and none takes longer than the second. */
export const START_WITHIN_MS = 6 * 60_000;
export const PER_MESSAGE_MS = 7 * 60_000;

const withinTime = (verdict: Promise<Verdict>): Promise<Verdict> => {
  let timer: NodeJS.Timeout;
  const late = new Promise<Verdict>(resolve => {
    timer = setTimeout(() => resolve({ kind: "retry", reason: "it took too long" }), PER_MESSAGE_MS);
  });
  return Promise.race([verdict, late]).finally(() => clearTimeout(timer));
};

export interface RunDeps {
  now: Date;
  loadPending: (now: Date, limit: number) => Promise<PendingMessage[]>;
  countSent: (since: Date) => Promise<number>;
  answer: (message: PendingMessage) => Promise<Verdict>;
  send: (at: Date, text: string) => Promise<SendResult>;
  save: (message: PendingMessage, record: AutoAnswerRecord) => Promise<void>;
  log: (line: string) => void;
}

export async function answerPending(deps: RunDeps): Promise<{ sent: number; person: number; retry: number }> {
  const totals = { sent: 0, person: 0, retry: 0 };
  const left = MAX_PER_DAY - (await deps.countSent(new Date(deps.now.getTime() - 86_400_000)));
  if (left <= 0) {
    deps.log(`${MAX_PER_DAY} answers in a day: the rest waits`);
    return totals;
  }
  const started = Date.now();
  for (const message of await deps.loadPending(deps.now, Math.min(MAX_PER_RUN, left))) {
    if (Date.now() - started > START_WITHIN_MS) break;
    const verdict = await withinTime(deps.answer(message));
    const record: AutoAnswerRecord = {
      status: verdict.kind === "answer" ? "sent" : verdict.kind,
      reason: verdict.kind === "answer" ? null : verdict.reason,
      basis: null,
      sources: [],
      model: null,
      attempts: message.attempts + 1,
      at: new Date(),
    };
    let unconfirmed = false;
    if (verdict.kind === "answer") {
      const { basis, sources, model, text } = verdict.answer;
      Object.assign(record, { basis, sources, model });
      // On record before it goes out: if this process dies in between, the caps still count it, nobody
      // sends it twice, and the daily task sees whether the route answered.
      await deps.save(message, record);
      const result = await deps.send(message.createdAt, text);
      unconfirmed = result === "unconfirmed";
      if (result !== "sent") record.reason = `the route said ${result}`;
      if (result !== "sent" && !unconfirmed) record.status = result === "retry" ? "retry" : "person";
    }
    await deps.save(message, record);
    totals[record.status] += 1;
    // The message is a person's: the log says what happened, and the reason stays in the record.
    deps.log(`${message.id}: ${record.status}${record.basis ? ` (${record.basis})` : ""}${unconfirmed ? ", unconfirmed: the mail server went silent" : ""}`);
  }
  return totals;
}

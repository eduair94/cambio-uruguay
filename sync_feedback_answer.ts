// Answers the questions of the suggestion box (pm2 `currency-feedback-answer`, every 15 minutes) when the
// site or an official page has the answer. Everything else stays for the daily task. See
// docs/app/BUZON_RESPUESTAS.md.
//
// `--try="<question>"` prints the answer it would give, without a database and without sending anything.
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { gatewayKey } from "./classes/claude_gateway";
import { answerMessage } from "./classes/feedbackanswer/answer";
import { answerPending } from "./classes/feedbackanswer/run";
import { sendReply } from "./classes/feedbackanswer/send";
import { countSent, loadPending, saveRecord } from "./classes/feedbackanswer/store";

const log = (line: string): void => console.log(`[feedback-answer] ${line}`);

async function main(): Promise<void> {
  if (!gatewayKey()) return log("no gateway key: nothing to do");
  const question = process.argv.find(arg => arg.startsWith("--try="))?.slice("--try=".length);
  if (question) return log(JSON.stringify(await answerMessage({ message: question, path: "/" }), null, 2));
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is not set: the messages live in the app's database");
  const totals = await answerPending({
    now: new Date(),
    loadPending,
    countSent,
    answer: message => answerMessage(message),
    send: sendReply,
    save: saveRecord,
    log,
  });
  log(`${totals.sent} answered, ${totals.person} for a person, ${totals.retry} to retry`);
}

main().then(
  () => process.exit(0),
  error => {
    console.error("[feedback-answer]", error);
    process.exit(1);
  }
);

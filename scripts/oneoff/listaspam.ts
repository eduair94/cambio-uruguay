/**
 * listaspam.com por línea de comandos: quién llama y qué le pasó a ese número.
 *
 *   npm run listaspam -- 911820994 59899660996
 *   npm run listaspam -- --json 620395918 | jq
 *   npm run listaspam -- --file numeros.txt --jsonl > salida.jsonl
 *
 * El primer número de cada proceso puede pagar un desafío de Cloudflare (unos
 * 15 s en un Chrome real); después sale por HTTP simple con el jar guardado.
 * Ese Chrome es un Chrome CON ventana en una IP residencial, por defecto el de la
 * OMEN 15 en `http://127.0.0.1:19222` (`LISTASPAM_CDP_URL` para cambiarlo).
 */
import { readFileSync } from "node:fs";
import "dotenv/config";
import { fetchNumbers } from "../../classes/listaspam/fetch";
import { ListaspamReport } from "../../classes/listaspam/types";

const args = process.argv.slice(2);
const asJsonLines = args.includes("--jsonl");
const asJson = args.includes("--json") || asJsonLines;
const positional: string[] = [];
let filePath: string | null = null;
for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === "--file") {
    filePath = args[++index] ?? null;
  } else if (!arg.startsWith("--")) {
    positional.push(arg);
  }
}
const fromFile = filePath ? readFileSync(filePath, "utf8").split(/\r?\n/) : [];
const numbers = [...positional, ...fromFile]
  .map((line) => line.trim())
  .filter(Boolean);

if (!numbers.length) {
  console.error(
    "uso: npm run listaspam -- [--json|--jsonl] [--file numeros.txt] <numero...>",
  );
  process.exit(2);
}

function line(report: ListaspamReport): string {
  const rating = report.ratingLabel
    ? `${report.ratingLabel} (${report.rating}/5)`
    : "sin valoración";
  const verdict = report.notice
    ? `${rating} · ${report.notice.slice(0, 160)}`
    : rating;
  const top = report.comments
    .slice(0, 2)
    .map(
      (comment) =>
        `      · ${comment.callType || "sin tipo"}${comment.owner ? ` — ${comment.owner}` : ""}: ${comment.text.slice(0, 140)}`,
    )
    .join("\n");
  return [
    `${report.phone}  ${report.kind || "tipo desconocido"}${report.carrier ? ` · ${report.carrier}` : ""}  ${report.country || "?"}${report.prefix ? ` / prefijo ${report.prefix}` : ""}`,
    `   ${verdict} · ${report.searches ?? "?"} búsquedas · ${report.reports} denuncias${report.lastSearchAt ? ` · última ${report.lastSearchAt}` : ""}`,
    report.keywords.length
      ? `   palabras: ${report.keywords.map((keyword) => `${keyword.word} (${keyword.count})`).join(", ")}`
      : "",
    report.reportedTypes.length
      ? `   denunciado como: ${report.reportedTypes.map((type) => `${type.type} (${type.count})`).join(", ")}`
      : "",
    top,
  ]
    .filter(Boolean)
    .join("\n");
}

let failures = 0;
const collected: ListaspamReport[] = [];

void fetchNumbers(numbers, (result, phone) => {
  if (result instanceof Error) {
    failures += 1;
    if (asJsonLines)
      console.log(JSON.stringify({ phone, error: result.message }));
    else console.error(`! ${phone}: ${result.message}`);
    return;
  }
  collected.push(result);
  if (asJsonLines) {
    console.log(JSON.stringify(result));
    return;
  }
  if (!asJson) console.log(line(result));
});

let finished = false;
process.on("beforeExit", () => {
  if (finished) return;
  finished = true;
  if (asJson && !asJsonLines)
    console.log(
      JSON.stringify(
        collected.length === 1 ? collected[0] : collected,
        null,
        2,
      ),
    );
  if (failures) process.exitCode = 1;
});

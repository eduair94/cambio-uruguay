/**
 * listaspam.com por línea de comandos: quién llama y qué le pasó a ese número.
 *
 *   npm run listaspam -- 911820994 59899660996
 *   npm run listaspam -- --clearance          (sólo resolver y guardar el pase)
 *   npm run listaspam -- --json 620395918 | jq
 *   npm run listaspam -- --file numeros.txt --jsonl > salida.jsonl
 *
 * Sale por el navegador que tiene el pase, porque el `cf_clearance` está atado al
 * cliente que lo ganó: es un Chrome CON ventana en una IP residencial. Por defecto
 * el de la OMEN 15 en `http://127.0.0.1:19222` (`LISTASPAM_CDP_URL`), alcanzable
 * desde cualquier caja de la tailnet por un túnel; desde acá, sin túnel, es local.
 * `--clearance` paga el desafío una vez y deja el jar en
 * `LISTASPAM_COOKIES_FILE` (por defecto `.scratch/data/listaspam/clearance.json`),
 * que es lo que después saltea el desafío durante 20 minutos.
 */
import { readFileSync } from "node:fs";
import "dotenv/config";
import { closeBrowser, solveInBrowser } from "../../classes/listaspam/browser";
import { clearanceFile } from "../../classes/listaspam/clearance";
import { fetchNumbers, transport } from "../../classes/listaspam/fetch";
import { ListaspamReport } from "../../classes/listaspam/types";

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

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const asJsonLines = args.includes("--jsonl");
  const asJson = args.includes("--json") || asJsonLines;
  const clearanceOnly = args.includes("--clearance");
  const positional: string[] = [];
  let filePath: string | null = null;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--file") filePath = args[++index] ?? null;
    else if (!arg.startsWith("--")) positional.push(arg);
  }
  const fromFile = filePath
    ? readFileSync(filePath, "utf8").split(/\r?\n/)
    : [];
  const numbers = [...positional, ...fromFile]
    .map((item) => item.trim())
    .filter(Boolean);

  if (clearanceOnly) {
    try {
      const title = await solveInBrowser();
      console.error(`pase resuelto (${title}) en ${clearanceFile()}`);
    } catch (error) {
      console.error(`! ${(error as Error).message}`);
      process.exitCode = 1;
    } finally {
      await closeBrowser();
    }
    return;
  }
  if (!numbers.length) {
    console.error(
      "uso: npm run listaspam -- [--clearance] [--json|--jsonl] [--file numeros.txt] <numero...>",
    );
    process.exitCode = 2;
    return;
  }

  let failures = 0;
  const collected: ListaspamReport[] = [];
  if (transport() === "curl") {
    console.error(
      `transporte curl${process.env.LISTASPAM_PROXY ? ` por ${process.env.LISTASPAM_PROXY}` : ""}`,
    );
  }

  await fetchNumbers(numbers, (result, phone) => {
    if (result instanceof Error) {
      failures += 1;
      if (asJsonLines)
        console.log(JSON.stringify({ phone, error: result.message }));
      else console.error(`! ${phone}: ${result.message}`);
      return;
    }
    collected.push(result);
    if (asJsonLines) console.log(JSON.stringify(result));
    else if (!asJson) console.log(line(result));
  });

  if (asJson && !asJsonLines)
    console.log(
      JSON.stringify(
        collected.length === 1 ? collected[0] : collected,
        null,
        2,
      ),
    );
  await closeBrowser();
  if (failures) process.exitCode = 1;
}

void main();

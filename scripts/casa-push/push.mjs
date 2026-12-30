// Baja, desde la conexión de la casa, las páginas que Cloudflare le niega al VPS y las empuja a la
// API (POST /rates/page/<origin>). No interpreta nada: la pizarra la lee el scraper de siempre.
//
// Corre en `servidor` cada 10 minutos (tarea `CasaPush`, ver setup.ps1). CI no lo despliega: un
// cambio acá se copia a mano con scp a C:\Servidor\Proyectos\casa-push\.
//
// Uso: node push.mjs [--dry-run]
// El token de administración sale del .env que ya usa PrexPush (CASA_PUSH_ENV lo cambia).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PAGES = {
  cambio_pando: "https://www.cambiopando.com.uy/",
  // Es JSON y no HTML: viaja igual, como texto.
  fortex: "https://www.fortex.com.uy/api/ex",
};

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = process.env.CASA_PUSH_ENV || path.join(DIR, "..", "prex-casa", "prex-casa.env");
const LOG_FILE = path.join(DIR, "push.log");
const MAX_LOG_BYTES = 1_000_000;
const API = "https://api.cambio-uruguay.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";

const dryRun = process.argv.includes("--dry-run");

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  if (dryRun) return;
  if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > MAX_LOG_BYTES) {
    fs.renameSync(LOG_FILE, `${LOG_FILE}.1`);
  }
  fs.appendFileSync(LOG_FILE, `${line}\n`);
}

function adminToken() {
  const match = /^API_ADMIN_TOKEN=(.*)$/m.exec(fs.readFileSync(ENV_FILE, "utf8"));
  const token = match?.[1].trim().replace(/^['"]|['"]$/g, "");
  if (!token) throw new Error(`falta API_ADMIN_TOKEN en ${ENV_FILE}`);
  return token;
}

async function pushPage(origin, url, token) {
  const page = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html,application/json", "Accept-Language": "es-UY,es;q=0.9" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!page.ok) throw new Error(`la página contestó ${page.status}`);
  const html = await page.text();
  if (dryRun) return `${html.length} caracteres (sin enviar)`;

  const res = await fetch(`${API}/rates/page/${origin}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Admin-Token": token },
    body: JSON.stringify({ html }),
    signal: AbortSignal.timeout(30_000),
  });
  const answer = (await res.text()).slice(0, 200);
  if (!res.ok) throw new Error(`la API contestó ${res.status} ${answer}`);
  return answer;
}

try {
  const token = dryRun ? "" : adminToken();
  for (const [origin, url] of Object.entries(PAGES)) {
    try {
      log(`${origin} ok ${await pushPage(origin, url, token)}`);
    } catch (error) {
      log(`${origin} falló: ${error.message}`);
      process.exitCode = 1;
    }
  }
} catch (error) {
  log(error.message);
  process.exitCode = 1;
}

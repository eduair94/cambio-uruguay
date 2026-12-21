// Decisiones puras del ejecutor diario (runner.mjs). Sin red, sin disco y sin git: se prueban en
// tests/agente_diario/logic.test.ts.

/** Toda rama del ejecutor empieza así. El job `automerge` de deploy.yml usa el MISMO prefijo. */
export const BRANCH_PREFIX = "diaria/";

/** Rutas que el agente no puede tocar: deciden qué se mergea, cómo se despliega y cómo corre él. */
export const PROTECTED_PATHS = [".github/", "scripts/agente-diario/", "scripts/deploy-backend.sh", "app/scripts/deploy.sh", "ecosystem.config.js"];

const FAILED = new Set(["FAILURE", "TIMED_OUT", "STARTUP_FAILURE", "ACTION_REQUIRED"]);
/**
 * El e2e frena el merge a través de «Auto-approve + merge»; su propio rojo no decide nada acá. Desde
 * el 2026-12-05 la suite corre en particiones («E2E build», «E2E shard (k/4)», «E2E (un spec)») que
 * junta el check «Playwright»: ninguna de ellas es una compuerta propia.
 */
const isE2eCheck = (name) => name === "Playwright" || /^E2E /.test(name ?? "");
/** GitHub a veces no lanza el workflow de un PR recién abierto (#567 quedó horas sin un check). */
const NO_CHECKS_MINUTES = 15;

export function failingChecks(checks) {
  return (checks ?? []).filter((c) => !isE2eCheck(c.name) && FAILED.has(c.conclusion)).map((c) => c.name);
}

/**
 * Qué hacer con un PR propio que está abierto.
 *
 * El orden importa: un PR en conflicto no corre checks, así que el conflicto se mira antes que el
 * rojo y que la falta de checks; y un borrador se marca listo antes de esperar nada, porque la
 * compuerta no lo mergea nunca (así se juntaron nueve entre el 22/11 y el 2/12/2026).
 */
export function decide(pr, now = Date.now()) {
  if (pr.state === "MERGED") return { action: "merged" };
  if (pr.state === "CLOSED") return { action: "closed" };
  if (pr.mergeable === "CONFLICTING") return { action: "fix", reason: "conflicto con main" };
  if (pr.isDraft) return { action: "ready" };
  const failing = failingChecks(pr.statusCheckRollup);
  if (failing.length) return { action: "fix", reason: `checks en rojo: ${failing.join(", ")}` };
  const ageMinutes = (now - Date.parse(pr.createdAt)) / 60000;
  if (!(pr.statusCheckRollup ?? []).length && ageMinutes > NO_CHECKS_MINUTES) return { action: "retrigger" };
  return { action: "wait" };
}

export function protectedTouched(files) {
  return files.filter((f) => PROTECTED_PATHS.some((p) => (p.endsWith("/") ? f.startsWith(p) : f === p)));
}

/** El agente deja el PR descripto en un JSON; un campo que falta no puede terminar en un PR vacío. */
export function parsePr(text) {
  const pr = JSON.parse(text.trim());
  if (typeof pr.title !== "string" || !/^(feat|fix|perf|refactor|docs)(\([^)]+\))?: \S/.test(pr.title)) throw new Error("pr.json: `title` no sigue `tipo(área): texto`");
  if (typeof pr.body !== "string" || pr.body.trim().length < 80) throw new Error("pr.json: `body` vacío o demasiado corto");
  const routes = Array.isArray(pr.routes) ? pr.routes.filter((r) => typeof r === "string" && /^\/\S*$/.test(r)) : [];
  const replaces = Array.isArray(pr.replaces) ? pr.replaces.filter((n) => Number.isInteger(n) && n > 0) : [];
  return { title: pr.title.slice(0, 200), body: pr.body, routes, replaces };
}

/** Cortes que se reintentan; un 4xx de GitHub es una respuesta y no entra. */
export const isTransientNetwork = (text) => /timeout|timed out|TLS|connection (?:reset|refused)|no such host|unexpected EOF|HTTP 50[0-4]/i.test(text ?? "");

/** `diaria/2026-12-03-mejora`: una rama por día y modo, así una segunda corrida no abre otra. */
export const branchFor = (mode, day) => `${BRANCH_PREFIX}${day}-${mode}`;

/** Las dos tareas del día. */
export const MODES = ["pagina", "mejora"];

/** Modos sin un final hoy. Un error no es un final, y drenar un PR viejo tampoco es la corrida. */
export function missingModes(history, day) {
  const done = history
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((entry) => entry.day === day && entry.result !== "error" && !entry.drained)
    .map((entry) => entry.mode);
  return MODES.filter((mode) => !done.includes(mode));
}

/** El encargo vencido más viejo de `puntuales/` (`2026-12-10-tributos.md`), o nada. */
export const dueErrand = (files, day) =>
  files
    .filter((file) => /^\d{4}-\d{2}-\d{2}-[\w-]+\.md$/.test(file) && file.slice(0, 10) <= day)
    .sort()
    .at(0);

/** Cómo terminó la verificación de una página contra su fuente oficial (prompt.md, «Pasada de verificación»). */
export const VERIFIED_RESULTS = ["ok", "corregida", "aviso", "sin-fuente"];

/** Lo que el agente anotó de las páginas que verificó hoy. Un archivo roto no frena la entrega: no anota nada. */
export function parseVerified(text, day) {
  let list;
  try {
    list = JSON.parse(text.trim());
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((entry) => typeof entry?.route === "string" && /^\/\S*$/.test(entry.route) && VERIFIED_RESULTS.includes(entry.result))
    .slice(0, 10)
    .map((entry) => ({ day, route: entry.route, result: entry.result, ...(typeof entry.note === "string" && entry.note.trim() && { note: entry.note.trim().slice(0, 300) }) }));
}

/** Una línea por página con su última verificación, la más vieja arriba: lo de arriba es lo que toca mirar. */
export function verifiedDigest(history) {
  const last = new Map();
  for (const entry of history.split("\n").filter(Boolean).map((line) => JSON.parse(line))) last.set(entry.route, entry);
  return [...last.values()]
    .sort((a, b) => a.day.localeCompare(b.day) || a.route.localeCompare(b.route))
    .map((entry) => `${entry.day} ${entry.route} ${entry.result}${entry.note ? ` — ${entry.note}` : ""}`)
    .join("\n");
}

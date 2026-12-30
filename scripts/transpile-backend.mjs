// Traduce el backend a JavaScript archivo por archivo, sin mirar los tipos, y vuelve a usar lo ya
// traducido de los archivos que no cambiaron. Lo corre `deploy-backend.sh` en el servidor.
//
//   node scripts/transpile-backend.mjs --out dist_staging [--reuse dist]
//   node scripts/transpile-backend.mjs --out /tmp/a --compare /tmp/b
//
// Por qué: `tsc` carga el programa entero en cada deploy (193 s el 2026-12-29 en el servidor, con el
// backend creciendo todas las semanas) aunque el merge haya tocado un archivo. Traducir un archivo
// depende sólo de su texto, de las opciones y de la versión de TypeScript, así que acá el costo es el
// del cambio y no el del repositorio.
//
// La garantía no está acá sino en CI: el job `backend-types` compila con `tsc`, traduce con este
// script y exige (`--compare`) el mismo JavaScript. El servidor lo usa sólo para el commit que pasó eso.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import ts from "typescript";

const SELF = fileURLToPath(import.meta.url);
const ROOT = path.dirname(path.dirname(SELF));
const PROJECT = "tsconfig.deploy.json";
const MANIFEST = ".transpile.json";

const sha = (text) => createHash("sha256").update(text).digest("hex");
const posix = (file) => file.split(path.sep).join("/");
const jsName = (file) => file.replace(/\.ts$/, ".js");

function readProject() {
  const { config, error } = ts.readConfigFile(path.join(ROOT, PROJECT), ts.sys.readFile);
  if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
  const project = ts.parseJsonConfigFileContent(config, ts.sys, ROOT, undefined, path.join(ROOT, PROJECT));
  if (project.errors.length) throw new Error(ts.flattenDiagnosticMessageText(project.errors[0].messageText, "\n"));
  return project;
}

/** El archivo que nombra un import relativo, si es uno que hay que emitir (`.ts` o `.json`). */
function resolveLocal(from, specifier) {
  const base = path.resolve(path.dirname(from), specifier);
  const candidates = [base, `${base}.ts`, base.replace(/\.m?js$/, ".ts"), path.join(base, "index.ts")];
  return candidates.find((file) => /\.(ts|json)$/.test(file) && !file.endsWith(".d.ts") && fs.existsSync(file));
}

/** Los archivos del proyecto y los que ellos importan de afuera (`app/utils`, los JSON). */
function collect(fileNames) {
  const sources = new Map();
  const pending = fileNames.filter((file) => !file.endsWith(".d.ts")).map((file) => path.resolve(file));
  while (pending.length) {
    const file = pending.pop();
    const name = posix(path.relative(ROOT, file));
    if (sources.has(name)) continue;
    const text = fs.readFileSync(file, "utf8");
    sources.set(name, text);
    if (file.endsWith(".json")) continue;
    for (const { fileName } of ts.preProcessFile(text, true, true).importedFiles) {
      const target = fileName.startsWith(".") && resolveLocal(file, fileName);
      if (target) pending.push(target);
    }
  }
  return sources;
}

function transpile(name, text, compilerOptions) {
  const out = ts.transpileModule(text, { fileName: name, compilerOptions, reportDiagnostics: true });
  if (out.diagnostics?.length) {
    throw new Error(`${name}: ${ts.flattenDiagnosticMessageText(out.diagnostics[0].messageText, "\n")}`);
  }
  // `transpileModule` no conoce la raíz del proyecto; Sentry busca el archivo por esta ruta.
  const map = { ...JSON.parse(out.sourceMapText), sources: [name] };
  return { js: out.outputText, map: JSON.stringify(map) };
}

function write(out, name, content) {
  const file = path.join(out, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function readManifest(dir, key) {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, MANIFEST), "utf8"));
    return manifest.key === key ? manifest.files : {};
  } catch {
    return {};
  }
}

async function build(out, reuse) {
  const project = readProject();
  const { fileNames } = project;
  // De a un archivo no hay raíz ni carpeta de salida: acá las rutas las pone `write`.
  const options = { ...project.options, rootDir: undefined, outDir: undefined, configFilePath: undefined };
  const sources = collect(fileNames);
  const key = sha([ts.version, JSON.stringify(options), fs.readFileSync(SELF, "utf8")].join("\0"));
  const before = reuse ? readManifest(reuse, key) : {};
  const files = {};
  const changed = [];
  for (const [name, text] of sources) {
    if (name.endsWith(".json")) {
      write(out, name, text);
      continue;
    }
    files[name] = sha(text);
    const js = jsName(name);
    const outputs = [js, `${js}.map`];
    if (before[name] !== files[name] || !outputs.every((file) => fs.existsSync(path.join(reuse, file)))) {
      changed.push(name);
      continue;
    }
    for (const file of outputs) {
      fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
      fs.copyFileSync(path.join(reuse, file), path.join(out, file));
    }
  }
  // Un hilo tarda más en cargar TypeScript que en traducir unos pocos archivos.
  const threads = Math.min(4, availableParallelism(), Math.ceil(changed.length / 100));
  if (threads <= 1) for (const name of changed) emit(out, name, sources.get(name), options);
  else {
    const share = (i) => changed.filter((_, at) => at % threads === i).map((name) => [name, sources.get(name)]);
    await Promise.all(
      Array.from({ length: threads }, (_, i) => {
        const worker = new Worker(SELF, { workerData: { out, options, files: share(i) } });
        return new Promise((resolve, reject) => {
          worker.once("message", resolve);
          worker.once("error", reject);
          worker.once("exit", (code) => reject(new Error(`un hilo terminó con ${code} sin avisar`)));
        });
      })
    );
  }
  // Al final: una traducción cortada no deja un registro que diga que está completa.
  write(out, MANIFEST, JSON.stringify({ key, files }));
  console.log(`transpile-backend: ${changed.length} traducidos, ${Object.keys(files).length - changed.length} sin cambios.`);
}

function emit(out, name, text, options) {
  const { js, map } = transpile(name, text, options);
  write(out, jsName(name), js);
  write(out, `${jsName(name)}.map`, map);
}

function listFiles(dir) {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== MANIFEST)
    .map((entry) => posix(path.relative(dir, path.join(entry.parentPath, entry.name))));
}

/** Sale con 1 si lo traducido no es lo que emite `tsc` con el mismo proyecto. */
function compare(out, reference) {
  const read = (dir, name) => fs.readFileSync(path.join(dir, name), "utf8");
  const mine = new Set(listFiles(out));
  const theirs = new Set(listFiles(reference));
  const problems = [
    ...[...theirs].filter((name) => !mine.has(name)).map((name) => `falta ${name}`),
    ...[...mine].filter((name) => !theirs.has(name)).map((name) => `sobra ${name}`),
  ];
  for (const name of mine) {
    if (!theirs.has(name)) continue;
    const [a, b] = [read(out, name), read(reference, name)];
    const same = name.endsWith(".json") ? JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b)) : a === b;
    if (!same) problems.push(`distinto ${name}`);
  }
  for (const problem of problems.slice(0, 40)) console.error(problem);
  console.log(`transpile-backend: ${mine.size} archivos comparados con tsc, ${problems.length} diferencias.`);
  if (problems.length) process.exitCode = 1;
}

if (isMainThread) {
  const flag = (name) => {
    const at = process.argv.indexOf(`--${name}`);
    return at > 0 ? path.resolve(process.argv[at + 1]) : "";
  };
  const out = flag("out");
  if (!out) throw new Error("Falta --out <carpeta>");
  await build(out, flag("reuse"));
  if (flag("compare")) compare(out, flag("compare"));
} else {
  for (const [name, text] of workerData.files) emit(workerData.out, name, text, workerData.options);
  parentPort.postMessage("done");
}

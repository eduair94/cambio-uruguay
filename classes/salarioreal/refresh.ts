// Lee las planillas del INE (con el lector de `ine-uruguay-mcp`, el mismo del MCP del sitio),
// arma la foto y la guarda sólo si pasa la validación. Cualquier fallo conserva la anterior.
import { buildSalarioReal, type Obs, type SalarioRealSnapshot } from "./build";
import { loadSalarioReal, saveSalarioReal } from "./store";
import { validateSnapshot } from "./validate";

/** Índice de Salario Real · Nivel General, Privado y Público · base julio 2008 = 100. */
export const TABLE_REAL = 6240295;
/** IMS general (no el IMSN), base julio 2008 = 100. */
export const TABLE_NOMINAL = 5834720;
/** IPC total país, índice general y variaciones, base octubre 2022 = 100. */
export const TABLE_IPC = 3662142;

// El paquete es ESM y sólo exporta la condición "import": desde el CommonJS de la raíz hay que
// cargarlo con un import() de verdad (TypeScript convertiría un import() literal en require()).
const esmImport = new Function("s", "return import(s)") as (s: string) => Promise<any>;

const UA = "cambio-uruguay.com salario-real bot (+https://cambio-uruguay.com)";

// Tipos mínimos de lo que se usa del paquete, escritos acá y NO importados: sus .d.ts reexportan el
// SDK de MCP y zod, y con ellos `tsc -p tsconfig.production.json` se quedaba sin memoria (4 GB).
interface CatalogTable {
  Id: number;
  Operacion: number;
  Nombre: string;
  Url: string;
  Pagina: string;
  Estado: "disponible" | "pendiente";
}
interface Catalog {
  operations: Array<{ Id: number; Url: string }>;
  tables: CatalogTable[];
}
interface ParsedTable {
  series: Array<{ nombre: string; observaciones: Array<{ periodo: string; valor: number | string }> }>;
}
interface TableSource {
  get(table: CatalogTable): Promise<ParsedTable>;
}

function seriesNamed(table: ParsedTable, re: RegExp, what: string): Obs[] {
  const s = table.series.find((x) => re.test(x.nombre));
  if (!s) throw new Error(`la planilla no trae la serie ${what} (hay: ${table.series.map((x) => x.nombre).join(" / ")})`);
  return s.observaciones
    .filter((o) => typeof o.valor === "number" || (typeof o.valor === "string" && o.valor.trim() !== ""))
    .map((o) => ({ periodo: o.periodo, valor: Number(o.valor) }));
}

export interface RefreshResult {
  saved: boolean;
  reason?: string;
  snapshot: SalarioRealSnapshot;
}

export async function readSalarioReal(): Promise<SalarioRealSnapshot> {
  const lib = await esmImport("ine-uruguay-mcp");
  const catalog: Catalog = lib.loadCatalog();
  const source: TableSource = lib.httpTableSource({ userAgent: UA, ttlMs: 0 });
  const table = (id: number): CatalogTable => {
    const t = catalog.tables.find((x) => x.Id === id);
    if (!t || t.Estado !== "disponible") throw new Error(`tabla ${id} del INE no disponible en el catálogo`);
    return t;
  };
  const realT = table(TABLE_REAL);
  const nominalT = table(TABLE_NOMINAL);
  const ipcT = table(TABLE_IPC);
  const [real, nominal, ipc] = await Promise.all([source.get(realT), source.get(nominalT), source.get(ipcT)]);
  const opPage = (t: CatalogTable) => catalog.operations.find((o) => o.Id === t.Operacion)?.Url || t.Pagina;
  return buildSalarioReal(
    {
      general: seriesNamed(real, /general/i, "real general"),
      privado: seriesNamed(real, /privad/i, "real privado"),
      publico: seriesNamed(real, /p[uú]blic/i, "real público"),
      nominal: seriesNamed(nominal, /general/i, "IMS general"),
      ipcYoy: seriesNamed(ipc, /^Variaciones - Acum\.\s*12 meses$/i, "IPC interanual"),
    },
    [
      { label: `INE — ${realT.Nombre}`, url: realT.Url, page: opPage(realT) },
      { label: `INE — ${nominalT.Nombre}`, url: nominalT.Url, page: opPage(nominalT) },
      { label: `INE — ${ipcT.Nombre}`, url: ipcT.Url, page: opPage(ipcT) },
    ]
  );
}

export async function refreshSalarioReal({ dryRun = false } = {}): Promise<RefreshResult> {
  const snapshot = await readSalarioReal();
  const stored = await loadSalarioReal();
  const verdict = validateSnapshot(snapshot, stored);
  if (verdict.ok === false) return { saved: false, reason: verdict.reason, snapshot };
  if (!dryRun) await saveSalarioReal(snapshot);
  return { saved: !dryRun, snapshot };
}

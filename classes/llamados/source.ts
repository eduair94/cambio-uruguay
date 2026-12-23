// La API pública de Uruguay Concursa (la misma que usa su portal, sin sesión): la lista de llamados
// abiertos o por abrir y el detalle de cada uno.
import axios from "axios";
import { QUOTAS, type CallSheet, type Quota } from "./types";

const API = "https://www.uruguayconcursa.gub.uy/api-backend";
const USER_AGENT = "Mozilla/5.0 (compatible; CambioUruguayBot/1.0; +https://cambio-uruguay.com)";
const TIMEOUT_MS = 30_000;
const REQUEST_GAP_MS = 400;
const RETRY_WAIT_MS = 5_000;
/** Hoy entran unos 360 en una página; si algún día no alcanza, `readList` lo dice en vez de cortar. */
const PAGE_SIZE = 1_000;
const TEACHING = "Docentes";

export interface ListedCall {
  callId: string;
  teaching: boolean;
}

export interface CallSource {
  readList(): Promise<ListedCall[]>;
  readSheet(callId: string): Promise<CallSheet>;
}

type Raw = Record<string, any>;

const ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", quot: '"', lt: "<", gt: ">", ordm: "º", ordf: "ª", deg: "°", iquest: "¿", iexcl: "¡",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", ndash: "–", mdash: "—",
  ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", bull: "•", middot: "·",
};

/** El texto de un campo del portal: sin etiquetas, con los saltos de línea que separan los puntos. */
export function plainText(raw: unknown): string {
  return String(raw ?? "")
    .replace(/<\s*(br|\/p|\/li|\/div)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-zA-Z]+);/g, (whole, name) => ENTITIES[name] ?? whole)
    .split(/\r?\n/)
    .map(line => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

const isoDay = (raw: unknown): string => {
  const day = String(raw ?? "").slice(0, 10);
  return /^20\d{2}-\d{2}-\d{2}$/.test(day) ? day : "";
};

/** La dirección declarada para postularse, o `null` si no es un sitio web. */
export function applyUrl(raw: unknown): string | null {
  const text = plainText(raw);
  if (!text || /[\s@]/.test(text)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

const QUOTA_FIELD: Record<Quota, string> = {
  afro: "LlaAfro",
  trans: "LlaTrans",
  discapacidad: "LlaDisc",
  violencia: "LlaVicDelVio",
};

const positionsOf = (raw: Raw): number | null => {
  const total = (raw.listaOrganismoCantPuestos ?? []).reduce(
    (sum: number, item: Raw) => sum + (Number(item.LlaOrgCntPue) || 0),
    0
  );
  return total > 0 ? total : null;
};

/** El título sin la coletilla administrativa que el portal les agrega a muchos. */
const titleOf = (raw: unknown): string =>
  plainText(raw)
    .replace(/\s+/g, " ")
    .replace(/\s*[-–]\s*lista de prelaci[oó]n\.?$/i, "")
    .trim();

export function toSheet(raw: Raw): CallSheet {
  // Los llamados de organismos que se postulan por afuera traen el texto en `DatosOO`; los propios del
  // portal, en los campos `Lla*`.
  const own = raw.DatosOO ?? {};
  const first = (...values: unknown[]) => values.map(plainText).find(Boolean) ?? "";
  const applyInPortal = raw.LlaOtrOrg === false || own.LlaOORecPosUC === true;
  return {
    callId: String(raw.LlaId),
    number: plainText(raw.LlaNum),
    title: titleOf(raw.LlaTit),
    organism: plainText(raw.Inciso),
    unit: plainText(raw.UnidadEjecutora),
    taskType: plainText(raw.TipTarDsc),
    opensOn: isoDay(raw.LlaFchApeIns),
    closesOn: isoDay(raw.LlaFchCieIns),
    positions: positionsOf(raw),
    quotas: QUOTAS.filter(quota => raw[QUOTA_FIELD[quota]] === true),
    applyInPortal,
    applyUrl: applyInPortal ? null : applyUrl(own.LlaOOUrlPos),
    applyText: applyInPortal ? "" : first(own.LlaOODirRecPos),
    place: first(raw.LlaLugDes),
    hours: first(raw.LlaCarHor),
    contract: first(raw.LlaTieCon, own.LlaOOPerTimeContrato),
    tasks: plainText(own.LLaOOPerDenFun),
    requirements: [first(own.LLaOOPerReqEsp, raw.LlaReqExc), plainText(own.LlaOOPerComInt)].filter(Boolean).join("\n"),
    payText: first(raw.LlaRet),
    stages: (raw.listaEtapaProceso ?? []).map(plainText).filter(Boolean).join("\n"),
  };
}

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

async function politely<T>(request: () => Promise<{ data: T }>): Promise<T> {
  await sleep(REQUEST_GAP_MS);
  try {
    return (await request()).data;
  } catch {
    await sleep(RETRY_WAIT_MS);
    return (await request()).data;
  }
}

const options = { timeout: TIMEOUT_MS, headers: { "User-Agent": USER_AGENT, Accept: "application/json" } };

export const uruguayConcursa: CallSource = {
  async readList() {
    const data = await politely<Raw>(() =>
      axios.post(
        `${API}/llamados/recientes`,
        { PaginadoFiltrosSDT: { PaginaActual: 1, CntPorPagina: PAGE_SIZE } },
        options
      )
    );
    const rows: Raw[] | undefined = data?.ListaLlamados;
    if (!Array.isArray(rows)) throw new Error("la lista no trae ListaLlamados");
    if (Number(data.cntPaginas) > 1) throw new Error(`la lista ya no entra en una página (${data.cntTotal})`);
    return rows.map(row => ({ callId: String(row.LlaId), teaching: row.TipTarDsc === TEACHING }));
  },
  async readSheet(callId) {
    const data = await politely<Raw>(() =>
      axios.get(`${API}/llamados/get/`, { ...options, params: { Llaid: callId } })
    );
    const raw = data?.ListaLlamados?.[0];
    if (!raw || String(raw.LlaId) !== callId) throw new Error(`el detalle de ${callId} no trae el llamado`);
    const sheet = toSheet(raw);
    if (!sheet.title || !sheet.closesOn) throw new Error(`el detalle de ${callId} no trae título o cierre`);
    return sheet;
  },
};

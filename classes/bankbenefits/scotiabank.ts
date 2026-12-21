// La página de beneficios de Scotiabank Uruguay: UNA página HTML que trae todos los beneficios como
// llamadas `pushBenefit({ ... })` con literales de JavaScript (no JSON). Cada uno declara `desde` y
// `hasta` como fecha ISO y las bases en `legal`, que es donde el banco escribe el tope.
//
// Los literales se LEEN campo por campo con expresiones regulares; nunca se evalúan (ni `eval` ni
// `vm`): es texto de un tercero. robots.txt permite la página (sólo excluye /Scripts/, /Styles/…)
// y se vuelve a consultar en cada corrida.
import axios from "axios";
import { robotsAllows, BOT_UA } from "../bankosbrands/site";
import { readCap } from "./caps";
import type { BenefitSource, OfficialBenefit } from "./types";

export const SCOTIABANK_URL = "https://www.scotiabank.com.uy/Personas/Tarjetas/Beneficios/default";
const TIMEOUT_MS = 45_000;
const MAX_BYTES = 6_000_000;

export interface ScotiabankRecord {
  titulo: string;
  desde: string;
  hasta: string;
  dias: string;
  departamento: string;
  localidad: string;
  legal: string;
}

/** Un campo `nombre: '…'` de un literal; `\'` y `\\` dentro del texto se respetan. */
function stringField(block: string, field: string): string {
  const match = block.match(new RegExp(`(?:^|[\\s,{])${field}\\s*:\\s*'((?:[^'\\\\]|\\\\[\\s\\S])*)'`));
  if (!match) return "";
  return match[1]!.replace(/\\(['"\\/])/g, "$1").replace(/\\n/g, " ").replace(/\\t/g, " ").trim();
}

/** Todos los beneficios de la página, vigentes o no. Sin red: para testear con HTML fijo. */
export function parseScotiabank(html: string): ScotiabankRecord[] {
  const out: ScotiabankRecord[] = [];
  for (const match of String(html || "").matchAll(/pushBenefit\(\s*\{([\s\S]*?)\}\s*\)\s*;/g)) {
    const block = match[1]!;
    const titulo = stringField(block, "titulo");
    if (!titulo) continue;
    out.push({
      titulo,
      desde: stringField(block, "desde"),
      hasta: stringField(block, "hasta"),
      dias: stringField(block, "dias"),
      departamento: stringField(block, "departamento"),
      localidad: stringField(block, "localidad"),
      legal: stringField(block, "legal"),
    });
  }
  return out;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Una fecha de fin más lejana que esto se lee como «sin fecha de fin». */
export const NO_END_AFTER_YEARS = 2;

/**
 * Los beneficios vigentes HOY, en nuestra forma. Un `hasta` a más de dos años no es una fecha de
 * fin: es cómo el banco carga «sin vencimiento» (la página trae «3200-02-28» y «2030-12-18»), y se
 * guarda como tal. «Hasta el 18 de diciembre de 2030» no le avisa nada a nadie.
 */
/** ¿El beneficio rige hoy? Sin `hasta` legible no se sabe si rige: no. */
export function isLiveScotiabankRecord(record: ScotiabankRecord, today: string): boolean {
  if (!ISO_DAY.test(record.hasta) || record.hasta < today) return false;
  return !(ISO_DAY.test(record.desde) && record.desde > today);
}

export function scotiabankBenefits(records: ScotiabankRecord[], today: string): OfficialBenefit[] {
  const far = `${Number(today.slice(0, 4)) + NO_END_AFTER_YEARS}${today.slice(4)}`;
  const out: OfficialBenefit[] = [];
  for (const record of records) {
    if (!isLiveScotiabankRecord(record, today)) continue;
    const reading = readCap(record.legal);
    const days = record.dias.replace(/^custom:/i, "").trim();
    out.push({
      bankId: "scotiabank",
      name: record.titulo,
      from: ISO_DAY.test(record.desde) ? record.desde : null,
      until: record.hasta > far ? null : record.hasta,
      days: days || null,
      cap: reading.cap,
      noCap: reading.noCap,
      place: record.localidad || record.departamento || null,
      sourceUrl: SCOTIABANK_URL,
    });
  }
  return out;
}

async function get(url: string): Promise<string> {
  const response = await axios.get<string>(url, {
    headers: { "user-agent": BOT_UA, accept: "text/html,application/xhtml+xml", "accept-language": "es-UY,es;q=0.9" },
    timeout: TIMEOUT_MS,
    maxContentLength: MAX_BYTES,
    responseType: "text",
    transformResponse: (body) => body,
    validateStatus: (status) => status >= 200 && status < 500,
  });
  if (response.status !== 200) throw new Error(`HTTP ${response.status} en ${url}`);
  return String(response.data || "");
}

/**
 * Baja y lee la página, respetando robots.txt (consultado en cada corrida). La usan este lector
 * (tope y vigencia) y el contraste de locales de Tengui (`classes/kingui/official/scotiabank.ts`).
 */
export async function fetchScotiabankRecords(): Promise<ScotiabankRecord[]> {
  const target = new URL(SCOTIABANK_URL);
  let robots = "";
  try {
    robots = await get(`${target.origin}/robots.txt`);
  } catch (error: any) {
    // Un robots que no existe (4xx) no prohíbe nada; uno que no contesta, no sabemos qué dice.
    if (!/HTTP 4\d\d/.test(String(error?.message || ""))) throw new Error(`robots.txt no contestó: ${error?.message || error}`);
  }
  if (!robotsAllows(robots, target.pathname)) throw new Error("robots.txt ya no permite la página de beneficios");
  return parseScotiabank(await get(SCOTIABANK_URL));
}

export const scotiabankSource: BenefitSource = {
  bankId: "scotiabank",
  url: SCOTIABANK_URL,
  // Medido 18/12/2026: 470 beneficios en la página, 272 vigentes.
  minLive: 80,
  async load(today) {
    return scotiabankBenefits(await fetchScotiabankRecords(), today);
  },
};

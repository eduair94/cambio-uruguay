import axios from "axios";
import { CambioObj } from "../../interfaces/Cambio";

/**
 * Lo que comparten los lectores de pizarra en HTML de las casas que se sumaron desde el registro
 * del BCU (11/12/2026: Iberia, Delta, Monex, Nixus, Brimar, Bacacay, VAL). Cada una tiene su propio
 * markup —tabla, lista, artículo de Joomla— y eso queda en su archivo; acá vive lo que, copiado
 * siete veces, se habría arreglado una sola.
 */

export interface BoardCell {
  label: string;
  buy: string;
  sell: string;
}

export type BoardConversions = Record<string, { code: string; type: string }>;

/**
 * Baja la página como bytes y la decodifica por lo que ES, no por lo que declara: Bacacay manda
 * `charset=iso-8859-1` en la cabecera y el cuerpo en UTF-8, y leído como Latin-1 «Dólar» llega
 * como «DÃ³lar» y no coincide con ninguna etiqueta. UTF-8 estricto primero; si no es UTF-8
 * válido, Latin-1.
 *
 * `no-cache` porque la caché del servidor de Bacacay guarda una copia por `Accept-Encoding`: el
 * 23/12/2026 la copia que recibe axios tenía el dólar a 40,30 y la que recibe un navegador a 40,10,
 * en el mismo segundo y en la misma URL. Con la cabecera, la respuesta es la página de ahora.
 */
export async function fetchBoardHtml(url: string): Promise<string> {
  const res = await axios.get<ArrayBuffer>(url, {
    responseType: "arraybuffer",
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; CambioUruguayBot/1.0; +https://cambio-uruguay.com)",
      "Cache-Control": "no-cache",
      Pragma: "no-cache",
    },
  });
  return decodeHtml(Buffer.from(res.data));
}

export function decodeHtml(bytes: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return bytes.toString("latin1");
  }
}

/** Mayúsculas, sin tildes y con un solo espacio: «Dólar  americano» → «DOLAR AMERICANO». */
export function normLabel(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/**
 * Celdas → filas de cotización.
 *
 * La etiqueta tiene que coincidir ENTERA con una del mapa (después de `normLabel`), nunca por
 * contener una palabra: Bacacay y Delta publican al lado paridades contra el dólar («Peso
 * Argentino» 1.500/1.750 por dólar) y un «contiene ARGENTINO» las publicaría como pesos
 * uruguayos. Por la misma razón gana la primera fila de cada moneda.
 *
 * Cero filas con la página en 200 quiere decir que el markup cambió: se lanza, para que /estado
 * lo pinte como error y no como una casa que hoy no cotiza (el criterio de `nonica.ts`).
 */
export function boardRows(
  origin: string,
  cells: BoardCell[],
  conversions: BoardConversions,
  fixMoney: (value: string) => number,
): CambioObj[] {
  const byLabel = new Map(Object.entries(conversions).map(([k, v]) => [normLabel(k), v]));
  const rows: CambioObj[] = [];
  const seen = new Set<string>();
  for (const cell of cells) {
    const target = byLabel.get(normLabel(cell.label));
    if (!target) continue;
    const id = `${target.code}|${target.type}`;
    if (seen.has(id)) continue;
    const buy = fixMoney(cell.buy.trim());
    const sell = fixMoney(cell.sell.trim());
    if (!(buy > 0 && sell > 0)) continue;
    seen.add(id);
    rows.push({ code: target.code, type: target.type, name: cell.label.replace(/\s+/g, " ").trim(), buy, sell });
  }
  if (rows.length === 0) {
    throw new Error(`${origin}: la página respondió pero no trajo ninguna fila de cotización`);
  }
  return rows;
}

// Las tablas de los PDF del MSP. Cada edición es una planilla exportada distinta (girada o no, con las
// celdas a la izquierda o centradas), así que se lee por POSICIÓN y no por orden del texto: las columnas
// salen de los encabezados y las filas de la columna «Departamento», que toda fila trae en un renglón.
import type { ListedHome } from "./types";
import { departmentNamed, orNull, phonesOf, tidyName } from "./text";

/** Un trozo de texto con su lugar en la página ya enderezada: `x` hacia la derecha, `y` hacia abajo. */
export interface PdfCell {
  text: string;
  x: number;
  width: number;
  y: number;
}

const COLUMNS = {
  department: /^departamento/i,
  locality: /^localidad/i,
  name: /^nombre/i,
  address: /^direcci/i,
  phone: /^(tel[eé]fono|contacto)/i,
  email: /^correo/i,
  director: /^director/i,
  places: /^plazas/i,
} as const;
type Column = keyof typeof COLUMNS;

/** Las páginas del PDF como celdas. Una planilla apaisada viene girada: su «y» es la x del papel. */
export async function pdfCells(data: Uint8Array): Promise<PdfCell[][]> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(data);
  const pages: PdfCell[][] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const { items } = await (await pdf.getPage(number)).getTextContent();
    pages.push(
      items.flatMap(item => {
        if (!("str" in item) || !item.str.trim()) return [];
        const [scale, , , , tx, ty] = item.transform as number[];
        const rotated = Math.abs(scale) < 0.01;
        return [{ text: item.str.trim(), x: rotated ? ty : tx, width: item.width, y: rotated ? tx : -ty }];
      })
    );
  }
  return pages;
}

/**
 * Las filas de una lista de habilitados, o `null` si no se puede leer entera: falta la columna del
 * departamento, o una celda de esa columna no es un departamento y su fila se pegaría a la de al lado.
 */
export function licensedRows(pages: readonly PdfCell[][]): ListedHome[] | null {
  const heads = new Map<Column, PdfCell>();
  for (const cell of pages[0] ?? []) {
    for (const column of Object.keys(COLUMNS) as Column[]) {
      if (!heads.has(column) && COLUMNS[column].test(cell.text)) heads.set(column, cell);
    }
  }
  if (!["department", "name", "address", "places"].every(column => heads.has(column as Column))) return null;
  const headLine = Math.max(...[...heads.values()].map(cell => cell.y));

  const columnOf = (cell: PdfCell): Column | null => {
    let best: Column | null = null;
    let distance = 30;
    for (const [column, head] of heads) {
      const gap = Math.min(Math.abs(cell.x - head.x), Math.abs(cell.x + cell.width / 2 - head.x - head.width / 2));
      if (gap < distance) [best, distance] = [column, gap];
    }
    return best;
  };

  const homes: ListedHome[] = [];
  let unread = false;
  pages.forEach((page, index) => {
    const cells = page
      // «Plazas habilitadas» ocupa dos renglones en alguna edición: el segundo queda debajo del encabezado.
      .filter(cell => (index > 0 || cell.y > headLine + 1) && !/^habilitadas$/i.test(cell.text))
      .map(cell => ({ ...cell, column: columnOf(cell) }));
    const inDepartment = cells.filter(cell => cell.column === "department" && !COLUMNS.department.test(cell.text));
    const anchors = inDepartment.filter(cell => departmentNamed(cell.text));
    unread ||= anchors.length < inDepartment.length;
    const rows = anchors.map(anchor => ({ anchor, text: {} as Partial<Record<Column, string>> }));
    for (const cell of cells.sort((a, b) => a.y - b.y || a.x - b.x)) {
      if (!cell.column || !rows.length) continue;
      const row = rows.reduce((near, next) => (Math.abs(next.anchor.y - cell.y) < Math.abs(near.anchor.y - cell.y) ? next : near));
      row.text[cell.column] = [row.text[cell.column], cell.text].filter(Boolean).join(" ");
    }
    for (const { text } of rows) {
      const department = departmentNamed(text.department ?? "");
      const name = orNull(text.name);
      if (!department || !name) continue;
      // Una celda angosta sale pegada a la de al lado: «Arq. Horacio Acosta y Lara 7286 18» son 18 plazas.
      const glued = text.places ? null : /^(.*\d) (\d{1,3})$/.exec(text.address ?? "");
      const places = Number(text.places ?? glued?.[2]);
      homes.push({
        name: tidyName(name),
        department,
        locality: orNull(text.locality),
        address: orNull(glued?.[1] ?? text.address),
        phones: phonesOf(text.phone ?? null),
        places: places > 0 ? places : null,
        year: null,
      });
    }
  });
  return unread ? null : homes;
}

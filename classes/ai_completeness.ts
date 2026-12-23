// ¿La respuesta del modelo quedó cortada? El proveedor contesta `finish_reason: "stop"` también cuando
// corta el texto, así que hay que mirar la estructura del markdown.
//
// Un falso positivo acá es caro: `getInsight()` vuelve a pedir la respuesta entera, le agrega al lector
// el aviso "fue truncada" y no la guarda en el caché, así que el próximo pedido repite todo. Medido el
// 23/12/2026: pasaba con 9 de cada 10 respuestas, todas completas, porque una negrita ya cerrada, una
// tabla terminada o un último ítem numerado contaban como corte. Por eso sólo cuenta como corte lo que
// un texto terminado no puede tener.

export interface CompletenessCheck {
  incomplete: boolean;
  /** Vacío cuando la respuesta está completa. */
  reason: string;
}

const COMPLETE: CompletenessCheck = { incomplete: false, reason: "" };
const cut = (reason: string): CompletenessCheck => ({ incomplete: true, reason });

const HORIZONTAL_RULE = /^(?:-{3,}|\*{3,}|_{3,})$/;
const TABLE_SEPARATOR = /^\|[-:|\s]*$/;

/**
 * Una línea que termina en una de estas palabras (es, en, pt) quedó a mitad de frase. Junto con el
 * paréntesis sin cerrar son las dos señales de corte en prosa sin falsos positivos: 0 en las 32.522
 * líneas de las últimas 2.000 respuestas guardadas. "Termina sin punto" no sirve: las listas de casas
 * y de departamentos terminan así.
 */
const DANGLING_WORD =
  /(?:^|\s)(?:de|del|la|el|los|las|en|y|o|a|con|por|para|que|un|una|al|se|su|the|of|and|to|in|for|with|e|ou|do|da|em|com)$/i;

const cellCount = (row: string): number => row.replace(/^\||\|$/g, "").split("|").length;

/** `rows` = las líneas de la tabla con la que termina el texto, ya sin espacios alrededor. */
function checkTrailingTable(rows: string[]): CompletenessCheck {
  const last = rows[rows.length - 1];
  const onlyHeader = rows.length === 1 && last.endsWith("|");
  if (onlyHeader || (rows.length <= 2 && TABLE_SEPARATOR.test(last))) return cut("incomplete_table_header");
  if (!last.endsWith("|") || cellCount(last) < cellCount(rows[0])) return cut("incomplete_table_row");
  return COMPLETE;
}

export function detectIncompleteContent(content: string): CompletenessCheck {
  if (!content || content.length < 20) return cut("content_too_short");
  if ((content.match(/```/g) || []).length % 2 !== 0) return cut("unclosed_code_block");

  const lines = content.split("\n").map((line) => line.trim());
  // Una regla horizontal al final separa secciones: el texto anterior es el que hay que juzgar.
  while (lines.length > 1 && (!lines[lines.length - 1] || HORIZONTAL_RULE.test(lines[lines.length - 1]))) lines.pop();
  const last = lines[lines.length - 1];

  if (last.startsWith("|")) {
    let start = lines.length - 1;
    while (start > 0 && lines[start - 1].startsWith("|")) start--;
    return checkTrailingTable(lines.slice(start));
  }

  if (/^\d+[.)]$/.test(last)) return cut("incomplete_numbered_list");

  const openBold = (last.match(/\*\*/g) || []).length % 2 !== 0;
  const openParenthesis = last.lastIndexOf("(") > last.lastIndexOf(")");
  const endsMidSentence = openBold || openParenthesis || DANGLING_WORD.test(last) || /[,:\-–—]$/.test(last);
  if (endsMidSentence && content.trim().length > 50) return cut("content_ends_abruptly");

  return COMPLETE;
}

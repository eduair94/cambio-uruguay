import { describe, expect, it } from "vitest";
import { detectIncompleteContent } from "../classes/ai_completeness";

const INTRO = "## Resumen del mercado\n\nEl dólar está estable y el spread promedio es de 2,20 pesos.\n\n";
const TABLE = "| Divisa | Compra | Venta |\n|--------|:------:|------:|\n| USD | 40,30 | 42,50 |\n";

describe("respuestas completas que el detector marcaba como cortadas (medido 23/12/2026: 9 de cada 10)", () => {
  // Los finales son de respuestas reales de producción.
  const complete: Record<string, string> = {
    "última línea con una negrita YA cerrada":
      INTRO + "* **Conclusión:** El mercado se consolida en un rango de compra 40.20-40.30 y venta 42.50-43.00.",
    "último ítem con medalla y negrita": INTRO + "* 🏆 **Prex:** 41.86 (Billete)\n* 🥉 **BROU:** 42.00 (Ebrou)",
    "lista de casas sin punto final": INTRO + "* **Montevideo**: Fortex, Cambio Argentino, Cambio Federal",
    "último ítem numerado con contenido":
      INTRO + "1. **USD:** Prioriza el método EBROU.\n2. **Evita:** Operaciones con casas que no especifican el método de pago.",
    "último ítem numerado sin negrita": INTRO + "1. Compará tres casas.\n2. Pedí el comprobante.",
    "termina en una tabla completa": INTRO + TABLE + "| EUR | 45,10 | 50,20 |",
    "tabla cuya última celda es un guion": INTRO + TABLE + "| ARS | 0,02 | - |",
    "dos tablas separadas por una línea en blanco": INTRO + TABLE + "\n| Divisa | Mejor |\n|---|---|\n| USD | Prex |",
    "termina en una regla horizontal": INTRO + "Conviene comparar antes de cambiar.\n\n---",
    "varias negritas cerradas en la última línea": INTRO + "Comprá en **Prex** (41,86) o en **Fortex** (41,90).",
  };
  for (const [name, content] of Object.entries(complete)) {
    it(name, () => expect(detectIncompleteContent(content)).toEqual({ incomplete: false, reason: "" }));
  }
});

describe("cortes de verdad: se siguen viendo", () => {
  const cut: Array<[string, string, string]> = [
    ["vacío", "", "content_too_short"],
    ["separador de tabla a medias", "### Mejores oportunidades\n| Divisa | Acción | Casa | Precio |\n|---", "incomplete_table_header"],
    ["tabla con encabezado y separador, sin filas", INTRO + "| Divisa | Compra |\n|---|---|", "incomplete_table_header"],
    ["tabla con el encabezado solo", INTRO + "| Divisa | Compra | Venta |", "incomplete_table_header"],
    ["fila sin cerrar", INTRO + TABLE + "| EUR | 45,1", "incomplete_table_row"],
    ["fila cortada justo después de una barra", INTRO + TABLE + "| EUR |", "incomplete_table_row"],
    ["bloque de código sin cerrar", INTRO + "```\nUSD 40,30", "unclosed_code_block"],
    ["negrita sin cerrar", INTRO + "* **Conclus", "content_ends_abruptly"],
    ["segunda negrita sin cerrar", INTRO + "Comprá en **Prex** o en **Fort", "content_ends_abruptly"],
    ["termina en coma", INTRO + "Las mejores casas son Prex,", "content_ends_abruptly"],
    ["termina en dos puntos", INTRO + "Las mejores casas son:", "content_ends_abruptly"],
    ["paréntesis sin cerrar", INTRO + "La mejor es Prex (Venta: $ 41,86", "content_ends_abruptly"],
    ["termina en una preposición", INTRO + "Conviene comparar antes de", "content_ends_abruptly"],
    ["número de ítem sin contenido", INTRO + "1. Compará tres casas.\n2.", "incomplete_numbered_list"],
  ];
  for (const [name, content, reason] of cut) {
    it(name, () => expect(detectIncompleteContent(content)).toEqual({ incomplete: true, reason }));
  }
});

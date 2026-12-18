// La moneda de un aviso de Facebook Marketplace. La tarjeta dice «UYU» salvo que el vendedor haya
// elegido dólares, y muchos escriben el monto en dólares igual («PC Gamer Ryzen 5 5600 | RTX 4060
// 8GB | 8GB RAM | SSD 1TB NVMe — $ 950», 23/11/2026; «Bicicleta eléctrica trinx. Dólares 150» a
// «$ 150», 5/12/2026). Dos caminos, en este orden:
//
//  1. El texto lo DICE: «(USD)», «US$ 1.350», «u$s 950», «950 dólares», «10mil dolares» con el
//     mismo número que la tarjeta. Es un dato del aviso, no una deducción: `inferred: false`.
//  2. Sólo cierra en dólares: en pesos el precio sería menos de un quinto de lo que vale lo mismo
//     en otro lado, y en dólares cae entre 0,3 y 2,5 veces eso (o hasta el doble de su techo, si
//     quien llama lo conoce). Se marca `inferred: true`, y quien lo usa decide: computadoras lo deja
//     fuera de todo veredicto y de toda comparación (la regla de autos y alquileres); equipar y
//     movilidad no lo publican (classes/retail/fbCurrency.ts).
//
// Lo usan computadoras (classes/computadoras/catalog.ts) y el lector de retail.

/** Minúsculas, sin acentos, y sólo letras, números, `.`, `,` y `$`: lo que mira la búsqueda de dólares. */
function flat(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.,$\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const USD_WORD = "(?:u\\$s|us\\$|u\\$d|usd|dolares|dls|dolar)";
const PLAIN = "(\\d{1,3}(?:[.,]\\d{3})*|\\d+)";
// «Precio: 10mil dolares» en una tarjeta de «$ 10.000» (una PC con RTX 5080, 18/12/2026): el vendedor
// escribe los miles con la palabra. «10 millones» no entra: «mil» tiene que terminar ahí. La «k» tampoco:
// en este rubro «4k» es una resolución de pantalla.
const SCALED = "(\\d+(?:[.,]\\d{1,2})?)\\s*mil\\b";
const USD_AMOUNT = new RegExp(`${USD_WORD}\\s*:?\\s*(?:${SCALED}|${PLAIN}(?![0-9]))|(?<![0-9.,])(?:${SCALED}|${PLAIN})\\s*${USD_WORD}`, "g");

/** El texto declara dólares para ese monto. */
export function textSaysUsd(text: string, amount: number): boolean {
  const t = flat(text);
  // «(USD) NOTEBOOK GAMER…»: los paréntesis no sobreviven a `flat`, la palabra sí, al principio.
  if (/(?:^|\s)(?:usd|u\$s|us\$|u\$d)(?:\s|$)/.test(t.slice(0, 40)) || /\bprecio\s*en\s*(?:usd|dolares|u\$s)\b/.test(t)) return true;
  for (const match of t.matchAll(USD_AMOUNT)) {
    // Con «mil» el número puede traer decimales («2,5 mil»); sin él, el punto o la coma son de miles.
    const scaled = match[1] ?? match[3];
    const value = scaled ? Number(scaled.replace(",", ".")) * 1_000 : Number(String(match[2] ?? match[4]).replace(/[.,](?=\d{3}\b)/g, ""));
    if (Number.isFinite(value) && value > 0 && Math.abs(value - amount) <= Math.max(1, amount * 0.01)) return true;
  }
  return false;
}

/** Nadie escribe en dólares un monto más grande que éste, salvo que quien llama diga otra cosa. */
export const INFER_MAX_AMOUNT = 6_000;
/** En pesos, por debajo de esta parte de su referencia el número no es un precio de eso. */
export const PESOS_IMPOSSIBLE_SHARE = 0.2;

export interface CurrencyRead {
  currency: "UYU" | "USD";
  inferred: boolean;
}

export function readCurrency(input: {
  amount: number;
  currency: "UYU" | "USD";
  text: string;
  /** Lo que vale lo mismo en otro lado (sus piezas, sus iguales, la categoría), en dólares; null sin referencia. */
  referenceUsd: number | null;
  usdUyu: number;
  /**
   * Lo más que se pide por algo así (sus piezas nuevas, los más caros de su nivel), en dólares. La
   * referencia suele quedarse corta —piezas sin precio, iguales más modestos—, y con sólo 2,5 veces
   * eso un precio real en dólares quedaba «demasiado caro» y se leía en pesos.
   */
  ceilingUsd?: number | null;
  /** Hasta qué monto de la tarjeta se deduce; por defecto {@link INFER_MAX_AMOUNT}. */
  maxAmount?: number;
}): CurrencyRead {
  if (input.currency === "USD") return { currency: "USD", inferred: false };
  if (input.amount < 20_000 && textSaysUsd(input.text, input.amount)) return { currency: "USD", inferred: false };
  const reference = input.referenceUsd;
  if (!reference || reference < 150 || !(input.usdUyu > 0)) return { currency: "UYU", inferred: false };
  const asPesos = input.amount / input.usdUyu;
  const top = Math.max(reference * 2.5, (input.ceilingUsd ?? 0) * 2);
  if (input.amount <= (input.maxAmount ?? INFER_MAX_AMOUNT) && asPesos < reference * PESOS_IMPOSSIBLE_SHARE && input.amount >= reference * 0.3 && input.amount <= top) {
    return { currency: "USD", inferred: true };
  }
  return { currency: "UYU", inferred: false };
}

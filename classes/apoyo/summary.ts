// La prueba `apoyo` (docs/app/APOYO_BLOQUEADOR.md): qué hace quien usa un bloqueador cuando ve el aviso
// y cuál de los dos caminos conviene dejar. La imprime `npm run agent_plan` para el ejecutor diario.
//
// Puro: `load.ts` cuenta y esto decide. Sólo conteos, nunca un monto.

export type Arm = "a" | "b";
export const APOYO_STEPS = [
  "revisado",
  "bloquea",
  "visto",
  "permitir",
  "permitido",
  "apoyar",
  "cerrar",
  "oferta",
  "tarjeta",
  "tarjeta-falla",
] as const;
export type Step = (typeof APOYO_STEPS)[number];

export interface ArmCounts {
  steps: Record<Step, number>;
  /** Pagos iniciados y personas que terminaron pagando, por el brazo guardado en la orden. */
  orders: number;
  paid: number;
}

export interface ApoyoSnapshot {
  /** Día de Uruguay de la lectura, `AAAA-MM-DD`. */
  today: string;
  test: { startsOn: string; endsOn: string };
  arms: Record<Arm, ArmCounts>;
}

/** Avisos vistos por brazo para decidir antes del cierre. Se mira UNA vez, al llegar: mirar todos los días y cortar cuando gusta da ganadores falsos. */
export const MIN_SHOWN = 500;
/** Con menos pagos que esto entre los dos brazos, los pagos no dicen nada y se miran los pasos de antes. */
export const MIN_PAID = 10;

/** z de la diferencia de dos proporciones, b contra a. 0 si falta base. */
export function zScore(xa: number, na: number, xb: number, nb: number): number {
  if (!na || !nb) return 0;
  const pooled = (xa + xb) / (na + nb);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / na + 1 / nb));
  return se > 0 ? (xb / nb - xa / na) / se : 0;
}

/** Dos medidas a la vez: el umbral de 95 % se reparte entre las dos (Bonferroni). */
const Z_ONE = 1.96;
const Z_TWO = 2.24;

export type Verdict = "esperar" | "a" | "b" | "sin diferencia";

export function apoyoVerdict(s: ApoyoSnapshot): { verdict: Verdict; why: string } {
  const { a, b } = s.arms;
  const enough = Math.min(a.steps.visto, b.steps.visto) >= MIN_SHOWN;
  const closed = s.today > s.test.endsOn;
  if (!enough && !closed) {
    return { verdict: "esperar", why: `faltan avisos vistos (${MIN_SHOWN} por brazo) o que cierre el ${s.test.endsOn}` };
  }
  const paidZ = zScore(a.paid, a.steps.visto, b.paid, b.steps.visto);
  if (a.paid + b.paid >= MIN_PAID && Math.abs(paidZ) >= Z_ONE) {
    return { verdict: paidZ > 0 ? "b" : "a", why: "gana en pagos por aviso visto" };
  }
  // Sin pagos suficientes: volver a ver los anuncios y abrir la oferta son las dos salidas que sirven.
  const allowed = zScore(a.steps.permitido, a.steps.visto, b.steps.permitido, b.steps.visto);
  const support = zScore(a.steps.apoyar, a.steps.visto, b.steps.apoyar, b.steps.visto);
  const wins = (sign: 1 | -1) =>
    Math.max(allowed * sign, support * sign) >= Z_TWO && Math.min(allowed * sign, support * sign) > -Z_TWO;
  if (wins(1)) return { verdict: "b", why: "gana en una de las dos salidas y no pierde en la otra" };
  if (wins(-1)) return { verdict: "a", why: "gana en una de las dos salidas y no pierde en la otra" };
  return { verdict: "sin diferencia", why: "ningún brazo se separa del otro más allá del azar" };
}

const rate = (part: number, whole: number): string => (whole > 0 ? `${((part / whole) * 100).toFixed(1)} %` : "sin base");

export function apoyoLines(s: ApoyoSnapshot): string[] {
  const line = (name: string, c: ArmCounts): string => {
    const { steps: p } = c;
    return (
      `- ${name}: ${p.revisado} navegadores revisados, ${p.bloquea} con bloqueador (${rate(p.bloquea, p.revisado)}); ` +
      `${p.visto} vieron el aviso → permitir ${p.permitir}, volvieron con anuncios ${p.permitido} (${rate(p.permitido, p.visto)}), ` +
      `apoyar ${p.apoyar} (${rate(p.apoyar, p.visto)}), cerrar ${p.cerrar}. ` +
      `Página del aporte: ${p.oferta} visitas, ${p.tarjeta} con el formulario de tarjeta, ${p["tarjeta-falla"]} sin poder abrirlo, ${c.orders} pagos iniciados, ${c.paid} pagaron.`
    );
  };
  const { verdict, why } = apoyoVerdict(s);
  const out = [
    line("a (primero permitir, aporte mensual)", s.arms.a),
    line("b (primero 24 meses por un pago)", s.arms.b),
    verdict === "esperar" ? `- TODAVÍA NO: ${why}.` : `- TOCA DECIDIR: **${verdict}** (${why}).`,
  ];
  const opened = s.arms.a.steps.tarjeta + s.arms.b.steps.tarjeta;
  const failed = s.arms.a.steps["tarjeta-falla"] + s.arms.b.steps["tarjeta-falla"];
  if (failed >= 5 && failed > opened / 4) {
    out.push(`- REVISAR HOY: el formulario de tarjeta no abrió ${failed} veces contra ${opened} que sí.`);
  }
  return out;
}

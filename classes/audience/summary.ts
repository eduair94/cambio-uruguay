// Quiénes se registran, qué hacen después y cuántos llegan a aportar: la sección «Usuarios, listas y
// aportes» del plan privado del ejecutor diario (scripts/oneoff/agent_plan_report.ts).
//
// Puro: `load.ts` cuenta en la base del app y esto arma las líneas y las señales. Sólo conteos y
// proporciones, nunca un monto ni un correo: el agente trabaja sobre un repo público.

export interface ListCounts {
  confirmed: number;
  pending: number;
}

export interface AudienceSnapshot {
  asOf: string;
  users: {
    total: number;
    withEmail: number;
    new7: number;
    new30: number;
    /** Altas por mes, `AAAA-MM`, de la más vieja a la más nueva. */
    byMonth: Array<{ month: string; count: number }>;
  };
  /** Usuarios con al menos una acción real (una alerta, un ahorro guardado…), no los documentos que el sitio crea solo al entrar. */
  activation: {
    activated: number;
    byFeature: Array<{ feature: string; users: number }>;
  };
  lists: {
    newsletter: ListCounts;
    topics: ListCounts;
    /** Alertas de cotización sin cuenta (`uid = email:<hash>`). */
    guestRateAlerts: ListCounts;
    /** Permiso para promociones (app/utils/marketingConsent.ts): `confirmed` = vigente. */
    marketing: ListCounts;
  };
  contributions: {
    ordersLast30: number;
    guestOrdersLast30: number;
    approvedLast30: number;
    approvedTotal: number;
    donors: number;
    /** Cuentas con un período sin anuncios vigente. */
    activeAdFree: number;
    /** De ésas, las que vencen en los próximos 30 días (a quién recordarle la renovación). */
    expiringIn30: number;
  };
}

const pct = (part: number, whole: number): string => (whole > 0 ? `${Math.round((part / whole) * 100)} %` : "sin base");

const listLine = (name: string, list: ListCounts): string => {
  const asked = list.confirmed + list.pending;
  const rate = asked > 0 ? `confirma el ${pct(list.confirmed, asked)}` : "nadie se anotó";
  return `- ${name}: ${list.confirmed} confirmados, ${list.pending} sin confirmar (${rate})`;
};

export function audienceLines(s: AudienceSnapshot): string[] {
  const { users, activation, lists, contributions: c } = s;
  const months = users.byMonth
    .slice(-6)
    .map((m) => `${m.month}: ${m.count}`)
    .join(" · ");
  const features = activation.byFeature
    .filter((f) => f.users > 0)
    .sort((a, b) => b.users - a.users)
    .map((f) => `${f.feature} ${f.users}`)
    .join(", ");
  return [
    `- Cuentas: ${users.total} (con correo ${users.withEmail}); nuevas en 7 días ${users.new7}, en 30 días ${users.new30}.`,
    `- Altas por mes: ${months || "ninguna"}.`,
    `- Activadas (al menos una acción real después de entrar): ${activation.activated} de ${users.total} (${pct(activation.activated, users.total)}). Por función: ${features || "ninguna"}.`,
    listLine("Newsletter", lists.newsletter),
    listLine("Avisos por tema", lists.topics),
    listLine("Alertas de cotización sin cuenta", lists.guestRateAlerts),
    listLine("Permiso para promociones (lo único que habilita campañas por correo)", lists.marketing),
    `- Aportes: ${c.ordersLast30} pagos iniciados en 30 días (${c.guestOrdersLast30} sin cuenta), ${c.approvedLast30} aprobados en 30 días, ${c.approvedTotal} aprobados en total, ${c.donors} cuentas aportantes.`,
    `- Sin anuncios vigente: ${c.activeAdFree} cuentas; vencen en 30 días: ${c.expiringIn30}.`,
  ];
}

/** Lo que el agente debería mirar primero, en palabras. Vacío cuando nada se destaca. */
export function audienceSignals(s: AudienceSnapshot): string[] {
  const out: string[] = [];
  const { users, activation, lists, contributions: c } = s;
  const optIns = [lists.newsletter, lists.topics, lists.guestRateAlerts];
  const confirmed = optIns.reduce((n, l) => n + l.confirmed, 0);
  const pending = optIns.reduce((n, l) => n + l.pending, 0);
  if (pending >= 5 && confirmed < pending)
    out.push(
      "- Más de la mitad de las suscripciones no confirma el correo: revisar la página de «revisá tu correo» y el asunto del correo de confirmación antes de sumar formularios."
    );
  if (lists.newsletter.confirmed === 0)
    out.push("- El newsletter no tiene suscriptores confirmados: un pedido de aporte por correo no tiene a quién llegar todavía.");
  if (users.total > 0 && activation.activated / users.total < 0.5)
    out.push("- La mayoría de las cuentas no hace nada después de entrar: falta un primer paso guiado (crear una alerta, guardar una búsqueda).");
  if (c.ordersLast30 > c.approvedLast30)
    out.push(
      `- ${c.ordersLast30 - c.approvedLast30} pagos iniciados en 30 días no terminaron: mirar dónde se cortan (proveedor, monto, vuelta del checkout).`
    );
  if (c.expiringIn30 > 0) out.push(`- ${c.expiringIn30} aportes vencen en 30 días: el aviso de renovación tiene a quién llegar.`);
  return out;
}

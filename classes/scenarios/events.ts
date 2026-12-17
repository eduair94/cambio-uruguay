// Los eventos futuros que pueden mover el dólar, para el abanico de escenarios
// (docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md).
//
// La IA propone; este archivo decide qué entra. Un evento entra sólo si:
// - cae dentro del horizonte (un día hábil futuro de la lista que recibe),
// - cita al menos una fuente cuyo dominio la búsqueda abrió DE VERDAD en esa llamada
//   (`sourceUris` del GroundedReply: una URL inventada no tiene con qué coincidir),
// - trae probabilidad y un impacto con signo.
// La probabilidad se recorta a [0,02; 0,98] y el impacto al tope que da la historia propia del
// mercado (`impactCapPct`): la IA no decide cuánto se mueve el precio.

export interface ScenarioEventSource {
  title: string;
  link: string;
}

export interface ScenarioEvent {
  /** Estable entre corridas para el mismo evento: fija su sorteo en el abanico. */
  id: string;
  /** Fecha del evento (YYYY-MM-DD, día hábil). */
  date: string;
  /** Día hábil desde el anclaje (1 = el próximo). */
  day: number;
  title: string;
  probability: number;
  impactPct: number;
  /** Si la IA pidió más y se recortó, lo que pidió: queda a la vista. */
  requestedImpactPct: number | null;
  rationale: string;
  sources: ScenarioEventSource[];
}

export const MAX_EVENTS = 6;

export function buildEventsPrompt(currency: string, asOf: string, price: number, horizonEnd: string): string {
  const name = currency === "USD" ? "dólar estadounidense" : currency === "EUR" ? "euro" : currency;
  return (
    `Sos un analista del mercado cambiario uruguayo. Hoy es ${asOf} y el ${name} cotiza a ` +
    `$ ${price.toFixed(2)} pesos uruguayos (billete, BCU).\n\n` +
    `Buscá en la web eventos FECHADOS entre mañana y el ${horizonEnd} que puedan mover el ` +
    `${currency}/UYU: reuniones del COPOM del BCU y de la Reserva Federal, datos de inflación de ` +
    `EE.UU. y de Uruguay, decisiones de política de Brasil y Argentina, elecciones, vencimientos de ` +
    `deuda o licitaciones relevantes. Sólo eventos con fecha confirmada en una fuente.\n\n` +
    `Lo que el mercado ya espera YA ESTÁ en el precio de hoy: un evento mueve el precio sólo si su ` +
    `resultado SORPRENDE. Para cada evento (máximo ${MAX_EVENTS}, los de más impacto) describí en ` +
    `el título la sorpresa posible (por ejemplo «La Fed baja la tasa cuando se espera que la ` +
    `mantenga») y estimá:\n` +
    `- probability: probabilidad (0 a 1) de ESA sorpresa, según lo que esperan las fuentes ` +
    `(si el consenso es casi unánime, es baja);\n` +
    `- impactPct: cuánto movería el ${currency}/UYU esa sorpresa, en porcentaje con signo ` +
    `(positivo = sube el ${currency}). Sé conservador: un día muy movido es de 1 a 2 %;\n` +
    `- rationale: una frase que lo justifique con lo que dicen las fuentes;\n` +
    `- sources: las URL de las páginas donde lo leíste.\n\n` +
    `No inventes fechas, eventos ni fuentes. Respondé SOLO un JSON, sin texto alrededor:\n` +
    `{"events":[{"date":"YYYY-MM-DD","title":"...","probability":0.2,"impactPct":0.8,` +
    `"rationale":"...","sources":[{"title":"...","link":"https://..."}]}]}`
  );
}

/** El JSON de la respuesta, aunque venga entre cercas o con texto alrededor. */
export function parseEventsReply(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const body = fenced ? fenced[1]! : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

const hostOf = (url: string): string | null => {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return null;
  }
};

const slug = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

/** Una página que la búsqueda abrió, con los dominios por los que se la puede citar. */
export interface OpenedPage {
  url: string;
  hosts: string[];
}

/**
 * Lo que abrió la búsqueda, desde el GroundedReply. Claude devuelve URLs directas; Gemini, una
 * redirección resuelta aparte (`resolvedByChunk`) y el dominio como título del chunk, que es lo
 * único que su texto puede citar (las URLs que escribe no son las que abrió).
 */
export function openedPages(reply: {
  sourceUris: string[];
  chunks?: { web?: { uri?: string; title?: string } }[];
  resolvedByChunk?: Array<string | null>;
}): OpenedPage[] {
  const pages: OpenedPage[] = [];
  const resolved = reply.resolvedByChunk ?? reply.sourceUris;
  resolved.forEach((url, i) => {
    if (!url) return;
    const hosts = [hostOf(url), hostOf(`https://${reply.chunks?.[i]?.web?.title ?? ""}`)].filter(
      (h): h is string => Boolean(h && h.includes(".")),
    );
    if (hosts.length) pages.push({ url, hosts: [...new Set(hosts)] });
  });
  for (const url of reply.sourceUris) {
    const host = hostOf(url);
    if (host && !pages.some((p) => p.url === url)) pages.push({ url, hosts: [host] });
  }
  return pages;
}

/**
 * La página abierta que respalda una cita: la exacta si el modelo la citó tal cual, si no la
 * primera abierta del mismo dominio. Una URL que el modelo escribió y nadie abrió no sale nunca.
 */
export function openedSourceFor(cited: string, opened: OpenedPage[]): string | null {
  if (opened.some((p) => p.url === cited)) return cited;
  const host = hostOf(cited);
  return host ? (opened.find((p) => p.hosts.includes(host))?.url ?? null) : null;
}

export interface AcceptContext {
  /** Los días hábiles del horizonte, en orden (el primero es el día 1). */
  horizonDates: string[];
  /** Las páginas que la búsqueda abrió en esta llamada (`openedPages`). */
  opened: OpenedPage[];
  /** Tope del impacto en %, de la historia propia (p. ej. el p95 de los saltos fuertes). */
  impactCapPct: number;
}

/** Los eventos que pasan; el resto se descarta en silencio (la razón queda en `rejected`). */
export function acceptEvents(
  raw: unknown,
  ctx: AcceptContext,
): { events: ScenarioEvent[]; rejected: { title: string; reason: string }[] } {
  const list = (raw as { events?: unknown })?.events;
  const events: ScenarioEvent[] = [];
  const rejected: { title: string; reason: string }[] = [];
  if (!Array.isArray(list)) return { events, rejected };

  const first = ctx.horizonDates[0];
  const last = ctx.horizonDates[ctx.horizonDates.length - 1];

  for (const item of list) {
    const e = item as Record<string, unknown>;
    const title = typeof e.title === "string" ? e.title.trim().slice(0, 140) : "";
    const reject = (reason: string) => rejected.push({ title: title || "(sin título)", reason });
    if (!title) {
      reject("sin título");
      continue;
    }
    const date = typeof e.date === "string" ? e.date.slice(0, 10) : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !first || !last || date < first || date > last) {
      reject("fecha fuera del horizonte");
      continue;
    }
    // Un evento en fin de semana o feriado pega el próximo día hábil de la lista.
    const day = ctx.horizonDates.findIndex((d) => d >= date) + 1;
    const probability = Number(e.probability);
    const impact = Number(e.impactPct);
    if (!Number.isFinite(probability) || !Number.isFinite(impact) || impact === 0) {
      reject("sin probabilidad o impacto");
      continue;
    }
    const sources = (Array.isArray(e.sources) ? e.sources : [])
      .map((s) => {
        const src = s as Record<string, unknown>;
        const cited = typeof s === "string" ? s : typeof src?.link === "string" ? src.link : "";
        const link = openedSourceFor(cited, ctx.opened);
        return link
          ? { title: typeof src?.title === "string" ? src.title.slice(0, 140) : (hostOf(link) ?? link), link }
          : null;
      })
      .filter((s): s is ScenarioEventSource => s !== null)
      .filter((s, i, all) => all.findIndex((o) => o.link === s.link) === i)
      .slice(0, 3);
    if (!sources.length) {
      reject("ninguna fuente abierta por la búsqueda");
      continue;
    }
    const capped = clamp(impact, -ctx.impactCapPct, ctx.impactCapPct);
    events.push({
      id: `${date}-${slug(title)}`,
      date,
      day,
      title,
      probability: Number(clamp(probability, 0.02, 0.98).toFixed(2)),
      impactPct: Number(capped.toFixed(2)),
      requestedImpactPct: capped === impact ? null : Number(impact.toFixed(2)),
      rationale: typeof e.rationale === "string" ? e.rationale.trim().slice(0, 300) : "",
      sources,
    });
  }

  // Un mismo evento dos veces (mismo id): queda el primero. Y a lo sumo MAX_EVENTS, los de más
  // impacto esperado (probabilidad × tamaño).
  const seen = new Set<string>();
  const unique = events.filter((e) => !seen.has(e.id) && Boolean(seen.add(e.id)));
  unique.sort((a, b) => Math.abs(b.probability * b.impactPct) - Math.abs(a.probability * a.impactPct));
  return { events: unique.slice(0, MAX_EVENTS).sort((a, b) => a.date.localeCompare(b.date)), rejected };
}

/** El tope del impacto de un evento: el percentil 95 del tamaño de los saltos fuertes medidos. */
export function impactCapFromMoves(movesPct: number[], fallbackPct = 2): number {
  const sizes = movesPct
    .map(Math.abs)
    .filter((x) => Number.isFinite(x) && x > 0)
    .sort((a, b) => a - b);
  if (sizes.length < 5) return fallbackPct;
  const pos = (sizes.length - 1) * 0.95;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return Number((sizes[lo]! + (sizes[hi]! - sizes[lo]!) * (pos - lo)).toFixed(2));
}

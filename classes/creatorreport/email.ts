// El correo del informe. Puro. El HTML y el texto los dibuja la plantilla única de los correos del
// sitio (`classes/email/template.ts`), como el monitor y la prueba mensual del SMTP.
//
// Cálido pero con datos: cada número sale de `CreatorMonthStats`, y lo que no se midió se dice que
// no se midió, nunca se completa con un cero.
import { renderEmail, type EmailBlock } from "../email/template";
import type { CatalogCreator, CatalogVideo } from "./catalog";
import { dayLabel, monthLabel } from "./month";
import { DIMS_SINCE, type CreatorMonthStats } from "./reports";

export interface CreatorEmail {
  subject: string;
  text: string;
  html: string;
}

export interface ComposeInput {
  creator: CatalogCreator;
  videos: CatalogVideo[];
  stats: CreatorMonthStats;
  siteUrl?: string;
}

const KIND_LABELS: Record<string, string> = {
  subscribe: "Botón «Suscribirme al canal»",
  channel: "Enlace a tu canal",
  video: "Enlace a un video tuyo",
  mention: "Video donde nos mencionás (portada)",
};

export const fmt = (n: number) => new Intl.NumberFormat("es-UY").format(n);

/** "Javier Gutiérrez | El Lado Humano del Dinero" → "Javier". */
export function firstName(creatorName: string): string {
  const person = creatorName.split("|")[0].trim();
  return person.split(/\s+/)[0] || person;
}

export function kindLabel(kind: string): string {
  return KIND_LABELS[kind] ?? `Otro enlace (${kind})`;
}

export function composeCreatorEmail({ creator, videos, stats, siteUrl = "https://cambio-uruguay.com" }: ComposeInput): CreatorEmail {
  const month = monthLabel(stats.window.month);
  const name = firstName(creator.name);
  const subject = `Lo que Cambio Uruguay le mandó a tu canal en ${month}`;
  const { plays, clicks } = stats;
  const titleOf = new Map(videos.map((v) => [v.videoId, v.title]));

  const facts: Array<[string, string]> = [
    ["Reproducciones en el sitio", plays.measured ? fmt(plays.total) : "sin medir este mes"],
    ["Clics hacia YouTube", clicks.total == null ? "sin medir este mes" : fmt(clicks.total)],
    ["Vistas de las páginas con tus videos (desde Uruguay)", fmt(stats.pageViewsUy)],
  ];
  if (stats.homeViewsUy != null) facts.push(["Vistas de la portada (desde Uruguay)", fmt(stats.homeViewsUy)]);

  const notes: string[] = [];
  if (!plays.measured) {
    notes.push(`Las reproducciones las medimos video por video desde el ${dayLabel(DIMS_SINCE)}: de este mes todavía no tenemos el dato.`);
  } else if (plays.partialSince) {
    notes.push(`Las reproducciones las medimos desde el ${dayLabel(plays.partialSince)}: las de antes de ese día no están contadas.`);
  }
  if (clicks.kindsSince && clicks.byKind.length) {
    notes.push(`El detalle de los clics por enlace lo tenemos desde el ${dayLabel(clicks.kindsSince)}.`);
  }
  if (stats.homeViewsUy != null) {
    notes.push("En la portada tu canal tiene una sección propia, más abajo en la página: no todos los que entran llegan a verla.");
  }
  notes.push(
    "Las vistas cuentan sólo las visitas desde Uruguay: buena parte del tráfico de afuera es automatizado. Las reproducciones y los clics son de todos los países."
  );

  const blocks: EmailBlock[] = [{ type: "heading", text: `En ${month}` }, { type: "facts", rows: facts }];
  for (const note of notes) blocks.push({ type: "paragraph", content: note, tone: "muted" });

  if (plays.byVideo.length) {
    blocks.push(
      { type: "heading", text: "Reproducciones por video" },
      { type: "table", head: ["Video", "Reproducciones"], rows: plays.byVideo.map((v) => [v.title, fmt(v.plays)]), align: ["left", "right"] }
    );
  }
  if (clicks.byKind.length) {
    blocks.push(
      { type: "heading", text: "Clics hacia YouTube, por enlace" },
      { type: "table", head: ["Enlace", "Clics"], rows: clicks.byKind.map((k) => [kindLabel(k.kind), fmt(k.count)]), align: ["left", "right"] }
    );
  }

  blocks.push(
    { type: "heading", text: "Dónde están tus videos" },
    {
      type: "cards",
      items: stats.pages.map((p) => ({
        title: `${p.path} · ${fmt(p.viewsUy)} ${p.viewsUy === 1 ? "vista" : "vistas"}`,
        lines: p.videoIds.map((id) => `«${titleOf.get(id) ?? id}»`),
        link: { href: `${siteUrl}${p.path}`, label: "Ver la página" },
      })),
    },
    {
      type: "paragraph",
      tone: "callout",
      content:
        "Para verlo de tu lado: los enlaces a tu canal salen sin «noreferrer», así que en YouTube Analytics (Alcance → Fuentes de tráfico → Externas) tendría que aparecer cambio-uruguay.com como origen.",
    },
    {
      type: "paragraph",
      content: "Si publicás un video que le sirva a alguna de nuestras páginas, contanos respondiendo este correo y lo sumamos donde corresponda.",
    },
    { type: "paragraph", content: "Un abrazo,\nCambio Uruguay", preserveLines: true }
  );

  const rendered = renderEmail({
    lang: "es",
    preheader: `Cómo les fue a tus videos en cambio-uruguay.com en ${month}.`,
    title: `Tus videos en Cambio Uruguay: ${month}`,
    intro: `Hola, ${name}. Te escribimos para contarte cómo les fue a tus videos en el sitio en ${month}. Antes que nada, gracias: explican mejor que nosotros varios de los temas que tratamos, y los lectores los usan.`,
    blocks,
    footer: {
      reason:
        "Te llega porque recomendamos tus videos en cambio-uruguay.com. Si preferís no recibir este informe, respondé este correo y lo dejamos de mandar.",
    },
  });
  return { subject, text: rendered.text, html: rendered.html };
}

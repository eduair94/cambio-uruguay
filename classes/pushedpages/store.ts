// La última página que la casa del dueño bajó por nosotros, una por casa de cambio.
//
// Hay sitios que Cloudflare le niega a cualquier IP de datacenter y le abre a una conexión de hogar.
// El minipc baja el HTML y lo empuja (POST /rates/page/:origin); el scraper lo lee de acá en su
// corrida de siempre, así la plausibilidad, el historial y /estado no se enteran de la diferencia.
import { Schema } from "mongoose";
import { MongooseServer } from "../database";

export interface PushedPage {
  html?: string;
  at?: Date;
}

/** Cuatro empujes de 10 min: aguanta tres perdidos y después deja que la casa figure con error. */
export const PUSHED_PAGE_MAX_AGE_MS = 40 * 60_000;

const schema = new Schema({ origin: { type: String, unique: true }, html: String, at: Date });
const db = () => MongooseServer.getInstance("pushed_pages", schema);

export function freshPage(page: PushedPage | undefined, now: Date): string | null {
  if (!page?.html || !page.at) return null;
  return now.getTime() - page.at.getTime() <= PUSHED_PAGE_MAX_AGE_MS ? page.html : null;
}

/** El HTML empujado hace poco, o null: sin copia, vencida o con la base caída se sigue por la red. */
export async function loadPushedPage(origin: string): Promise<string | null> {
  try {
    const [page] = await db().aggregate([{ $match: { origin } }, { $limit: 1 }]);
    return freshPage(page, new Date());
  } catch (error) {
    console.error(`pushed_pages: no se pudo leer ${origin} —`, (error as Error).message);
    return null;
  }
}

export async function savePushedPage(origin: string, html: string): Promise<void> {
  await db().updateOne({ origin }, { html, at: new Date() });
}

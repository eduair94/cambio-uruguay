import type { Application, Request, Response } from "express";
import type { CambioObj } from "../../interfaces/Cambio";
import { adminAuth } from "../apikeys/routes";
import { savePushedPage } from "./store";

export type PageParser = (html: string) => CambioObj[];

interface PushedPageRouteOptions {
  /** Las casas que aceptan una página empujada, con el lector de su propio scraper. */
  parsers: Record<string, PageParser>;
  save?: (origin: string, html: string) => Promise<void>;
  env?: NodeJS.ProcessEnv;
}

const MAX_HTML_LENGTH = 1_000_000;

/**
 * POST /rates/page/:origin — sin entrada en el OpenAPI a propósito: es de uso interno.
 * Una página de la que el lector no saca filas se rechaza, para que un desafío anti-bot o un
 * rediseño no pise la última buena.
 */
export function registerPushedPageRoute(app: Application, options: PushedPageRouteOptions): void {
  const parsers = new Map(Object.entries(options.parsers));
  const save = options.save ?? savePushedPage;

  app.post("/rates/page/:origin", adminAuth(options.env), async (req: Request, res: Response) => {
    const origin = String(req.params.origin);
    const parse = parsers.get(origin);
    if (!parse) return res.status(404).json({ saved: false, error: "unknown_origin" });

    const html = req.body?.html;
    if (typeof html !== "string" || !html || html.length > MAX_HTML_LENGTH) {
      return res.status(400).json({ saved: false, error: "invalid_html" });
    }

    const rows = parse(html).length;
    if (!rows) return res.status(422).json({ saved: false, error: "no_rates_in_page" });

    try {
      await save(origin, html);
    } catch (error) {
      return res.status(500).json({ saved: false, error: (error as Error).message });
    }
    return res.json({ saved: true, rows });
  });
}

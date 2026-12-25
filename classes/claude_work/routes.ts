// Por dónde la OMEN 15 retira preguntas y devuelve respuestas (classes/claude_work/queue.ts).
//
// Su token se DERIVA del de administración: la máquina que lo guarda sólo puede hacer estas dos cosas,
// y rotar `API_ADMIN_TOKEN` lo rota también. Sin el token correcto las rutas no existen.
import { createHmac, timingSafeEqual } from "crypto";
import type { Application, Request, RequestHandler, Response } from "express";
import { keepOutcome, takeQuestion, type WorkAnswer, type WorkRedis } from "./queue";

export const WORK_TOKEN_LABEL = "cambio-uruguay/claude-work/v1";
export const WORK_TOKEN_HEADER = "x-work-token";
const MAX_PAGES = 200;

export const workToken = (adminToken: string): string => createHmac("sha256", adminToken).update(WORK_TOKEN_LABEL).digest("hex");

function onlyTheWorker(env: NodeJS.ProcessEnv): RequestHandler {
  return (req, res, next) => {
    const sent = Buffer.from(String(req.headers[WORK_TOKEN_HEADER] ?? ""));
    const wanted = Buffer.from(env.API_ADMIN_TOKEN ? workToken(env.API_ADMIN_TOKEN) : "");
    if (!wanted.length || sent.length !== wanted.length || !timingSafeEqual(sent, wanted)) return res.status(404).json({ error: "not_found" });
    res.setHeader("Cache-Control", "private, no-store");
    return next();
  };
}

function answerOf(raw: any): WorkAnswer | null {
  if (raw?.value === undefined || raw.value === null || !Array.isArray(raw.pages)) return null;
  const pages = raw.pages.filter((url: unknown) => typeof url === "string" && /^https?:\/\//.test(url)).slice(0, MAX_PAGES);
  return { value: raw.value, pages, model: String(raw.model ?? "") };
}

export function registerClaudeWorkRoutes(app: Application, redisOf: () => WorkRedis | null, env: NodeJS.ProcessEnv = process.env): void {
  const route = (path: string, handle: (redis: WorkRedis, req: Request) => Promise<object>): void => {
    app.post(path, onlyTheWorker(env), async (req: Request, res: Response) => {
      const redis = redisOf();
      if (!redis) return res.status(503).json({ error: "no_redis" });
      try {
        return res.json(await handle(redis, req));
      } catch (error) {
        console.error(`[claude-work] ${path}:`, (error as Error).message);
        return res.status(503).json({ error: "unavailable" });
      }
    });
  };
  route("/admin/claude-work/next", async redis => ({ question: await takeQuestion(redis) }));
  route("/admin/claude-work/answer", async (redis, { body }) => ({
    kept: await keepOutcome(redis, body?.id, { answer: answerOf(body?.answer), why: String(body?.why ?? "").slice(0, 300) }),
  }));
}

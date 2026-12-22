// `POST /admin/ute-bill`: lee una factura de UTE para la calculadora solar. La llama SÓLO el servidor del
// app (app/server/api/solar/factura.post.ts), que ya limitó por IP y pidió la prueba de trabajo.
//
// Entra `{ files: [base64] }` y sale `{ status, source, reading }`. La factura vive en memoria lo que dura
// el pedido: no se guarda, no se cachea y nada de ella llega a los registros, tampoco en un error.
import type { Application } from "express";
import { adminAuth } from "../apikeys/routes";
import { emptyUteBillReading } from "./reading";
import { BILL_MAX_BYTES, BILL_MAX_FILES, billFilesError, readUteBill, type ReadDeps } from "./read";

const MAX_BASE64 = Math.ceil((BILL_MAX_BYTES * 4) / 3) + 4;

function decodeFiles(input: unknown): Buffer[] | null {
  if (!Array.isArray(input) || input.length > BILL_MAX_FILES) return null;
  if (!input.every((file) => typeof file === "string" && file.length <= MAX_BASE64)) return null;
  return input.map((file) => Buffer.from(file, "base64"));
}

export function registerUteBillRoutes(app: Application, deps: ReadDeps & { env?: NodeJS.ProcessEnv }): void {
  app.post("/admin/ute-bill", adminAuth(deps.env ?? process.env), async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const files = decodeFiles(req.body?.files);
    const problem = files ? billFilesError(files) : "count";
    if (problem) return res.status(400).json({ error: "invalid_input", message: `Archivo rechazado: ${problem}` });
    try {
      return res.json(await readUteBill(files!, deps));
    } catch {
      // Sin el mensaje del error: puede citar la factura.
      console.error("[ute-bill] la lectura falló");
      return res.json({ status: "unavailable", source: null, reading: emptyUteBillReading() });
    }
  });
}

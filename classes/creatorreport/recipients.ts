// A quién se le manda el informe. Puro, salvo `readRecipientsFile`.
//
// Los correos de los creadores no van en el repositorio (es público): viven en `creator_report.json`
// en la raíz del servidor, gitignored, 0600. Lo escribe `scripts/deploy-backend.sh` con lo que manda
// la CI (secreto de GitHub `CREATOR_REPORT_CONFIG`, el JSON en base64). Forma:
//
//   { "recipients": { "<creatorId>": "<correo>" }, "bcc": "<correo>", "replyTo": "<correo>" }
//
// Sin archivo, o con uno ilegible, no hay destinatarios y el job no manda nada.
import fs from "fs";
import path from "path";

export const RECIPIENTS_FILE = "creator_report.json";

export interface RecipientsConfig {
  recipients: Record<string, string>;
  bcc: string | null;
  replyTo: string | null;
}

export type RecipientsResult = { ok: true; config: RecipientsConfig } | { ok: false; reason: string };

/** Por qué no hay destinatarios, o `null` si los hay. */
export function recipientsProblem(result: RecipientsResult): string | null {
  return "reason" in result ? result.reason : null;
}

const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

export function isEmail(value: unknown): value is string {
  return typeof value === "string" && EMAIL.test(value.trim());
}

/** `raw` es el contenido del archivo, o `null` si no existe. */
export function parseRecipientsConfig(raw: string | null): RecipientsResult {
  if (raw == null) return { ok: false, reason: `no existe ${RECIPIENTS_FILE}` };
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, reason: `${RECIPIENTS_FILE} no es JSON` };
  }
  if (!data || typeof data.recipients !== "object" || data.recipients === null || Array.isArray(data.recipients)) {
    return { ok: false, reason: `${RECIPIENTS_FILE} no trae un objeto "recipients"` };
  }
  const recipients: Record<string, string> = {};
  for (const [creatorId, email] of Object.entries(data.recipients)) {
    if (isEmail(email)) recipients[creatorId] = email.trim();
  }
  if (!Object.keys(recipients).length) return { ok: false, reason: `${RECIPIENTS_FILE} no trae ningún correo válido` };
  return {
    ok: true,
    config: {
      recipients,
      bcc: isEmail(data.bcc) ? data.bcc.trim() : null,
      replyTo: isEmail(data.replyTo) ? data.replyTo.trim() : null,
    },
  };
}

export function readRecipientsFile(dir = process.cwd()): string | null {
  try {
    return fs.readFileSync(path.join(dir, RECIPIENTS_FILE), "utf8");
  } catch {
    return null;
  }
}

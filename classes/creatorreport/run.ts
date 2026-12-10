// La corrida del informe: para cada creador con destinatario, lee GA4, arma el correo y lo manda
// una sola vez por mes. Toda la red y la base entran por `RunDeps`, así que la lógica se prueba sin
// ninguna de las dos (tests/creatorreport/run.test.ts).
import type { Ga4Report, Ga4ReportRequest } from "../site-analytics/ga4";
import type { CreatorCatalog } from "./catalog";
import { composeCreatorEmail, type CreatorEmail } from "./email";
import { monthWindow, previousMonth } from "./month";
import { recipientsProblem, type RecipientsConfig, type RecipientsResult } from "./recipients";
import { buildReportRequests, hasAnything, readCreatorStats } from "./reports";

export interface OutgoingMail extends CreatorEmail {
  to: string;
  bcc: string | null;
  replyTo: string | null;
}

export interface RunDeps {
  recipients(): RecipientsResult;
  catalog(): Promise<CreatorCatalog>;
  /** Las dimensiones registradas en la propiedad GA4. */
  dimensions(): Promise<string[]>;
  runReports(requests: Ga4ReportRequest[]): Promise<Ga4Report[]>;
  alreadySent(creatorId: string, month: string): Promise<boolean>;
  claim(creatorId: string, month: string): Promise<boolean>;
  markSent(creatorId: string, month: string): Promise<void>;
  release(creatorId: string, month: string): Promise<void>;
  /** Tira si el SMTP rechaza. */
  send(mail: OutgoingMail): Promise<void>;
  log(message: string): void;
}

export interface RunOptions {
  now: Date;
  /** YYYY-MM; por defecto, el mes anterior en hora de Montevideo. */
  month?: string | null;
  dryRun?: boolean;
  /** Manda a esta dirección en vez de la del creador, sin anotar el mes (para probar). */
  to?: string | null;
  siteUrl?: string;
}

export interface RunResult {
  exitCode: 0 | 1;
  sent: string[];
  previews: OutgoingMail[];
}

export type SendDecision = "preview" | "send-test" | "send" | "skip-sent";

/**
 * Qué hacer con un creador. El simulacro y la prueba (`--to`) nunca miran ni escriben la base: una
 * prueba no puede consumir el mes del envío de verdad.
 */
export function decideSend(input: { dryRun: boolean; overrideTo: boolean; sent: boolean }): SendDecision {
  if (input.dryRun) return "preview";
  if (input.overrideTo) return "send-test";
  return input.sent ? "skip-sent" : "send";
}

export async function runCreatorReports(deps: RunDeps, opts: RunOptions): Promise<RunResult> {
  const result: RunResult = { exitCode: 0, sent: [], previews: [] };
  const dryRun = !!opts.dryRun;
  const overrideTo = opts.to || null;

  const window = opts.month ? monthWindow(opts.month) : previousMonth(opts.now);
  if (!window) {
    deps.log(`mes inválido: ${opts.month} (se espera AAAA-MM)`);
    return { ...result, exitCode: 1 };
  }

  const recipients = deps.recipients();
  const problem = recipientsProblem(recipients);
  if (problem && !dryRun && !overrideTo) {
    deps.log(`sin destinatarios (${problem}): no se manda nada`);
    return result;
  }
  const config: RecipientsConfig = "config" in recipients ? recipients.config : { recipients: {}, bcc: null, replyTo: null };

  const catalog = await deps.catalog();
  const creators = catalog.creators.filter((c) => dryRun || overrideTo || config.recipients[c.id]);
  if (!creators.length) {
    deps.log("ningún creador del catálogo tiene destinatario: no se manda nada");
    return result;
  }
  const dimensions = await deps.dimensions();

  for (const creator of creators) {
    const tag = `${creator.id} ${window.month}`;
    const sent = dryRun || overrideTo ? false : await deps.alreadySent(creator.id, window.month);
    const decision = decideSend({ dryRun, overrideTo: !!overrideTo, sent });
    if (decision === "skip-sent") {
      deps.log(`${tag}: ya se mandó, no se repite`);
      continue;
    }

    const plan = { catalog, creatorId: creator.id, window };
    const requests = buildReportRequests({ ...plan, dimensions });
    // Si GA4 falla, tira: sin datos no se manda nada y la corrida sale con 1.
    const reports = await deps.runReports(requests.map((r) => r.request));
    const stats = readCreatorStats(plan, requests, reports);
    if (!hasAnything(stats)) {
      deps.log(`${tag}: ni una vista, reproducción o clic en el mes; no se manda`);
      continue;
    }

    const videos = catalog.videos.filter((v) => v.creatorId === creator.id);
    const email = composeCreatorEmail({ creator, videos, stats, siteUrl: opts.siteUrl });
    const mail: OutgoingMail = {
      ...email,
      to: overrideTo || config.recipients[creator.id] || "(sin destinatario)",
      bcc: overrideTo ? null : config.bcc,
      replyTo: config.replyTo,
    };

    if (decision === "preview") {
      result.previews.push(mail);
      continue;
    }
    if (decision === "send-test") {
      try {
        await deps.send(mail);
        deps.log(`${tag}: prueba enviada (no se anota el mes)`);
        result.sent.push(creator.id);
      } catch (e: any) {
        deps.log(`${tag}: el SMTP rechazó la prueba: ${e?.message || e}`);
        result.exitCode = 1;
      }
      continue;
    }

    if (!(await deps.claim(creator.id, window.month))) {
      deps.log(`${tag}: otra corrida ya lo reservó, no se repite`);
      continue;
    }
    try {
      await deps.send(mail);
    } catch (e: any) {
      deps.log(`${tag}: el SMTP rechazó el envío, se libera para reintentar: ${e?.message || e}`);
      await deps.release(creator.id, window.month);
      result.exitCode = 1;
      continue;
    }
    await deps.markSent(creator.id, window.month);
    deps.log(`${tag}: enviado`);
    result.sent.push(creator.id);
  }
  return result;
}

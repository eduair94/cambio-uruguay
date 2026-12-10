// Informe mensual a los creadores de YouTube que embebemos (pm2 `currency-creator-report`, día 2 de
// cada mes a las 13:00 UTC = 10:00 de Montevideo): cuánta gente vio sus videos en el sitio el mes
// anterior, cuántos clics salieron hacia su canal y qué páginas los muestran. Ver
// docs/app/CREATOR_REPORT.md y classes/creatorreport/.
//
//   --dry-run           imprime los correos; no manda ni escribe (no conecta a la base)
//   --month=AAAA-MM     otro mes que el anterior
//   --to=<correo>       manda a esa dirección en vez de la del creador y no anota el mes
//
// Sin `creator_report.json` en la raíz no hay destinatarios y sale con 0 sin hacer nada.
import "./sentry_job";
import "dotenv/config";

import { fetchCreatorCatalog, siteBaseUrl } from "./classes/creatorreport/catalog";
import { isEmail, parseRecipientsConfig, readRecipientsFile, recipientsProblem } from "./classes/creatorreport/recipients";
import { runCreatorReports } from "./classes/creatorreport/run";
import { alreadySent, claimMonth, markSent, releaseClaim } from "./classes/creatorreport/store";
import { MongooseServer, withTimeout } from "./classes/database";
import { smtpTransport } from "./classes/monitor/deliver";
import { ga4ConfigProblem, ga4Metadata, runReports } from "./classes/site-analytics/ga4";

const TAG = "[creator-report]";
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;

async function main(): Promise<number> {
  const dryRun = process.argv.includes("--dry-run");
  const month = arg("month");
  const to = arg("to");
  if (to && !isEmail(to)) {
    console.error(`${TAG} --to no es un correo: ${to}`);
    return 1;
  }
  const log = (m: string) => console.log(`${TAG} ${m}`);

  const recipients = parseRecipientsConfig(readRecipientsFile());
  const problem = recipientsProblem(recipients);
  if (problem && !dryRun && !to) {
    log(`sin destinatarios (${problem}): no se manda nada`);
    return 0;
  }
  const ga4Problem = ga4ConfigProblem();
  if (ga4Problem) {
    console.error(`${TAG} ${ga4Problem}`);
    return 1;
  }
  const transport = dryRun ? null : smtpTransport();
  if (!dryRun && !transport) {
    console.error(`${TAG} falta SMTP_HOST, SMTP_USER o SMTP_FROM en el .env de la raíz`);
    return 1;
  }
  if (!dryRun && !to) {
    try {
      await withTimeout(MongooseServer.startConnectionPromise(), 15000);
    } catch (e: any) {
      console.error(`${TAG} no hay MongoDB: sin la marca de enviado no se manda nada:`, e?.message || e);
      return 1;
    }
  }

  const result = await runCreatorReports(
    {
      recipients: () => recipients,
      catalog: () => fetchCreatorCatalog(),
      dimensions: async () => (await ga4Metadata()).dimensions,
      runReports: (requests) => runReports(requests),
      alreadySent,
      claim: claimMonth,
      markSent,
      release: releaseClaim,
      send: async (mail) => {
        await transport!.sendMail({
          from: String(process.env.SMTP_FROM),
          to: mail.to,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
          ...(mail.bcc ? { bcc: mail.bcc } : {}),
          ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
        });
      },
      log,
    },
    { now: new Date(), month, dryRun, to, siteUrl: siteBaseUrl() }
  );

  for (const mail of result.previews) {
    console.log(`\n----- Para: ${mail.to}${mail.bcc ? ` (CCO ${mail.bcc})` : ""}\n----- Asunto: ${mail.subject}\n\n${mail.text}`);
  }
  return result.exitCode;
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error(`${TAG} falló:`, e?.message || e);
    process.exit(1);
  });

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import type { RecipientsResult } from "../../classes/creatorreport/recipients";
import { decideSend, runCreatorReports, type OutgoingMail, type RunDeps } from "../../classes/creatorreport/run";
import { ALL_DIMS, catalog, report } from "./fixtures";

const ROOT = path.resolve(__dirname, "../..");
const JAN_2 = new Date("2027-02-02T13:00:00Z"); // informa enero de 2027

const withRecipient: RecipientsResult = {
  ok: true,
  config: { recipients: { javier: "creador@example.com" }, bcc: "copia@example.com", replyTo: "resp@example.com" },
};

function deps(over: Partial<RunDeps> = {}) {
  const sentMonths = new Set<string>();
  const mails: OutgoingMail[] = [];
  const logs: string[] = [];
  const d: RunDeps = {
    recipients: () => withRecipient,
    catalog: async () => catalog(),
    dimensions: async () => ALL_DIMS,
    runReports: async (requests) =>
      requests.map((r) =>
        r.dimensions?.[0]?.name === "pagePath"
          ? report(["pagePath"], ["screenPageViews"], [["/inversiones-uruguay", 50]])
          : report([r.dimensions![0].name], ["eventCount"], [])
      ),
    alreadySent: async (id, month) => sentMonths.has(`${id}|${month}`),
    claim: async (id, month) => {
      const k = `${id}|${month}`;
      if (sentMonths.has(k)) return false;
      sentMonths.add(k);
      return true;
    },
    markSent: async () => {},
    release: async (id, month) => {
      sentMonths.delete(`${id}|${month}`);
    },
    send: async (mail) => {
      mails.push(mail);
    },
    log: (m) => logs.push(m),
    ...over,
  };
  return { d, mails, logs, sentMonths };
}

describe("decisión de envío", () => {
  it("manda una vez por mes; el simulacro y la prueba no miran ni consumen el mes", () => {
    expect(decideSend({ dryRun: false, overrideTo: false, sent: false })).toBe("send");
    expect(decideSend({ dryRun: false, overrideTo: false, sent: true })).toBe("skip-sent");
    expect(decideSend({ dryRun: false, overrideTo: true, sent: true })).toBe("send-test");
    expect(decideSend({ dryRun: true, overrideTo: false, sent: false })).toBe("preview");
  });
});

describe("la corrida", () => {
  it("sin destinatarios no hace nada y sale con 0", async () => {
    const { d, mails, logs } = deps({ recipients: () => ({ ok: false, reason: "no existe" }), catalog: async () => { throw new Error("no debería pedir el catálogo"); } });
    const r = await runCreatorReports(d, { now: JAN_2 });
    expect(r.exitCode).toBe(0);
    expect(mails).toEqual([]);
    expect(logs[0]).toMatch(/sin destinatarios/);
  });

  it("manda al creador con destinatario, con CCO y respuesta, y no repite el mes", async () => {
    const { d, mails, sentMonths } = deps();
    const first = await runCreatorReports(d, { now: JAN_2 });
    expect(first).toMatchObject({ exitCode: 0, sent: ["javier"] });
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: "creador@example.com", bcc: "copia@example.com", replyTo: "resp@example.com" });
    expect(mails[0].subject).toContain("enero de 2027");
    expect(sentMonths.has("javier|2027-01")).toBe(true);

    // pm2 lo relanza (registro, resurrect): el mismo mes no sale dos veces.
    const second = await runCreatorReports(d, { now: JAN_2 });
    expect(second.sent).toEqual([]);
    expect(mails).toHaveLength(1);
  });

  it("si GA4 falla no manda nada y la corrida falla", async () => {
    const { d, mails } = deps({ runReports: async () => { throw new Error("GA4 caído"); } });
    await expect(runCreatorReports(d, { now: JAN_2 })).rejects.toThrow("GA4 caído");
    expect(mails).toEqual([]);
  });

  it("si el SMTP rechaza, libera el mes para reintentar y sale con 1", async () => {
    const { d, sentMonths } = deps({ send: async () => { throw new Error("535 auth"); } });
    const r = await runCreatorReports(d, { now: JAN_2 });
    expect(r.exitCode).toBe(1);
    expect(sentMonths.has("javier|2027-01")).toBe(false);
  });

  it("el simulacro no manda ni toca la base, aunque no haya destinatarios", async () => {
    const touched: string[] = [];
    const { d, mails } = deps({
      recipients: () => ({ ok: false, reason: "no existe" }),
      alreadySent: async () => { touched.push("alreadySent"); return false; },
      claim: async () => { touched.push("claim"); return true; },
    });
    const r = await runCreatorReports(d, { now: JAN_2, dryRun: true });
    expect(mails).toEqual([]);
    expect(touched).toEqual([]);
    // Previsualiza a todos los creadores del catálogo.
    expect(r.previews.map((p) => p.to)).toEqual(["(sin destinatario)", "(sin destinatario)"]);
  });

  it("--to manda a la dirección de prueba, sin CCO y sin anotar el mes", async () => {
    const { d, mails, sentMonths } = deps();
    const r = await runCreatorReports(d, { now: JAN_2, to: "prueba@example.com" });
    expect(r.sent).toEqual(["javier", "otra"]);
    for (const mail of mails) expect(mail).toMatchObject({ to: "prueba@example.com", bcc: null });
    expect(sentMonths.size).toBe(0);
  });

  it("--month con un mes mal escrito sale con 1", async () => {
    const { d } = deps();
    expect((await runCreatorReports(d, { now: JAN_2, month: "2027-13" })).exitCode).toBe(1);
  });
});

describe("registro en pm2", () => {
  it("corre el día 2 a las 13:00 UTC, sin reinicio automático, y arranca en el deploy", () => {
    const apps: Array<{ name: string; script?: string; cron_restart?: string; autorestart?: boolean }> =
      require(path.join(ROOT, "ecosystem.config.js")).apps;
    const app = apps.find((a) => a.name === "currency-creator-report");
    expect(app?.script).toBe("dist/sync_creator_report.js");
    expect(app?.cron_restart).toBe("0 13 2 * *");
    expect(app?.autorestart).toBe(false);
    const deploy = fs.readFileSync(path.join(ROOT, "scripts/deploy-backend.sh"), "utf8");
    expect(deploy).toMatch(/OTHER_APPS=\([^)]*\bcurrency-creator-report\b/);
  });
});

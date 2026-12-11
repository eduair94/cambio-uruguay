import fs from "fs";
import os from "os";
import path from "path";
import { describe, expect, it } from "vitest";
import { RECIPIENTS_FILE, parseRecipientsConfig, readRecipientsFile } from "../../classes/creatorreport/recipients";

const ROOT = path.resolve(__dirname, "../..");

describe("destinatarios del informe", () => {
  it("sin archivo no hay destinatarios (el job queda inerte)", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "creator-report-"));
    expect(readRecipientsFile(dir)).toBeNull();
    const r = parseRecipientsConfig(null);
    expect(r.ok).toBe(false);
  });

  it("un archivo que no es JSON, o sin `recipients`, también deja el job inerte", () => {
    expect(parseRecipientsConfig("{no es json").ok).toBe(false);
    expect(parseRecipientsConfig("{}").ok).toBe(false);
    expect(parseRecipientsConfig('{"recipients": ["a@b.com"]}').ok).toBe(false);
    expect(parseRecipientsConfig('{"recipients": {"javier": "no-es-un-correo"}}').ok).toBe(false);
  });

  it("lee los correos válidos, el CCO y la respuesta", () => {
    const r = parseRecipientsConfig(
      JSON.stringify({
        recipients: { javier: " creador@example.com ", roto: "x" },
        bcc: "copia@example.com",
        replyTo: "respuestas@example.com",
      })
    );
    expect(r).toEqual({
      ok: true,
      config: {
        recipients: { javier: "creador@example.com" },
        bcc: "copia@example.com",
        replyTo: "respuestas@example.com",
      },
    });
  });

  it("CCO y respuesta son opcionales", () => {
    const r = parseRecipientsConfig('{"recipients": {"javier": "creador@example.com"}}');
    expect(r.ok && r.config.bcc).toBeNull();
    expect(r.ok && r.config.replyTo).toBeNull();
  });

  it("lee el archivo de la carpeta dada", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "creator-report-"));
    fs.writeFileSync(path.join(dir, RECIPIENTS_FILE), '{"recipients":{"javier":"creador@example.com"}}');
    expect(parseRecipientsConfig(readRecipientsFile(dir)).ok).toBe(true);
  });

  // Los correos no van al repositorio (es público): el archivo es gitignored, `tidy-root` no lo
  // mueve, y lo escribe el deploy con el secreto de la CI.
  it("el archivo es gitignored, está en KEEP y lo escribe el deploy", () => {
    const read = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");
    expect(read(".gitignore")).toMatch(/^\/creator_report\.json$/m);
    expect(read("scripts/tidy-root.mjs")).toContain('"creator_report.json"');
    const deploy = read("scripts/deploy-backend.sh");
    expect(deploy).toContain("CREATOR_REPORT_CONFIG=*)");
    expect(deploy).toContain('write_ci_secret creator_report.json "$secret_json"');
    const workflow = read(".github/workflows/deploy.yml");
    expect(workflow).toContain("CREATOR_REPORT_CONFIG: ${{ secrets.CREATOR_REPORT_CONFIG }}");
    expect(workflow).toMatch(/printf 'CREATOR_REPORT_CONFIG=%s\\n'/);
  });
});

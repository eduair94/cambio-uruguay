import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { checkBatch, checkerConfig, CheckerError } from "../../classes/wacheck/client";
import {
  checkerNumber, dueAt, nextRecord, pickDue, readVerdict, RECHECK_NO_DAYS, RECHECK_YES_DAYS, type WaCheckRecord,
} from "../../classes/wacheck/verdict";

const ROOT = path.resolve(__dirname, "../..");
const DAY = 86_400_000;
const NOW = Date.parse("2026-12-08T12:00:00Z");

const record = (over: Partial<WaCheckRecord> = {}): WaCheckRecord => ({
  phone: "+59899123456",
  status: "yes",
  type: "MOBILE",
  checkedAt: new Date(NOW - DAY).toISOString(),
  attemptAt: new Date(NOW - DAY).toISOString(),
  failures: 0,
  lastError: null,
  ...over,
});

describe("checkerNumber", () => {
  it("consulta celulares y fijos uruguayos en la forma de los jobs de contactos", () => {
    expect(checkerNumber("+59899123456")).toBe("59899123456");
    expect(checkerNumber("+59829012345")).toBe("59829012345");
    expect(checkerNumber("+59842012345")).toBe("59842012345");
  });
  it("no consulta el 0800 ni nada que no sea +598 bien formado", () => {
    for (const value of ["08002525", "099123456", "59899123456", "+5989912345", "+5491123456789", "", "+59890123456"]) {
      expect(checkerNumber(value)).toBeNull();
    }
  });
});

describe("readVerdict (respuestas reales del checker, 2026-12-08)", () => {
  it("success:false con rechecked es un SÍ: el lote falló y la sesión lo confirmó", () => {
    const entry = { success: false, number: "59898297150", hasWhatsapp: true, type: "MOBILE", rechecked: true };
    expect(readVerdict(entry)).toEqual({ status: "yes", type: "MOBILE", error: null });
  });
  it("un no de la base del checker (db) es un NO firme", () => {
    const entry = { success: false, number: "59899999999", hasWhatsapp: false, type: "MOBILE", error: "Whatsapp number doesn't exist", db: true };
    expect(readVerdict(entry).status).toBe("no");
  });
  it("success:true decide por hasWhatsapp", () => {
    expect(readVerdict({ success: true, hasWhatsapp: false, type: "FIXED_LINE" }).status).toBe("no");
    expect(readVerdict({ success: true, hasWhatsapp: true }).status).toBe("yes");
  });
  it("una consulta fallida no es un no", () => {
    for (const error of ["unverified", "NUMBER_UNAVAILABLE", "Batch processing failed after retries"]) {
      const verdict = readVerdict({ success: false, hasWhatsapp: false, error });
      expect(verdict.status).toBeNull();
      expect(verdict.error).toBe(error);
    }
    expect(readVerdict(undefined).status).toBeNull();
  });
});

describe("dueAt / pickDue", () => {
  it("un número nunca consultado vence ya", () => {
    expect(dueAt(undefined)).toBe(0);
  });
  it("el sí se revisa a los 60 días y el no a los 30", () => {
    const checked = NOW - DAY;
    expect(dueAt(record({ status: "yes" }))).toBe(checked + RECHECK_YES_DAYS * DAY);
    expect(dueAt(record({ status: "no" }))).toBe(checked + RECHECK_NO_DAYS * DAY);
  });
  it("tras una falla espera 1 h, 6 h, 24 h y después 3 días", () => {
    const attempt = NOW - 1000;
    const waits = [1, 6, 24, 72, 72].map(h => h * 3_600_000);
    waits.forEach((wait, i) => {
      expect(dueAt(record({ status: null, checkedAt: null, failures: i + 1, attemptAt: new Date(attempt).toISOString() }))).toBe(attempt + wait);
    });
  });
  it("primero los nunca vistos, después los vencidos del más viejo; sin repetir ni lo que no se consulta", () => {
    const records = new Map<string, WaCheckRecord>([
      ["+59899000001", record({ phone: "+59899000001", status: "no", checkedAt: new Date(NOW - 40 * DAY).toISOString() })],
      ["+59899000002", record({ phone: "+59899000002", status: "no", checkedAt: new Date(NOW - 31 * DAY).toISOString() })],
      ["+59899000003", record({ phone: "+59899000003", status: "yes", checkedAt: new Date(NOW - 10 * DAY).toISOString() })],
    ]);
    const phones = ["+59899000002", "+59899000003", "+59899000001", "+59899000009", "+59899000009", "08002525"];
    expect(pickDue(phones, records, NOW, 10)).toEqual(["+59899000009", "+59899000001", "+59899000002"]);
    expect(pickDue(phones, records, NOW, 2)).toEqual(["+59899000009", "+59899000001"]);
  });
});

describe("nextRecord", () => {
  const nowIso = new Date(NOW).toISOString();
  it("un veredicto pisa el anterior y pone las fallas en cero", () => {
    const next = nextRecord("+59899123456", record({ status: "no", failures: 2 }), { status: "yes", type: "MOBILE", error: null }, nowIso);
    expect(next).toMatchObject({ status: "yes", checkedAt: nowIso, attemptAt: nowIso, failures: 0, lastError: null });
  });
  it("una falla NUNCA borra el veredicto guardado", () => {
    const previous = record({ status: "yes" });
    const next = nextRecord("+59899123456", previous, { status: null, type: null, error: "unverified" }, nowIso);
    expect(next).toMatchObject({ status: "yes", checkedAt: previous.checkedAt, attemptAt: nowIso, failures: 1, lastError: "unverified" });
  });
});

const response = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) }) as unknown as Response;

describe("checkBatch", () => {
  const config = { url: "https://checker.test", key: "test-key" };

  it("manda la clave en la cabecera, el lote en el cuerpo y lee el array por número", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return response(200, [{ number: "59899000001", success: true, hasWhatsapp: true }, { number: "59899000002", success: true, hasWhatsapp: false }]);
    }) as unknown as typeof fetch;
    const out = await checkBatch(config, ["59899000001", "59899000002"], { fetchImpl });
    expect(calls[0]!.url).toBe("https://checker.test/bulk_check?noBanStatus=1");
    expect((calls[0]!.init.headers as Record<string, string>)["x-rapidapi-key"]).toBe("test-key");
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ numbers: ["59899000001", "59899000002"] });
    expect(out.get("59899000001")?.hasWhatsapp).toBe(true);
    expect(out.get("59899000002")?.hasWhatsapp).toBe(false);
  });

  it("reintenta un 503 y no reintenta una clave rechazada", async () => {
    let n = 0;
    const flaky = (async () => (++n < 3 ? response(503, { error: "no instance" }) : response(200, [{ number: "59899000001", success: true, hasWhatsapp: true }]))) as unknown as typeof fetch;
    const out = await checkBatch(config, ["59899000001"], { fetchImpl: flaky, backoffMs: 1 });
    expect(n).toBe(3);
    expect(out.size).toBe(1);

    const revoked = (async () => response(403, { code: "KEY_REVOKED" })) as unknown as typeof fetch;
    await expect(checkBatch(config, ["59899000001"], { fetchImpl: revoked, backoffMs: 1 })).rejects.toBeInstanceOf(CheckerError);
  });

  it("con el checker caído parte el lote tres veces como mucho y devuelve vacío", async () => {
    let n = 0;
    const down = (async () => {
      n++;
      return response(503, {});
    }) as unknown as typeof fetch;
    const numbers = Array.from({ length: 250 }, (_, i) => `598990${String(i).padStart(5, "0")}`);
    const out = await checkBatch(config, numbers, { fetchImpl: down, backoffMs: 1 });
    expect(out.size).toBe(0);
    // 4 intentos del lote + 2 por cada uno de los 2+4+8 pedazos.
    expect(n).toBe(4 + 2 * (2 + 4 + 8));
  });

  it("sin clave en el entorno no hay config", () => {
    expect(checkerConfig({})).toBeNull();
    expect(checkerConfig({ WHATSAPP_CHECKER_KEY: "k", WHATSAPP_CHECKER_URL: "https://x.test/" })).toEqual({ url: "https://x.test", key: "k" });
  });
});

describe("registro del job", () => {
  it("corre cada hora, no se reinicia solo y arranca con el deploy", () => {
    const apps: Array<{ name: string; script?: string; cron_restart?: string; autorestart?: boolean }> =
      require(path.join(ROOT, "ecosystem.config.js")).apps;
    const app = apps.find(a => a.name === "currency-wa-check");
    expect(app?.script).toBe("dist/sync_wa_check.js");
    expect(app?.cron_restart).toMatch(/^\d+ \* \* \* \*$/);
    expect(app?.autorestart).toBe(false);
    const deploy = fs.readFileSync(path.join(ROOT, "scripts/deploy-backend.sh"), "utf8");
    expect(deploy).toMatch(/OTHER_APPS=\([^)]*\bcurrency-wa-check\b/);
  });
  it("la clave no está en el repo: el job la lee del entorno", () => {
    const source = ["sync_wa_check.ts", "classes/wacheck/client.ts"].map(file => fs.readFileSync(path.join(ROOT, file), "utf8")).join("\n");
    expect(source).not.toMatch(/\bwapi?_[0-9a-f]{16,}/);
    expect(source).toMatch(/WHATSAPP_CHECKER_KEY/);
  });
});

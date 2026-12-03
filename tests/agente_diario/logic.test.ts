import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { BRANCH_PREFIX, branchFor, decide, isTransientNetwork, isUsageLimit, parsePr, protectedTouched, type PullRequest } from "../../scripts/agente-diario/logic.mjs";

const NOW = Date.parse("2026-12-03T16:00:00Z");
const pr = (over: Partial<PullRequest> = {}): PullRequest => ({
  state: "OPEN",
  isDraft: false,
  mergeable: "MERGEABLE",
  createdAt: "2026-12-03T15:30:00Z",
  statusCheckRollup: [{ name: "Unit tests", conclusion: "SUCCESS" }],
  ...over,
});

describe("decide: un PR propio termina mergeado o cerrado, nunca esperando a una persona", () => {
  it("marca listo un borrador", () => expect(decide(pr({ isDraft: true }), NOW).action).toBe("ready"));
  it("manda a arreglar el conflicto, también en un borrador: en conflicto no corre ningún check", () =>
    expect(decide(pr({ isDraft: true, mergeable: "CONFLICTING", statusCheckRollup: [] }), NOW)).toEqual({ action: "fix", reason: "conflicto con main" }));
  it("manda a arreglar un check en rojo y lo nombra", () =>
    expect(decide(pr({ statusCheckRollup: [{ name: "Lint", conclusion: "FAILURE" }] }), NOW).reason).toContain("Lint"));
  it("no reacciona al rojo de Playwright: si frena el merge, lo dice «Auto-approve + merge»", () => {
    expect(decide(pr({ statusCheckRollup: [{ name: "Playwright", conclusion: "FAILURE" }] }), NOW).action).toBe("wait");
    expect(decide(pr({ statusCheckRollup: [{ name: "Auto-approve + merge", conclusion: "FAILURE" }] }), NOW).action).toBe("fix");
  });
  it("relanza los checks que GitHub nunca lanzó, pero no antes de quince minutos", () => {
    expect(decide(pr({ statusCheckRollup: [] }), NOW).action).toBe("retrigger");
    expect(decide(pr({ statusCheckRollup: [], createdAt: "2026-12-03T15:55:00Z" }), NOW).action).toBe("wait");
  });
  it("reconoce los dos finales", () => {
    expect(decide(pr({ state: "MERGED" }), NOW).action).toBe("merged");
    expect(decide(pr({ state: "CLOSED" }), NOW).action).toBe("closed");
  });
});

describe("lo que el agente entrega", () => {
  it("rechaza un cambio a la compuerta, al deploy o a sí mismo", () => {
    expect(protectedTouched([".github/workflows/deploy.yml", "app/pages/index.vue", "scripts/agente-diario/prompt.md", "ecosystem.config.js"])).toEqual([
      ".github/workflows/deploy.yml",
      "scripts/agente-diario/prompt.md",
      "ecosystem.config.js",
    ]);
  });
  it("exige título con tipo y cuerpo, y descarta lo que no es una ruta", () => {
    const body = "x".repeat(100);
    expect(parsePr(JSON.stringify({ title: "fix(seo): algo", body, routes: ["/guias", "https://otro.com", 3] })).routes).toEqual(["/guias"]);
    expect(() => parsePr(JSON.stringify({ title: "algo", body }))).toThrow();
    expect(() => parsePr(JSON.stringify({ title: "fix(seo): algo", body: "" }))).toThrow();
  });
  it("distingue quedarse sin cupo de fallar", () => {
    expect(isUsageLimit("You've hit your weekly limit · resets Nov 28, 12pm (UTC)")).toBe(true);
    expect(isUsageLimit("You've hit your limit")).toBe(true);
    expect(isUsageLimit("el test pasó el límite de 155")).toBe(false);
  });
});

it("reintenta un corte de red y no una respuesta de GitHub", () => {
  expect(isTransientNetwork('Post "https://api.github.com/graphql": net/http: TLS handshake timeout')).toBe(true);
  expect(isTransientNetwork("HTTP 502: Bad Gateway")).toBe(true);
  expect(isTransientNetwork("HTTP 403: Resource not accessible by personal access token")).toBe(false);
});

describe("la compuerta de CI", () => {
  it("usa el mismo prefijo de rama que el ejecutor", () => {
    expect(branchFor("mejora", "2026-12-03")).toBe("diaria/2026-12-03-mejora");
    expect(fs.readFileSync(path.join(__dirname, "../../.github/workflows/deploy.yml"), "utf8")).toContain(`startsWith(github.event.pull_request.head.ref, '${BRANCH_PREFIX}')`);
  });
});

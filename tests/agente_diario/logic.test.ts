import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { BRANCH_PREFIX, branchFor, decide, dueErrand, isTransientNetwork, missingModes, parsePr, parseVerified, protectedTouched, verifiedDigest, type PullRequest } from "../../scripts/agente-diario/logic.mjs";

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
  it("tampoco al rojo de una partición del e2e: lo junta «Playwright»", () => {
    for (const name of ["E2E build", "E2E shard (3/4)", "E2E (un spec)"])
      expect(decide(pr({ statusCheckRollup: [{ name, conclusion: "FAILURE" }] }), NOW).action).toBe("wait");
  });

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
});

it("reintenta un corte de red y no una respuesta de GitHub", () => {
  expect(isTransientNetwork('Post "https://api.github.com/graphql": net/http: TLS handshake timeout')).toBe(true);
  expect(isTransientNetwork("HTTP 502: Bad Gateway")).toBe(true);
  expect(isTransientNetwork("HTTP 403: Resource not accessible by personal access token")).toBe(false);
});

it("vigilar nombra la corrida que hoy no terminó: un error o un PR viejo drenado no cuentan", () => {
  const history = [
    { day: "2026-12-02", mode: "pagina", result: "mergeado" },
    { day: "2026-12-03", mode: "pagina", result: "mergeado", drained: true },
    { day: "2026-12-03", mode: "pagina", result: "error" },
    { day: "2026-12-03", mode: "mejora", result: "sin-cambios" },
  ];
  expect(missingModes(`${history.map((entry) => JSON.stringify(entry)).join("\n")}\n`, "2026-12-03")).toEqual(["pagina"]);
  expect(missingModes("", "2026-12-03")).toEqual(["pagina", "mejora"]);
});

it("toma el encargo vencido más viejo y deja quietos los que no llegaron", () => {
  const files = ["hechos", "2026-12-20-autos.md", "2026-12-03-portada.md", "2026-12-10-tributos.md", "notas.md"];
  expect(dueErrand(files, "2026-12-12")).toBe("2026-12-03-portada.md");
  expect(dueErrand(files, "2026-12-02")).toBeUndefined();
});

describe("la pasada de verificación", () => {
  it("anota sólo rutas con un resultado conocido, con el día de hoy y la nota recortada", () => {
    const text = JSON.stringify([
      { route: "/renovar-cedula-de-identidad-uruguay", result: "aviso", note: ` ${"x".repeat(400)} ` },
      { route: "/guias/licencia", result: "ok" },
      { route: "https://otro.com/x", result: "ok" },
      { route: "/guias/aguinaldo", result: "perfecta" },
      "ruido",
    ]);
    const entries = parseVerified(text, "2026-12-21");
    expect(entries.map((entry) => `${entry.day} ${entry.route} ${entry.result}`)).toEqual(["2026-12-21 /renovar-cedula-de-identidad-uruguay aviso", "2026-12-21 /guias/licencia ok"]);
    expect(entries[0]?.note).toHaveLength(300);
    expect(entries[1]).not.toHaveProperty("note");
  });
  it("un archivo roto o con otra forma no anota nada ni frena la entrega", () => {
    expect(parseVerified("{no es json", "2026-12-21")).toEqual([]);
    expect(parseVerified('{"route": "/x", "result": "ok"}', "2026-12-21")).toEqual([]);
  });
  it("resume la última verificación de cada página, la más vieja arriba", () => {
    const history = [
      { day: "2026-12-10", route: "/b", result: "ok" },
      { day: "2026-12-05", route: "/a", result: "sin-fuente", note: "la ficha no cargó" },
      { day: "2026-12-21", route: "/b", result: "corregida" },
      { day: "2026-12-12", route: "/c", result: "ok" },
    ];
    expect(verifiedDigest(`${history.map((entry) => JSON.stringify(entry)).join("\n")}\n`)).toBe("2026-12-05 /a sin-fuente — la ficha no cargó\n2026-12-12 /c ok\n2026-12-21 /b corregida");
    expect(verifiedDigest("")).toBe("");
  });
});

describe("la compuerta de CI", () => {
  it("usa el mismo prefijo de rama que el ejecutor", () => {
    expect(branchFor("mejora", "2026-12-03")).toBe("diaria/2026-12-03-mejora");
    expect(fs.readFileSync(path.join(__dirname, "../../.github/workflows/deploy.yml"), "utf8")).toContain(`startsWith(github.event.pull_request.head.ref, '${BRANCH_PREFIX}')`);
  });
});

import { describe, expect, it } from "vitest";
import { planSeedWrite, readSeedFichas, seedDir } from "../../classes/apps-uy/seed";
import type { AppUyInput } from "../../classes/apps-uy/types";
import { planUpsert } from "../../classes/apps-uy/upsert";

// Una ficha que no valida haría fallar la carga del deploy entera: se ataja acá, antes del merge.
describe("fichas versionadas de apps hechas en Uruguay", () => {
  it("la carpeta existe", () => {
    expect(seedDir()).not.toBeNull();
  });

  it("cada archivo es una ficha válida que se llama como su slug", () => {
    const problems = readSeedFichas()
      .filter(f => f.errors.length)
      .map(f => `${f.file}: ${f.errors.join("; ")}`);
    expect(problems).toEqual([]);
  });
});

describe("carga automática de fichas", () => {
  const input: AppUyInput = {
    slug: "app-ficticia",
    status: "published",
    name: "App Ficticia",
    platforms: ["web"],
    category: "herramientas",
    summary: "Ficha ficticia para probar el catálogo.",
    tagline: "una app de prueba",
    howItWorks: [],
    features: [],
    audience: "Sólo se usa en las pruebas.",
    priceKind: null,
    uruguayBy: "hilo",
    origin: "Dato ficticio.",
    faq: [],
    sources: [],
    verifiedAt: "2026-12-14",
  };
  const now = "2026-12-14T10:00:00Z";
  const previous = (status: AppUyInput["status"]) => planUpsert(null, { ...input, status }, now, "test").doc;

  it("una alta publicada se inserta sin poder reemplazar otra ficha con el mismo slug", () => {
    expect(planSeedWrite(null, input, now)).toMatchObject({
      kind: "insert",
      filter: { slug: input.slug },
      doc: { status: "published" },
      changed: ["alta"],
    });
  });

  it.each(["published", "draft", "hidden"] as const)("una ficha retirada queda intacta con JSON %s", status => {
    const hidden = previous("hidden");
    expect(planSeedWrite(hidden, { ...input, status, name: "Nuevo texto" }, now)).toBeNull();
    expect(hidden.status).toBe("hidden");
  });

  it("un reemplazo sólo coincide si el estado no cambió desde la lectura", () => {
    const write = planSeedWrite(previous("published"), { ...input, name: "Nuevo texto" }, now);
    expect(write).toMatchObject({
      kind: "replace",
      filter: { slug: input.slug, status: "published" },
      changed: ["name"],
    });
    expect(previous("hidden")).not.toMatchObject(write!.filter);
  });

  it("puede publicar un borrador y omite las fichas sin cambios", () => {
    expect(planSeedWrite(previous("draft"), input, now)).toMatchObject({
      kind: "replace",
      filter: { status: "draft" },
      doc: { status: "published" },
    });
    expect(planSeedWrite(previous("published"), input, now)).toBeNull();
  });

  it("la carga manual sigue permitiendo la republicación explícita", () => {
    const hidden = previous("hidden");
    const restore = planUpsert(hidden, input, now, "script");
    expect(restore.changed).toEqual(["status"]);
    expect(restore.doc.status).toBe("published");
    expect(planSeedWrite(restore.doc, input, now)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import { diffRegistry, isListComplete, type FetchedInstitution, type StoredInstitution } from "../../classes/bcuregistry/diff";
import type { BranchDetail, InstitutionPage } from "../../classes/bcuregistry/parse";

const T0 = "2026-12-10T11:19:00.000Z";
const T1 = "2026-12-11T11:19:00.000Z";

const branch = (n: string, address = `Calle ${n} 100`): BranchDetail => ({
  n,
  name: `Sucursal ${n}`,
  address,
  locality: "MONTEVIDEO",
  department: "MONTEVIDEO",
  phone: "",
  email: "",
  hours: "",
  notes: "",
  openedAt: null,
  closedAt: null,
});
const page = (over: Partial<InstitutionPage> = {}): InstitutionPage => ({
  razonSocial: "BLEIS S.A.",
  estado: "Activa",
  nombreFantasia: "CAMBIO MATRIZ",
  address: "Sarandi 556",
  phone: "29150800",
  website: "https://www.cambiomatriz.com.uy",
  email: "",
  branchNumbers: [],
  ...over,
});
const fetched = (nroinst: string, branches: BranchDetail[] | null, over: Partial<FetchedInstitution> = {}): FetchedInstitution => ({
  nroinst,
  category: "casa",
  razonSocial: "BLEIS S.A.",
  page: page(),
  branches,
  ...over,
});

function baseline(list: FetchedInstitution[]): StoredInstitution[] {
  return diffRegistry({ prev: [], fetched: list, listsComplete: { casa: true }, now: T0 }).institutions;
}

describe("diffRegistry", () => {
  it("la primera corrida es línea de base: guarda todo y no escribe eventos", () => {
    const r = diffRegistry({ prev: [], fetched: [fetched("2467", [branch("1")])], listsComplete: { casa: true }, now: T0 });
    expect(r.baseline).toBe(true);
    expect(r.events).toEqual([]);
    expect(r.institutions[0]).toMatchObject({ nroinst: "2467", status: "active", firstSeenAt: T0, nombreFantasia: "CAMBIO MATRIZ" });
    expect(r.institutions[0].branches[0]).toMatchObject({ n: "1", status: "active", firstSeenAt: T0 });
  });

  it("anota apertura, cierre y mudanza de sucursales", () => {
    const prev = baseline([fetched("2467", [branch("1"), branch("2")]), fetched("9999", [])]);
    const r = diffRegistry({
      prev,
      fetched: [fetched("2467", [branch("1", "Rincón 500"), branch("3")]), fetched("9999", [])],
      listsComplete: { casa: true },
      now: T1,
    });
    const types = r.events.map((e) => `${e.type}:${e.branch?.n}`).sort();
    expect(types).toEqual(["branch_closed:2", "branch_moved:1", "branch_opened:3"]);
    const inst = r.institutions.find((i) => i.nroinst === "2467")!;
    expect(inst.branches.find((b) => b.n === "2")).toMatchObject({ status: "closed", closedSeenAt: T1 });
    expect(r.events.find((e) => e.type === "branch_moved")).toMatchObject({ from: "Calle 1 100", to: "Rincón 500" });
  });

  it("una mudanza borra el punto del mapa para volver a geocodificar", () => {
    const prev = baseline([fetched("2467", [branch("1")])]);
    prev[0].branches[0].geo = { lat: -34.9, lng: -56.2, source: "google-geocode", query: "q", formatted: "f", at: T0 };
    const r = diffRegistry({ prev, fetched: [fetched("2467", [branch("1", "Otra 200")])], listsComplete: { casa: true }, now: T1 });
    expect(r.institutions[0].branches[0].geo).toBeNull();
  });

  it("no abre ni cierra sucursales si alguna no se pudo leer", () => {
    const prev = baseline([fetched("2467", [branch("1"), branch("2")])]);
    const r = diffRegistry({ prev, fetched: [fetched("2467", null)], listsComplete: { casa: true }, now: T1 });
    expect(r.events).toEqual([]);
    expect(r.institutions[0].branches.every((b) => b.status === "active")).toBe(true);
  });

  it("una ficha sin ninguna sucursal no cierra las que había", () => {
    const prev = baseline([fetched("2467", [branch("1")])]);
    const r = diffRegistry({ prev, fetched: [fetched("2467", [])], listsComplete: { casa: true }, now: T1 });
    expect(r.events).toEqual([]);
    expect(r.institutions[0].branches[0].status).toBe("active");
  });

  it("da de baja una institución sólo si la lista se leyó completa", () => {
    const prev = baseline([fetched("2467", []), fetched("2360", [])]);
    const partial = diffRegistry({ prev, fetched: [fetched("2467", [])], listsComplete: { casa: false }, now: T1 });
    expect(partial.events).toEqual([]);
    expect(partial.institutions.find((i) => i.nroinst === "2360")?.status).toBe("active");

    const full = diffRegistry({ prev, fetched: [fetched("2467", [])], listsComplete: { casa: true }, now: T1 });
    expect(full.events.map((e) => e.type)).toEqual(["institution_removed"]);
    expect(full.institutions.find((i) => i.nroinst === "2360")).toMatchObject({ status: "removed", removedAt: T1 });
  });

  it("anota altas, regresos y cambios de datos; un campo vacío no borra lo sabido", () => {
    const prev = baseline([fetched("2467", [])]);
    prev[0].status = "removed";
    const r = diffRegistry({
      prev,
      fetched: [fetched("2467", [], { page: page({ website: "https://matriz.uy", phone: "" }) }), fetched("2692", [])],
      listsComplete: { casa: true },
      now: T1,
    });
    const types = r.events.map((e) => `${e.type}:${e.nroinst}${e.field ? ":" + e.field : ""}`).sort();
    expect(types).toEqual(["institution_added:2692", "institution_changed:2467:website", "institution_returned:2467"]);
    expect(r.institutions.find((i) => i.nroinst === "2467")?.phone).toBe("29150800");
  });

  it("la sucursal nueva de una institución nueva no se anota como apertura", () => {
    const prev = baseline([fetched("2467", [])]);
    const r = diffRegistry({ prev, fetched: [fetched("2467", []), fetched("2692", [branch("1")])], listsComplete: { casa: true }, now: T1 });
    expect(r.events.map((e) => e.type)).toEqual(["institution_added"]);
  });
});

describe("isListComplete", () => {
  it("exige todas las páginas y al menos el 60 % de lo activo guardado", () => {
    expect(isListComplete(43, true, 43)).toBe(true);
    expect(isListComplete(30, false, 43)).toBe(false);
    expect(isListComplete(20, true, 43)).toBe(false);
    expect(isListComplete(0, true, 0)).toBe(false);
    expect(isListComplete(43, true, 0)).toBe(true);
  });
});

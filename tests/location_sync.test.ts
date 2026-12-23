import { describe, expect, it } from "vitest";
import {
  branchAddressChanged,
  branchCoordsUpdate,
  locationSlug,
  reconcileLocationIds,
  reopenedByPin,
} from "../classes/location_sync";

describe("location reconciliation", () => {
  it("closes only managed active locations missing from the official source", () => {
    const result = reconcileLocationIds(
      [
        { id: "1137-1", status: 1 },
        { id: "1137-2", status: 1 },
        { id: "manual-santander", status: 1 },
      ],
      ["1137-1"],
      "bcu",
      (id) => id.startsWith("1137-")
    );

    expect(result.idsToClose).toEqual(["1137-2"]);
    expect(result.currentStatusById.get("1137-1")).toBe(1);
  });

  it("preserves manual closures and reopens source-managed closures", () => {
    const result = reconcileLocationIds(
      [
        { id: "oca-centro", status: 0 },
        {
          id: "oca-cordon",
          status: 0,
          closedSource: "oca-official",
        },
      ],
      ["oca-centro", "oca-cordon"],
      "oca-official",
      (id) => id.startsWith("oca-")
    );

    expect(result.currentStatusById.get("oca-centro")).toBe(0);
    expect(result.currentStatusById.get("oca-cordon")).toBe(1);
  });

  it("reopens a manual closure only when a person verified the branch open afterwards", () => {
    const pin = { latitude: -34.9, longitude: -56.2, source: "research" as const, checkedAt: "2026-12-23" };
    expect(reopenedByPin({ status: 0 }, pin)).toBe(true);
    expect(reopenedByPin({ status: 0, closedAt: new Date("2026-12-20T12:00:00Z") }, pin)).toBe(true);
    expect(reopenedByPin({ status: 0, closedAt: new Date("2026-12-23T12:00:00Z") }, pin)).toBe(false);
    expect(reopenedByPin({ status: 0 }, { ...pin, source: "google-geocode" })).toBe(false);
    expect(reopenedByPin({ status: 0 }, null)).toBe(false);
    expect(reopenedByPin({ status: 1 }, pin)).toBe(false);

    const closed = [{ id: "2566-15", status: 0 }, { id: "2566-16", status: 0 }];
    const result = reconcileLocationIds(closed, ["2566-15", "2566-16"], "bcu", () => true, new Set(["2566-16"]));
    expect(result.currentStatusById.get("2566-15")).toBe(0);
    expect(result.currentStatusById.get("2566-16")).toBe(1);
  });

  it("builds stable accent-free ids", () => {
    expect(locationSlug("Nueva Sucursal San José")).toBe(
      "nueva-sucursal-san-jose"
    );
  });
});

// Indumex Colonia (2558-10), 21/12/2026: el BCU la pasó del shopping a la terminal y el mapa la
// siguió dibujando en el shopping, a un kilómetro.
describe("branchCoordsUpdate", () => {
  const stored = { Direccion: "Acceso Estacionamiento (LUC Nº 3)", latitude: -34.4656, longitude: -57.8348 };
  const terminal = "Terminal de Ómnibus de Colonia - Buenos Aires S/N";
  const google = { latitude: -34.4725, longitude: -57.8427, source: "google-geocode" as const };

  it("no confunde un cambio de tildes o signos con una mudanza", () => {
    expect(branchAddressChanged("Sarandí 556 - ", "SARANDI 556")).toBe(false);
    expect(branchAddressChanged("", terminal)).toBe(false);
    expect(branchAddressChanged(stored.Direccion, terminal)).toBe(true);
  });

  it("una mudanza reemplaza el punto viejo, o lo borra si no hay uno nuevo", () => {
    expect(branchCoordsUpdate(stored, terminal, google)).toMatchObject({ latitude: -34.4725, longitude: -57.8427 });
    expect(branchCoordsUpdate(stored, terminal, null)).toMatchObject({ latitude: null, longitude: null });
  });

  it("sin nadie que geocodifique (los bancos) no borra el punto", () => {
    expect(branchCoordsUpdate(stored, terminal)).toEqual({});
  });

  it("sin mudanza, Google sólo completa lo que falta y el pin a mano manda", () => {
    expect(branchCoordsUpdate(stored, stored.Direccion, google)).toEqual({});
    expect(branchCoordsUpdate({ Direccion: terminal }, terminal, google)).toMatchObject({ coordsSource: "google-geocode" });
    expect(branchCoordsUpdate(stored, stored.Direccion, { ...google, source: "research" })).toMatchObject({ coordsSource: "research", latitude: -34.4725 });
  });
});

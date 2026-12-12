import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  ML_ACCOUNT_WINDOW_MS,
  ML_LIMIT_RETRY_MS,
  accountFreeAt,
  emptyAccountState,
  emptyAccountsState,
  extraAccountLabel,
  loadSessionAccounts,
  pickVertical,
} from "../../classes/autos/contacts/mlAccounts";

const T0 = Date.parse("2026-12-12T09:37:09Z");
const iso = (ms: number) => new Date(ms).toISOString();

describe("accountFreeAt", () => {
  it("una cuenta sin historia está libre", () => {
    expect(accountFreeAt(emptyAccountState(), 0, T0)).toBe(0);
  });

  it("reveló y no cobró límite después: sigue libre (puede tener más cupo)", () => {
    const state = { ...emptyAccountState(), revealAt: iso(T0), limitAt: iso(T0 - 3_600_000) };
    expect(accountFreeAt(state, 0, T0 + 60_000)).toBe(0);
  });

  it("reveló y cobró el límite: espera las 24 h de su revelación, no las 2 h del límite", () => {
    const state = { ...emptyAccountState(), revealAt: iso(T0), limitAt: iso(T0 + 10_000) };
    const free = T0 + ML_ACCOUNT_WINDOW_MS;
    // Lo que le pasó a autos del 10 al 12/12: llegar 20 minutos antes no sirve.
    expect(accountFreeAt(state, 0, T0 + 24 * 3_600_000 - 20 * 60_000)).toBe(free);
    expect(accountFreeAt(state, 0, free)).toBe(0);
  });

  it("un límite sin revelación nuestra (la cuenta se usó a mano) se vuelve a probar en 2 h", () => {
    const state = { ...emptyAccountState(), limitAt: iso(T0) };
    expect(accountFreeAt(state, 0, T0 + 60_000)).toBe(T0 + ML_LIMIT_RETRY_MS);
    expect(accountFreeAt(state, 0, T0 + ML_LIMIT_RETRY_MS)).toBe(0);
  });

  it("una revelación vieja no alarga la espera de un límite nuevo más allá de 2 h", () => {
    const state = { ...emptyAccountState(), revealAt: iso(T0 - 3 * 86_400_000), limitAt: iso(T0) };
    expect(accountFreeAt(state, 0, T0 + 60_000)).toBe(T0 + ML_LIMIT_RETRY_MS);
  });

  it("sesión caída: espera cookies nuevas, y las nuevas la reabren", () => {
    const state = { ...emptyAccountState(), sessionInvalidAt: iso(T0) };
    expect(accountFreeAt(state, T0 - 86_400_000, T0 + 86_400_000)).toBe(Infinity);
    expect(accountFreeAt(state, T0 + 1_000, T0 + 2_000)).toBe(0);
  });
});

describe("pickVertical", () => {
  const both = { cars: true, properties: true };

  it("sin historia empieza por autos", () => {
    expect(pickVertical(emptyAccountsState().verticals, both)).toBe("cars");
  });

  it("le da el número al que hace más que no recibe", () => {
    const verticals = { cars: { lastOkAt: iso(T0) }, properties: { lastOkAt: iso(T0 - 86_400_000) } };
    expect(pickVertical(verticals, both)).toBe("properties");
    expect(pickVertical({ ...verticals, properties: { lastOkAt: iso(T0 + 1) } }, both)).toBe("cars");
  });

  it("el que nunca recibió va antes que cualquiera que sí", () => {
    expect(pickVertical({ cars: { lastOkAt: iso(T0) }, properties: { lastOkAt: null } }, both)).toBe("properties");
  });

  it("sin avisos esperando en un vertical, va al otro; sin ninguno, null", () => {
    const verticals = { cars: { lastOkAt: iso(T0) }, properties: { lastOkAt: null } };
    expect(pickVertical(verticals, { cars: true, properties: false })).toBe("cars");
    expect(pickVertical(verticals, { cars: false, properties: false })).toBeNull();
  });
});

describe("loadSessionAccounts", () => {
  let dir = "";
  afterEach(() => {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    dir = "";
  });

  const cookie = (name: string) => ({ name, value: "x", domain: ".mercadolibre.com.uy", path: "/" });

  it("la principal y las ml-cookies-<N>.json, en orden; sin cookies válidas no hay cuenta", () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "ml-accounts-"));
    fs.writeFileSync(path.join(dir, "ml-cookies.json"), JSON.stringify([cookie("ssid")]));
    fs.writeFileSync(path.join(dir, "ml-cookies-10.json"), JSON.stringify([cookie("a")]));
    fs.writeFileSync(path.join(dir, "ml-cookies-2.json"), JSON.stringify([cookie("b")]));
    fs.writeFileSync(path.join(dir, "ml-cookies-3.json"), JSON.stringify([{ name: "c", value: "x", domain: ".google.com" }]));
    fs.writeFileSync(path.join(dir, "ml-cookies-x.json"), JSON.stringify([cookie("d")]));
    const accounts = loadSessionAccounts(dir, path.join(dir, "ml-cookies.json"));
    expect(accounts.map(account => account.label)).toEqual(["principal", "2", "10"]);
    expect(accounts.every(account => account.changedAt > 0)).toBe(true);
  });

  it("extraAccountLabel sólo acepta el número", () => {
    expect(extraAccountLabel("ml-cookies-2.json")).toBe("2");
    expect(extraAccountLabel("ml-cookies.json")).toBeNull();
    expect(extraAccountLabel("ml-cookies-2.json.bak")).toBeNull();
  });
});

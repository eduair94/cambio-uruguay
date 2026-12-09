import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { fetchProfile, CheckerError } from "../../classes/wacheck/client";
import { nextProfileState, pickProfile, pickProfilesDue, profileDueAt, PROFILE_REFRESH_DAYS } from "../../classes/wacheck/profile";
import type { WaCheckRecord } from "../../classes/wacheck/verdict";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-09T12:00:00Z");

// La forma de `GET /number/{n}` medida el 2026-12-09 con dos inmobiliarias reales; los valores son
// inventados (el repo es público).
const business = {
  number: "59899000001",
  exists: true,
  about: "",
  pushname: "Inmobiliaria Ejemplo",
  isBusiness: true,
  isEnterprise: false,
  isVerified: false,
  hasUrlImage: true,
  urlImage: "https://whatsapp-db.checkleaked.com/59899000001.jpg",
  profilePic: "https://pps.whatsapp.net/v/t61/firmada.jpg?oh=x&oe=y",
  aboutHistory: [],
  faceAnalysis: { people: [{ age: 40, gender: "male", ethnicity: "x" }], description: "una persona" },
  businessProfile: {
    displayName: "Inmobiliaria Ejemplo",
    description: "Alquiler y venta de inmuebles",
    categories: [{ id: "Real Estate", localized_display_name: "Real Estate" }],
    email: "contacto@ejemplo.com.uy",
    website: ["https://ejemplo.com.uy", "https://otro@gmail.com", "nada"],
    address: "Calle Falsa 123",
    latitude: 0,
    longitude: 0,
    location: { type: "Point", coordinates: [-56.17, -34.88] },
    businessHours: {
      config: {
        mon: { mode: "specific_hours", hours: [{ open_time: 540, close_time: 1080 }] },
        tue: { mode: "specific_hours", hours: [] },
        sat: { mode: "open_24h", hours: [] },
        sun: { mode: "closed" },
      },
      timezone: "America/Montevideo",
    },
    memberSinceTs: 1643149637,
    verifiedLevel: "low",
    isOfficial: false,
    linkedToFacebook: false,
  },
};

describe("pickProfile", () => {
  it("toma el perfil comercial de una empresa, campo por campo", () => {
    const profile = pickProfile(business)!;
    expect(profile).toMatchObject({
      name: "Inmobiliaria Ejemplo",
      about: null,
      photoUrl: "https://whatsapp-db.checkleaked.com/59899000001.jpg",
      isBusiness: true,
    });
    expect(profile.business).toEqual({
      name: "Inmobiliaria Ejemplo",
      description: "Alquiler y venta de inmuebles",
      categories: ["Real Estate"],
      email: "contacto@ejemplo.com.uy",
      // «https://otro@gmail.com» es un correo escrito en el campo de la web: no es un sitio.
      websites: ["https://ejemplo.com.uy/"],
      address: "Calle Falsa 123",
      location: null,
      // «specific_hours» sin franjas es «no cargó el horario» y no se publica.
      hours: { mon: "09:00–18:00", sat: "open_24h", sun: "closed" },
      memberSince: "2022-01-25T22:27:17.000Z",
      verifiedLevel: "low",
      official: false,
      linkedToFacebook: false,
    });
  });

  it("nunca guarda el análisis facial, la foto firmada ni campos que no estén en la lista", () => {
    const stored = JSON.stringify(pickProfile({ ...business, carrier: { name: "x" }, leakedData: [1], isBlocked: true }));
    for (const banned of ["faceAnalysis", "ethnicity", "gender", "pps.whatsapp.net", "leakedData", "carrier", "isBlocked"]) {
      expect(stored).not.toContain(banned);
    }
  });

  it("de una cuenta personal: nombre, «info» y su historial del más nuevo al más viejo, sin perfil comercial", () => {
    const profile = pickProfile({
      exists: true,
      pushname: "Ana",
      about: "Disponible",
      isBusiness: false,
      hasUrlImage: false,
      urlImage: "https://whatsapp-db.checkleaked.com/x.jpg",
      businessProfile: { displayName: "no debería leerse" },
      aboutHistory: [
        { about: "Vieja", date: "2025-01-01T00:00:00Z" },
        { about: "  ", date: "2025-06-01T00:00:00Z" },
        { about: "Nueva", date: "2026-01-01T00:00:00Z" },
      ],
    })!;
    expect(profile).toMatchObject({ name: "Ana", about: "Disponible", photoUrl: null, isBusiness: false, business: null });
    expect(profile.aboutHistory.map(item => item.about)).toEqual(["Nueva", "Vieja"]);
  });

  it("un número que ya no está en WhatsApp no tiene perfil", () => {
    expect(pickProfile({ exists: false, code: "NUMBER_NOT_FOUND" })).toBeNull();
    expect(pickProfile(null)).toBeNull();
  });

  it("una ubicación marcada de verdad sí se guarda", () => {
    const profile = pickProfile({ ...business, businessProfile: { ...business.businessProfile, latitude: -34.9, longitude: -56.16 } })!;
    expect(profile.business?.location).toEqual({ lat: -34.9, lng: -56.16 });
  });
});

const record = (over: Partial<WaCheckRecord & Record<string, unknown>> = {}) => ({
  phone: "+59899000001",
  status: "yes" as const,
  type: "MOBILE",
  checkedAt: new Date(NOW - DAY).toISOString(),
  attemptAt: new Date(NOW - DAY).toISOString(),
  failures: 0,
  lastError: null,
  ...over,
});

describe("cola de perfiles", () => {
  it("sólo números con WhatsApp; el nunca leído vence ya y el leído al mes", () => {
    expect(profileDueAt(record({ status: "no" }))).toBe(Number.POSITIVE_INFINITY);
    expect(profileDueAt(record({ status: null }))).toBe(Number.POSITIVE_INFINITY);
    expect(profileDueAt(record())).toBe(0);
    const at = NOW - 3 * DAY;
    expect(profileDueAt(record({ profileAt: new Date(at).toISOString() }))).toBe(at + PROFILE_REFRESH_DAYS * DAY);
  });

  it("tras una falla espera 6 h, 24 h y después 3 días", () => {
    const attempt = NOW - 1000;
    [6, 24, 72, 72].forEach((hours, i) => {
      const r = record({ profileFailures: i + 1, profileAttemptAt: new Date(attempt).toISOString() });
      expect(profileDueAt(r)).toBe(attempt + hours * 3_600_000);
    });
  });

  it("primero los nunca leídos, después los más viejos, con tope", () => {
    const records = [
      record({ phone: "+59899000003", profileAt: new Date(NOW - 40 * DAY).toISOString() }),
      record({ phone: "+59899000002" }),
      record({ phone: "+59899000004", profileAt: new Date(NOW - 2 * DAY).toISOString() }),
      record({ phone: "+59899000005", status: "no" }),
    ];
    expect(pickProfilesDue(records, NOW, 10)).toEqual(["+59899000002", "+59899000003"]);
    expect(pickProfilesDue(records, NOW, 1)).toEqual(["+59899000002"]);
  });

  it("una falla nunca borra el perfil guardado", () => {
    const profile = pickProfile(business);
    const previous = { profile, profileAt: "2026-11-01T00:00:00.000Z", profileFailures: 0 };
    const failed = nextProfileState(previous, { error: "HTTP 503" }, "2026-12-09T12:00:00.000Z");
    expect(failed).toMatchObject({ profile, profileAt: "2026-11-01T00:00:00.000Z", profileFailures: 1, profileError: "HTTP 503" });
    const ok = nextProfileState(failed, { profile: null }, "2026-12-09T13:00:00.000Z");
    expect(ok).toMatchObject({ profile: null, profileAt: "2026-12-09T13:00:00.000Z", profileFailures: 0, profileError: null });
  });
});

const response = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) }) as unknown as Response;

describe("fetchProfile", () => {
  const config = { url: "https://checker.test", key: "test-key" };

  it("pide /number/{n} con la clave en la cabecera y toma el 404 como respuesta", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push(url);
      expect((init.headers as Record<string, string>)["x-rapidapi-key"]).toBe("test-key");
      return response(404, { exists: false, code: "NUMBER_NOT_FOUND" });
    }) as unknown as typeof fetch;
    expect(await fetchProfile(config, "59899000001", { fetchImpl })).toEqual({ exists: false, code: "NUMBER_NOT_FOUND" });
    expect(calls).toEqual(["https://checker.test/number/59899000001"]);
  });

  it("reintenta un 503 y corta en seco con la clave rechazada", async () => {
    let n = 0;
    const flaky = (async () => (++n < 2 ? response(503, {}) : response(200, business))) as unknown as typeof fetch;
    expect(await fetchProfile(config, "59899000001", { fetchImpl: flaky, backoffMs: 1 })).toMatchObject({ isBusiness: true });
    const revoked = (async () => response(401, { code: "KEY_REVOKED" })) as unknown as typeof fetch;
    await expect(fetchProfile(config, "59899000001", { fetchImpl: revoked, backoffMs: 1 })).rejects.toBeInstanceOf(CheckerError);
  });
});

describe("el job no escribe nombres en el log", () => {
  it("el dry-run imprime la clase de cuenta, no el nombre ni la «info»", () => {
    const source = fs.readFileSync(path.resolve(__dirname, "../../sync_wa_check.ts"), "utf8");
    expect(source).not.toMatch(/console\.log\([^)]*profile\.(name|about)\b/);
  });
});

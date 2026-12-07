import { describe, expect, it } from "vitest";
import { classifyMlAnswer, parseMlWhatsapp, parseSessionCookies } from "../../classes/autos/contacts/mlSession";

/** Respuestas reales del 2026-12-07, con los números cambiados por sintéticos. */
describe("parseMlWhatsapp", () => {
  it("lee el número del target de wa.me y lo pasa a +598", () => {
    expect(parseMlWhatsapp({ whatsapp: { target: "https://wa.me/59899123456?text=Hola%2C%20tengo" } })).toEqual({
      value: "+59899123456",
      mobile: true,
    });
    expect(parseMlWhatsapp({ whatsapp: { target: "https://wa.me/59829012345" } })).toEqual({
      value: "+59829012345",
      mobile: false,
    });
  });

  it("acepta el número sin el 598 y el 0800", () => {
    expect(parseMlWhatsapp({ whatsapp: { target: "https://wa.me/59891665337?text=x" } })?.value).toBe("+59891665337");
    expect(parseMlWhatsapp({ whatsapp: { target: "https://wa.me/99123456" } })?.value).toBe("+59899123456");
  });

  it("no inventa: vacío, otro país, un fijo incompleto o un 0800 que wa.me no lleva", () => {
    expect(parseMlWhatsapp(null)).toBeNull();
    expect(parseMlWhatsapp({})).toBeNull();
    expect(parseMlWhatsapp({ whatsapp: { target: "https://wa.me/5511999999999" } })).toBeNull();
    expect(parseMlWhatsapp({ whatsapp: { target: "https://wa.me/5981234" } })).toBeNull();
    expect(parseMlWhatsapp({ whatsapp: { target: "https://wa.me/59808001234" } })?.value).toBe("+59808001234");
  });
});

describe("classifyMlAnswer", () => {
  it("distingue el cupo agotado, el captcha y la respuesta buena", () => {
    expect(classifyMlAnswer(200, { success: false, display_message: "Superaste el límite de contactos diarios. Vuelve a intentarlo mañana." })).toBe("limit");
    expect(classifyMlAnswer(200, { recaptcha: { public_key: "6Lfx" }, success: false })).toBe("captcha");
    expect(classifyMlAnswer(200, { success: true, whatsapp: { target: "https://wa.me/59899123456" } })).toBe("ok");
  });

  it("sin respuesta o con un 403 no es un número", () => {
    expect(classifyMlAnswer(null, null)).toBe("empty");
    expect(classifyMlAnswer(403, null)).toBe("empty");
    expect(classifyMlAnswer(200, { success: true })).toBe("empty");
  });
});

describe("parseSessionCookies", () => {
  const cookie = {
    name: "ssid",
    value: "ghy-1",
    domain: ".mercadolibre.com.uy",
    path: "/",
    secure: true,
    httpOnly: true,
    sameSite: "no_restriction",
  };

  it("deja las de Mercado Libre con un SameSite que Chrome acepta", () => {
    expect(parseSessionCookies([cookie])).toEqual([
      { ...cookie, secure: true, httpOnly: true, sameSite: "None" },
    ]);
    expect(parseSessionCookies([{ ...cookie, sameSite: "lax", secure: false }])[0]).toMatchObject({
      sameSite: "Lax",
      secure: false,
    });
  });

  it("descarta otros dominios, cookies sin valor y un archivo que no es una lista", () => {
    expect(
      parseSessionCookies([
        { ...cookie, domain: "evil.example" },
        { ...cookie, value: "" },
        { ...cookie, domain: "www.mercadolibre.com.uy" },
      ]).map(item => item.domain)
    ).toEqual(["www.mercadolibre.com.uy"]);
    expect(parseSessionCookies(null)).toEqual([]);
    expect(parseSessionCookies({ cookies: [cookie] })).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { parseIcCookies, parseIcPhone, parseOwnerWhatsapp } from "../../classes/propertycontacts/infocasas";

describe("parseIcPhone", () => {
  it("normaliza las formas reales del sitio", () => {
    expect(parseIcPhone(" 098813646")).toBe("+59898813646");
    expect(parseIcPhone("+598 97 090 772")).toBe("+59897090772");
    expect(parseIcPhone("(+598) 2901 2345")).toBe("+59829012345");
    expect(parseIcPhone("59891665337")).toBe("+59891665337");
    expect(parseIcPhone("2400 1234")).toBe("+59824001234");
  });

  it("no inventa: otro país, un 0800 o basura quedan afuera", () => {
    expect(parseIcPhone("+55 11 99999-9999")).toBeNull();
    expect(parseIcPhone("09881")).toBeNull();
    expect(parseIcPhone("hola")).toBeNull();
    expect(parseIcPhone(null)).toBeNull();
    expect(parseIcPhone(undefined)).toBeNull();
  });
});

describe("parseOwnerWhatsapp", () => {
  const html = `<script>{"owner":{"id":1,"whatsapp_phone":" 098813646","has_whatsapp":true,"subsidiaries":[]}}</script>`;

  it("saca el respaldo del JSON del aviso", () => {
    expect(parseOwnerWhatsapp(html)).toEqual({ phone: "+59898813646", hasWhatsapp: true });
  });

  it("sin has_whatsapp o sin número no promete nada", () => {
    expect(parseOwnerWhatsapp(html.replace('"has_whatsapp":true', '"has_whatsapp":false'))).toEqual({
      phone: "+59898813646",
      hasWhatsapp: false,
    });
    expect(parseOwnerWhatsapp(`{"owner":{"id":1}}`)).toEqual({ phone: null, hasWhatsapp: false });
    expect(parseOwnerWhatsapp("")).toEqual({ phone: null, hasWhatsapp: false });
  });
});

describe("parseIcCookies", () => {
  const cookie = {
    name: "frontend_token",
    value: "abc",
    domain: ".infocasas.com.uy",
    path: "/",
    secure: true,
    httpOnly: false,
    sameSite: "no_restriction",
  };

  it("deja las de InfoCasas con un SameSite aceptable para Chrome", () => {
    expect(parseIcCookies([cookie])).toEqual([{ ...cookie, secure: true, sameSite: "None" }]);
    expect(parseIcCookies([{ ...cookie, sameSite: "lax", secure: false }])[0]).toMatchObject({
      sameSite: "Lax",
      secure: false,
    });
  });

  it("descarta otros dominios y cookies sin valor", () => {
    expect(
      parseIcCookies([
        { ...cookie, domain: "evil.example" },
        { ...cookie, value: "" },
        { ...cookie, name: "" },
        { ...cookie, domain: "www.infocasas.com.uy" },
      ]).map(item => item.domain),
    ).toEqual(["www.infocasas.com.uy"]);
    expect(parseIcCookies({ cookies: [cookie] })).toEqual([]);
  });
});

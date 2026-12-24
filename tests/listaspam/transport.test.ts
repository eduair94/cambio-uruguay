import { afterEach, describe, expect, it } from "vitest";
import { transport, reportUrl } from "../../classes/listaspam/fetch";
import { normalizePhone } from "../../classes/listaspam/parse";

describe("transporte", () => {
  const original = process.env.LISTASPAM_TRANSPORT;
  afterEach(() => {
    if (original === undefined) delete process.env.LISTASPAM_TRANSPORT;
    else process.env.LISTASPAM_TRANSPORT = original;
  });

  it("el navegador es el transporte por defecto: el pase está atado al cliente", () => {
    delete process.env.LISTASPAM_TRANSPORT;
    expect(transport()).toBe("browser");
    process.env.LISTASPAM_TRANSPORT = "otra-cosa";
    expect(transport()).toBe("browser");
  });

  it("curl sólo cuando se pide explícito", () => {
    process.env.LISTASPAM_TRANSPORT = "curl";
    expect(transport()).toBe("curl");
  });

  it("la URL de la ficha va sólo con dígitos", () => {
    expect(reportUrl("+598 99 660 996")).toBe(
      "https://www.listaspam.com/busca.php?Telefono=59899660996",
    );
    expect(normalizePhone("+598 99 660 996")).toBe("59899660996");
  });
});

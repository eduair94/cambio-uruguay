import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageText, readArchive, readCitedPage } from "../../classes/incubadoras/pages";

const tidy = (text: string | null): string => (text ?? "").replace(/\s+/g, " ").trim();
const reply = (body: string, encoding: BufferEncoding, contentType: string) => ({
  data: Buffer.from(body, encoding),
  headers: { "content-type": contentType },
});

afterEach(() => void vi.restoreAllMocks());

describe("el texto de una página", () => {
  it("incluye el título y la descripción, y separa los bloques", () => {
    const html = `<head><title>Huerta</title><meta name="description" content="Kits"></head><h1>Uno</h1><p>D<b>o</b>s</p>`;
    expect(tidy(pageText(html))).toBe("Huerta Kits Uno Dos");
  });

  it("lee un sitio viejo en latin-1, lo diga la cabecera o el marcado", async () => {
    const get = vi.spyOn(axios, "get");
    get.mockResolvedValueOnce(reply("<p>año</p>", "latin1", "text/html; charset=ISO-8859-1"));
    expect(tidy(await readCitedPage("https://viejo.example/", "live"))).toBe("año");
    get.mockResolvedValueOnce(reply('<meta charset="iso-8859-1"><p>año</p>', "latin1", "text/html"));
    expect(tidy(await readCitedPage("https://viejo.example/", "live"))).toBe("año");
  });

  it("la copia archivada se pide a Internet Archive y un host interno no se pide nunca", async () => {
    const get = vi.spyOn(axios, "get").mockResolvedValue(reply("<p>hola</p>", "utf8", "text/html"));
    await readCitedPage("https://viejo.example/a", "archived");
    expect(get.mock.calls[0]![0]).toBe("https://web.archive.org/web/2/https://viejo.example/a");
    expect(await readCitedPage("http://localhost:3000/", "live")).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });
});

describe("las copias del sitio", () => {
  it("la primera, la última y su dirección", async () => {
    vi.spyOn(axios, "get").mockResolvedValue({ data: [["timestamp"], ["20190504010203"], ["20220110010203"]] });
    expect(await readArchive("https://huertafacil.example/")).toEqual({
      first: "2019-05",
      last: "2022-01",
      url: "https://web.archive.org/web/20220110010203/http://huertafacil.example/",
    });
  });

  it("sin copias, o si el archivo no contesta, no se dice nada", async () => {
    const get = vi.spyOn(axios, "get").mockResolvedValue({ data: [] });
    expect(await readArchive("https://huertafacil.example/")).toBeNull();
    get.mockRejectedValue(new Error("timeout"));
    expect(await readArchive("https://huertafacil.example/")).toBeNull();
  });
});

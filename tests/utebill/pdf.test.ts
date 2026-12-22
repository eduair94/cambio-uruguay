import jpeg from "jpeg-js";
import { describe, expect, it } from "vitest";
import { isPdf, PDF_MAX_PAGES, readPdf } from "../../classes/utebill/pdf";
import { parseUteBill } from "../../classes/utebill/parse";
import { billPdf, pdfWith } from "./billPdf";

describe("readPdf", () => {
  it("abre sólo las primeras páginas", async () => {
    const pdf = await readPdf(
      pdfWith(Array.from({ length: 40 }, (_v, i) => `BT /F1 8 Tf 30 700 Td (pagina ${i}) Tj ET`))
    );
    expect("pages" in pdf && pdf.pages.length).toBe(PDF_MAX_PAGES);
  });

  it("un archivo roto que empieza como PDF es «corrupt», sin lanzar", async () => {
    expect(await readPdf(Buffer.from("%PDF-1.4\nbasura"))).toEqual({ error: "corrupt" });
  });

  it("corta por tiempo y no espera a que termine", async () => {
    const started = Date.now();
    expect(await readPdf(billPdf(), 1)).toEqual({ error: "timeout" });
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it("un renglón enorme sale recortado y no traba la lectura", async () => {
    const pdf = await readPdf(pdfWith([`BT /F1 8 Tf 30 700 Td (${"1".repeat(300_000)}) Tj ET`]));
    if (!("pages" in pdf)) throw new Error(pdf.error);
    const [page] = pdf.pages;
    expect(page!.text.length).toBeGreaterThan(0);
    expect(Math.max(...page!.text.split("\n").map((line) => line.length))).toBeLessThanOrEqual(400);
    expect(Math.max(...page!.items.map((item) => item.text.length))).toBeLessThanOrEqual(400);
    const started = Date.now();
    parseUteBill(pdf.pages);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  it("una página con texto no lleva imagen; una escaneada sale como JPEG", async () => {
    const withText = await readPdf(billPdf());
    expect("pages" in withText && withText.pages[0]!.image).toBeNull();
    const scan = await readPdf(scannedPdf(1000, 1400));
    const image = "pages" in scan ? scan.pages[0]!.image : null;
    expect(image && [...image.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  });

  it("reconoce el PDF por sus bytes", () => {
    expect(isPdf(billPdf())).toBe(true);
    expect(isPdf(Buffer.from("<html>%PDF-"))).toBe(false);
  });
});

/** Un PDF cuya única página es un JPEG gris, como lo deja un escáner. */
export function scannedPdf(width: number, height: number): Buffer {
  const pixels = jpeg.encode({ data: Buffer.alloc(width * height * 4, 200), width, height }, 40).data;
  const head = Buffer.from(
    [
      "%PDF-1.4",
      "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj",
      "2 0 obj\n<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj",
      "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /XObject << /Im 5 0 R >> >> >>\nendobj",
      "4 0 obj\n<< /Length 32 >>\nstream\nq 595 0 0 842 0 0 cm /Im Do Q    \nendstream\nendobj",
      `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pixels.length} >>\nstream\n`,
    ].join("\n"),
    "latin1"
  );
  // Sin tabla xref: pdf.js la reconstruye, como con muchos escáneres.
  return Buffer.concat([head, pixels, Buffer.from("\nendstream\nendobj\ntrailer\n<< /Size 6 /Root 1 0 R >>\n%%EOF\n")]);
}

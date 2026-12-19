import { describe, expect, it } from "vitest";
import { CAP_TEXT_MAX, legalToText, readCap, sentences } from "../../classes/bankbenefits/caps";

describe("readCap: la frase del tope, como la escribe el banco", () => {
  it("lee el monto y sobre qué se cuenta, sin el monto en letras", () => {
    const { cap, noCap } = readCap(
      "El descuento se realiza en el momento de la compra. Tope de descuento de $1.500 (pesos uruguayos mil quinientos) por compra. Promoción válida para tarjetas emitidas por Scotiabank Uruguay S.A."
    );
    expect(noCap).toBe(false);
    expect(cap).toEqual({
      text: "Tope de descuento de $1.500 por compra",
      amount: 1500,
      currency: "UYU",
      kind: "discount",
      per: "por compra",
    });
  });

  it("distingue el tope de la COMPRA del tope del descuento, y no elige cuando el banco no lo dice", () => {
    expect(readCap("Tope de compra $10.000 (pesos uruguayos diez mil).").cap).toMatchObject({ kind: "purchase", amount: 10000 });
    expect(readCap("Tope de compra para obtener el descuento $ 8.000").cap).toMatchObject({ kind: "purchase", amount: 8000 });
    expect(readCap("Tope de factura IVA incluido para aplicar el descuento $12.000").cap).toMatchObject({ kind: "purchase" });
    expect(readCap("Tope de $2.000 de descuento por compra.").cap).toMatchObject({ kind: "discount", amount: 2000 });
    expect(readCap("La promoción tiene un tope máximo de devolución de $1.000 (mil pesos uruguayos).").cap).toMatchObject({
      kind: "discount",
      amount: 1000,
    });
    expect(readCap("Tope de $10.000 (pesos uruguayos diez mil) por compra.").cap).toMatchObject({
      kind: "unspecified",
      amount: 10000,
      per: "por compra",
      text: "Tope de $10.000 por compra",
    });
  });

  it("lee el período: por mes y por cuenta, por tarjeta", () => {
    expect(readCap("Tope de descuento por mes y por cuenta $ 5.000").cap).toMatchObject({ per: "por mes y por cuenta", amount: 5000 });
    expect(readCap("Tope máximo de descuento por cuenta y por mes de $1.500 (mil quinientos pesos uruguayos).").cap).toMatchObject({
      per: "por mes y por cuenta",
    });
    expect(readCap("Tope de descuento mensual por tarjeta $3.000 (tres mil pesos uruguayos).").cap).toMatchObject({
      per: "por mes y por tarjeta",
    });
  });

  it("dólares, y montos sin separador de miles", () => {
    expect(readCap("Tope de compra USD 300").cap).toMatchObject({ amount: 300, currency: "USD" });
    expect(readCap("Tope de descuento por compra de U$D 75.-").cap).toMatchObject({ amount: 75, currency: "USD", text: "Tope de descuento por compra de U$D 75" });
    expect(readCap("tope máximo de descuento $1800 (Un mil ochocientos pesos uruguayos) por tarjetas.").cap).toMatchObject({ amount: 1800 });
  });

  it("dos montos (uno por tipo de tarjeta) no dan un número: queda la frase", () => {
    const { cap } = readCap(
      "Tope de devolución por compra para tarjetas Platinum, Infinite, Gold y Débito Premium $2.500 y para tarjetas de crédito y débito clásicas $1.500"
    );
    expect(cap?.amount).toBeNull();
    expect(cap?.text).toContain("$2.500");
    expect(cap?.text).toContain("$1.500");
  });

  it("la misma frase repetida es una sola", () => {
    expect(readCap("Tope de $10.000 por compra. Otra cosa. Tope de $10.000 por compra.").cap).toMatchObject({
      amount: 10000,
      text: "Tope de $10.000 por compra",
    });
  });

  it("un «Tope» pegado sin punto al final de las bases abre su propia frase", () => {
    const { cap } = readCap(
      "Todos los días se otorgará : 15% de descuento tarjetas de crédito clásicas. 25% de descuento tarjetas Gold El descuento es otorgado en el momento de abonar la compra en el Establecimiento Tope de descuento por compra $ 1.500."
    );
    expect(cap).toMatchObject({ text: "Tope de descuento por compra $ 1.500", amount: 1500, kind: "discount" });
  });

  it("no publica media frase: un párrafo de bases más largo que el máximo no da tope", () => {
    const long = `El descuento del 15% en la inscripción es válido únicamente con las tarjetas de crédito emitidas por el banco ${"y con las adicionales de cada titular ".repeat(4)}el descuento se aplica al momento de la compra tope máximo de descuento $1800 por tarjetas.`;
    expect(long.length).toBeGreaterThan(CAP_TEXT_MAX);
    expect(readCap(long)).toEqual({ cap: null, noCap: false });
  });

  it("«sin tope» es un dato, no un tope; y sin la palabra no hay nada", () => {
    expect(readCap("Beneficio sin tope de devolución.")).toEqual({ cap: null, noCap: true });
    expect(readCap("Promoción válida para tarjetas emitidas por el banco.")).toEqual({ cap: null, noCap: false });
    expect(readCap("")).toEqual({ cap: null, noCap: false });
  });

  it("todo número publicado está escrito en las bases", () => {
    const samples = [
      "Tope de compra $10.000 (pesos uruguayos diez mil).",
      "Tope por mes y por cuenta de $3.200 (pesos uruguayos tres mil doscientos).",
      "Tope de compra: $15.000",
      "Dicho Descuento tendrá un tope por mes y por cuenta de $4.000",
    ];
    for (const sample of samples) {
      const cap = readCap(sample).cap!;
      expect(cap.amount, sample).not.toBeNull();
      expect(sample.replace(/\./g, ""), sample).toContain(String(cap.amount));
    }
  });
});

describe("sentences / legalToText", () => {
  it("un punto de miles o de sigla no corta; un <br> sí", () => {
    expect(sentences("Tope de $10.000 por compra. Válido para Scotiabank Uruguay S.A. en todo el país.")).toHaveLength(2);
    expect(legalToText("Uno<br>Dos <b>tres</b>&nbsp;cuatro")).toBe("Uno. Dos tres cuatro");
    expect(sentences("por compra.No aplica a plataformas.")).toEqual(["por compra.", "No aplica a plataformas."]);
  });
});

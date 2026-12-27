import { describe, expect, it } from "vitest";
import { SERVER_WEIGHTS, powerOf, serverOf } from "../../classes/computadoras/server";
import { readComputerSpecs } from "../../classes/computadoras/specs";

// Como en performance.test.ts: se prueba el ORDEN que cualquiera esperaría y las reglas, no las cifras.
const specs = (title: string, description?: string) => readComputerSpecs({ title, description });
const power = (title: string) => {
  const watts = powerOf(specs(title));
  if (!watts) throw new Error(`sin consumo: ${title}`);
  return watts;
};
const server = (title: string, priceUsd = 300) => serverOf(specs(title), priceUsd, 40);

describe("consumo estimado", () => {
  it("reposo < promedio < procesador a pleno < con la placa", () => {
    for (const title of ["PC Gamer i5 12400F RTX 3060 16GB RAM SSD 500GB", "PC FX 8350 GTX 970 16GB", "Notebook gamer i7 12700H RTX 3060 16GB"]) {
      const watts = power(title);
      expect(watts.idleW, title).toBeLessThan(watts.averageW);
      expect(watts.averageW, title).toBeLessThan(watts.loadW);
      expect(watts.loadW, title).toBeLessThan(watts.fullW!);
    }
  });

  it("una notebook gasta menos que una mini PC, y ésta menos que una torre armada", () => {
    const notebook = power("Notebook Lenovo ThinkPad i5 8250U 8GB SSD 256GB").averageW;
    const mini = power("Mini PC Lenovo ThinkCentre Tiny i5 8500T 8GB SSD 256GB").averageW;
    const tower = power("PC de escritorio i5 8500 8GB SSD 256GB").averageW;
    const xeon = power("PC workstation Xeon E5-2680 v4 32GB RAM SSD 480GB").averageW;
    expect(notebook).toBeLessThan(mini);
    expect(mini).toBeLessThan(tower);
    expect(tower).toBeLessThan(xeon);
  });

  it("una PC de oficina de marca descansa con menos que la misma armada", () => {
    expect(power("PC de escritorio Dell Optiplex i5 8500 8GB SSD 256GB").idleW).toBeLessThan(power("PC de escritorio i5 8500 8GB SSD 256GB").idleW);
  });

  it("cada disco mecánico y la placa dedicada suman en reposo", () => {
    const base = power("PC de escritorio i5 10400 16GB RAM SSD 500GB").idleW;
    expect(power("PC de escritorio i5 10400 16GB RAM SSD 500GB HDD 1TB").idleW).toBeGreaterThan(base);
    expect(power("PC de escritorio i5 10400 RTX 3060 16GB RAM SSD 500GB").idleW).toBeGreaterThan(base);
  });

  it("un Xeon que no dice cuál es no se publica como uno que gasta poco", () => {
    expect(power("PC servidor Xeon 64GB RAM").idleW).toBeGreaterThanOrEqual(70);
  });

  it("un Core M gasta menos que un i5 de notebook, y una placa que no está en la tabla no inventa el pleno", () => {
    expect(power("Notebook Core m7-6Y75 8GB SSD 256GB").loadW).toBeLessThan(power("Notebook i5 6200U 8GB SSD 256GB").loadW);
    expect(power("PC de escritorio i7 4790 GTX 680 16GB SSD 256GB").fullW).toBeNull();
  });

  it("sin procesador no hay estimación, y un «i5» a secas queda aproximado", () => {
    expect(powerOf(specs("PC de escritorio 8GB RAM SSD 240GB"))).toBeNull();
    expect(powerOf(specs("Placa de video RTX 3060 12GB"))).toBeNull();
    expect(power("Notebook HP i5 8GB SSD 256GB").approx).toBe(true);
  });
});

describe("índice de servidor", () => {
  it("los pesos suman 1", () => {
    expect(Object.values(SERVER_WEIGHTS).reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 10);
  });

  it("más memoria y más procesador ordenan arriba", () => {
    const small = server("PC de escritorio i5 10400 8GB RAM SSD 500GB")!;
    const more = server("PC de escritorio i5 10400 32GB RAM SSD 500GB")!;
    const faster = server("PC de escritorio i7 12700 32GB RAM SSD 500GB")!;
    expect(more.score).toBeGreaterThan(small.score);
    expect(faster.score).toBeGreaterThan(more.score);
  });

  it("la placa de video no mejora un servidor: sólo gasta", () => {
    expect(server("PC de escritorio i5 10400 RTX 3060 16GB RAM SSD 500GB")!.score).toBeLessThanOrEqual(server("PC de escritorio i5 10400 16GB RAM SSD 500GB")!.score);
  });

  it("la misma máquina más barata rinde más por su costo", () => {
    const title = "PC de escritorio i5 10400 16GB RAM SSD 500GB";
    expect(server(title, 200)!.value!).toBeGreaterThan(server(title, 400)!.value!);
  });

  it("sirve sólo con procesador exacto, suficiente, y 8 GB declarados", () => {
    expect(server("PC de escritorio i5 10400 16GB RAM SSD 500GB")!.fit).toBe(true);
    expect(server("PC de escritorio Xeon E5-2680 v4 32GB RAM")!.fit).toBe(true);
    for (const title of ["PC de escritorio i5 10400 SSD 500GB", "PC de escritorio i5 10400 4GB RAM", "PC de escritorio i5 16GB RAM SSD 500GB", "PC Core 2 Duo E8400 8GB RAM"]) {
      expect(server(title)!.fit, title).toBe(false);
      expect(server(title)!.value, title).toBeNull();
    }
  });

  it("una falla que no la deja andar la saca; una pantalla rota no", () => {
    expect(server("Notebook Lenovo i5 10210U 16GB SSD 256GB no enciende")).toBeNull();
    expect(server("Notebook Lenovo i5 10210U 16GB SSD 256GB pantalla rota")?.fit).toBe(true);
  });
});

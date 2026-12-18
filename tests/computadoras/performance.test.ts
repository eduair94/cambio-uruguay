import { describe, expect, it } from "vitest";
import { gpuModelSlug } from "../../classes/computadoras/gpu";
import { PERFORMANCE_WEIGHTS, performanceOf } from "../../classes/computadoras/performance";
import { readComputerSpecs } from "../../classes/computadoras/specs";

// El índice de rendimiento ordena la lista «de mejor a peor». No se prueban cifras (son una
// estimación y se van a retocar): se prueba el ORDEN que cualquiera esperaría y las tres reglas del
// módulo (lo no declarado vale lo más básico, la familia sola es un piso, sin piezas no hay índice).
const fb = (title: string, description?: string) => readComputerSpecs({ title, description });
const score = (title: string, description?: string): number => {
  const performance = performanceOf(fb(title, description));
  if (!performance) throw new Error(`sin índice: ${title}`);
  return performance.score;
};
const descending = (titles: string[]): void => {
  const scores = titles.map((title) => score(title));
  for (let index = 1; index < scores.length; index++) {
    expect(scores[index - 1], `${titles[index - 1]} (${scores[index - 1]}) > ${titles[index]} (${scores[index]})`).toBeGreaterThan(scores[index]!);
  }
};

describe("el índice de rendimiento", () => {
  it("los pesos suman 1 y el índice queda entre 1 y 100", () => {
    const { cpu, gpu, ram, storage } = PERFORMANCE_WEIGHTS;
    expect(cpu + gpu + ram + storage).toBeCloseTo(1, 10);
    const top = performanceOf(fb("PC Gamer Ryzen 9 9950X3D RTX 5090 32GB 64GB RAM DDR5 SSD 2TB NVMe"))!;
    expect(top.score).toBeGreaterThan(90);
    expect(top.score).toBeLessThanOrEqual(100);
    const bottom = performanceOf(fb("Notebook HP Celeron N4020 4GB 64GB eMMC"))!;
    expect(bottom.score).toBeGreaterThanOrEqual(1);
    expect(bottom.score).toBeLessThan(20);
  });

  it("a igualdad de lo demás, una placa mejor ordena arriba", () => {
    descending([
      "PC Gamer i5 12400F RTX 4090 16GB RAM SSD 500GB",
      "PC Gamer i5 12400F RTX 4070 16GB RAM SSD 500GB",
      "PC Gamer i5 12400F RTX 4060 16GB RAM SSD 500GB",
      "PC Gamer i5 12400F RTX 3060 16GB RAM SSD 500GB",
      "PC Gamer i5 12400F GTX 1660 Super 16GB RAM SSD 500GB",
      "PC Gamer i5 12400F GTX 1050 Ti 16GB RAM SSD 500GB",
      "PC Gamer i5 12400F GT 1030 16GB RAM SSD 500GB",
    ]);
  });

  it("a igualdad de lo demás, un procesador más nuevo o de más gama ordena arriba", () => {
    descending([
      "PC i5 12400 16GB RAM SSD 480GB",
      "PC i5 10400 16GB RAM SSD 480GB",
      "PC i5 8400 16GB RAM SSD 480GB",
      "PC i5 4460 16GB RAM SSD 480GB",
      "PC i5 2400 16GB RAM SSD 480GB",
    ]);
    descending(["PC Ryzen 7 5700X 16GB RAM SSD 480GB", "PC Ryzen 5 5600 16GB RAM SSD 480GB", "PC Ryzen 5 3600 16GB RAM SSD 480GB", "PC Ryzen 3 3200G 16GB RAM SSD 480GB"]);
  });

  it("el procesador de notebook rinde menos que el de escritorio del mismo nombre, y el U menos que el H", () => {
    expect(score("PC i7 8700 16GB RAM SSD 512GB")).toBeGreaterThan(score("Notebook Dell i7 8750H 16GB RAM SSD 512GB"));
    expect(score("Notebook Dell i7 8750H 16GB RAM SSD 512GB")).toBeGreaterThan(score("Notebook Dell i7 8550U 16GB RAM SSD 512GB"));
    // «Notebook i5 8250» sin la U es el de notebook, no un procesador de escritorio.
    expect(performanceOf(fb("Notebook Lenovo i5 8250 8GB RAM SSD 256GB"))!.cpu).toBe(performanceOf(fb("Notebook Lenovo i5 8250U 8GB RAM SSD 256GB"))!.cpu);
  });

  it("la placa de notebook rinde menos que la de escritorio, y una MX no es una RTX", () => {
    const desktop = performanceOf(fb("PC Gamer Ryzen 5 5600 RTX 3060 16GB RAM DDR4 SSD 1TB"))!;
    const notebook = performanceOf(fb("Notebook Gamer Asus TUF Ryzen 7 5800H RTX 3060 16GB RAM DDR4 SSD 1TB"))!;
    expect(desktop.gpu!).toBeGreaterThan(notebook.gpu!);
    expect(score("Notebook Lenovo i5 1135G7 RTX 3050 8GB RAM SSD 512GB")).toBeGreaterThan(score("Notebook Lenovo i5 1135G7 MX450 8GB RAM SSD 512GB"));
    expect(score("Notebook Lenovo i5 1135G7 MX450 8GB RAM SSD 512GB")).toBeGreaterThan(score("Notebook Lenovo i5 1135G7 8GB RAM SSD 512GB"));
  });

  it("más memoria y un disco sólido suman, pero menos que las piezas que mandan", () => {
    expect(score("Notebook Lenovo i5 1135G7 16GB RAM SSD 512GB")).toBeGreaterThan(score("Notebook Lenovo i5 1135G7 8GB RAM SSD 512GB"));
    expect(score("Notebook Lenovo i5 1135G7 8GB RAM SSD 512GB")).toBeGreaterThan(score("Notebook Lenovo i5 1135G7 8GB RAM HDD 1TB"));
    // 32 GB en una máquina vieja no le ganan a una nueva con 8.
    expect(score("PC i5 12400 8GB RAM SSD 480GB")).toBeGreaterThan(score("PC i5 4460 32GB RAM SSD 480GB"));
  });

  it("un Apple M ordena por chip, con su gráfica integrada", () => {
    descending(["MacBook Pro M4 Pro 24GB RAM SSD 512GB", "MacBook Air M3 16GB RAM SSD 512GB", "MacBook Air M1 16GB RAM SSD 512GB"]);
    expect(performanceOf(fb("MacBook Air M2 8GB RAM SSD 256GB"))!.approx).toBe(false);
  });

  it("lo que el aviso no declara vale lo más básico: declararlo nunca deja peor", () => {
    expect(score("PC i5 10400 8GB RAM SSD 240GB")).toBeGreaterThanOrEqual(score("PC i5 10400"));
    expect(performanceOf(fb("PC i5 10400"))).toMatchObject({ ram: null, storage: null });
    expect(performanceOf(fb("PC i5 10400 8GB RAM SSD 240GB"))).toMatchObject({ ram: 40, storage: 85 });
  });

  it("la familia sola es un piso marcado como estimado; con la generación sube", () => {
    const family = performanceOf(fb("Notebook HP i7 8GB RAM SSD 256GB"))!;
    expect(family.approx).toBe(true);
    expect(score("Notebook HP i7 8550U 8GB RAM SSD 256GB")).toBeGreaterThan(family.score);
    expect(score("Notebook HP i7 11va generacion 8GB RAM SSD 256GB")).toBeGreaterThan(family.score);
    // Con el modelo exacto no es una estimación.
    expect(performanceOf(fb("Notebook HP i7 8550U 8GB RAM SSD 256GB"))!.approx).toBe(false);
  });

  it("sin procesador ni placa dedicada identificados no hay índice; con la placa sola, uno estimado", () => {
    expect(performanceOf(fb("Notebook Lenovo 8GB RAM SSD 256GB"))).toBeNull();
    expect(performanceOf(fb("Laptop dell"))).toBeNull();
    const gpuOnly = performanceOf(fb("PC Gamer RTX 4060 16GB RAM"))!;
    expect(gpuOnly).toMatchObject({ cpu: null, approx: true });
    // Y callar el procesador no puede dejar mejor que decirlo.
    expect(score("PC Gamer i3 10100F RTX 4060 16GB RAM")).toBeGreaterThan(gpuOnly.score);
  });

  it("una placa o un procesador sueltos llevan el índice de la pieza; las demás piezas, ninguno", () => {
    const gpu = performanceOf(fb("Gráfica RTX 3080 de 10Gb"))!;
    expect(gpu).toMatchObject({ cpu: null, ram: null, storage: null });
    expect(gpu.score).toBe(gpu.gpu);
    expect(gpu.score).toBeGreaterThan(performanceOf(fb("Tarjeta Gráfica - RTX 3060 12GB"))!.score);
    const cpu = performanceOf(fb("I7 4790 (Socket 1150)"))!;
    expect(cpu.score).toBe(cpu.cpu);
    expect(performanceOf(fb("RAM SK Hynix 8GB DDR4"))).toBeNull();
    expect(performanceOf(fb("Fuente para computadora GIGABITE"))).toBeNull();
  });
});

describe("el modelo de la placa (el filtro «Placa de video»)", () => {
  const model = (title: string): string | null => gpuModelSlug(fb(title).gpu);

  it("es el mismo en una notebook y en una PC, que es lo que el filtro necesita", () => {
    expect(model("PC Gamer Ryzen 5 5600 RTX 4060 16GB")).toBe("rtx-4060");
    expect(model("Notebook Gamer Lenovo LOQ i5 12450H RTX 4060 16GB")).toBe("rtx-4060");
    expect(model("Notebook Asus TUF RTX 5050 Ryzen 7")).toBe("rtx-5050");
    // La identidad de pieza, en cambio, no existe en la notebook: esa placa no se vende suelta.
    expect(fb("Notebook Gamer Lenovo LOQ i5 12450H RTX 4060 16GB").gpu?.baseSlug).toBeNull();
  });

  it("lleva la variante y nunca la memoria", () => {
    expect(model("Gráfica RTX 3060 Ti 8GB")).toBe("rtx-3060-ti");
    expect(model("Tarjeta Gráfica - RTX 3060 12GB")).toBe("rtx-3060");
    expect(model("Placa de video RX 6600 XT 8gb")).toBe("rx-6600-xt");
    expect(model("Notebook MSI i7 GTX 970M 16GB")).toBe("gtx-970m");
  });

  it("una integrada no tiene modelo", () => {
    expect(model("Notebook Lenovo i5 1135G7 Iris Xe 8GB")).toBeNull();
    expect(model("PC i5 10400 8GB")).toBeNull();
  });
});

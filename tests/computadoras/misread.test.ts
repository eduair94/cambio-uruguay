import { describe, expect, it } from "vitest";
import { familyLabel } from "../../classes/computadoras/report";
import { readComputerSpecs } from "../../classes/computadoras/specs";

// Avisos reales de Marketplace leídos el 25/12/2026, cuando se revisó el catálogo publicado entero
// contra su propio texto. Cada caso estaba publicado con el dato equivocado, salvo los que dicen
// «sigue siendo»: ésos vigilan que la regla nueva no se lleve a los que ya estaban bien.
const read = (title: string, description = "") => readComputerSpecs({ title, description });
const kindOf = (title: string, description = "") => read(title, description).kind;

describe("una notebook que el título no llama notebook", () => {
  it.each([
    ["Computadora HP rosada", "Vendo HP rosada Stream 11. Muy linda y liviana. Pantalla y teclado funcionan bien. Incluye cargador y funda."],
    ["Computadora", "Le falta el cargador, es como para repuestos"],
    ["Vendo computadora Lenovo", "Lenovo T430 usada, Intel Core i5, 8 GB de memoria, está en muy buen estado"],
    ["Asus TUF Dash F15 i7 12th y RTX 3060 6gb", ""],
    ["Hermosa Dell i5 11th 16GB de RAM", "Hermosa Dell empresarial, impecable estado, batería dura 4 horas aprox."],
    ["Acer Aspire i3 - 4GB RAM - SSD 180GB", ""],
    ["Acer Spin 5 - Intel Core i7 táctil modelo SP513-52N", "Acepto Mercado Pago"],
    ["Alienware 17 R5 - Gamer de alto rendimiento 1070 8GB, 24GB de RAM", ""],
    ["Computadora Mac M2", "Muy poco uso, 512 memoria 8 ram, 97 de batería"],
  ])("%s", (title, description) => {
    expect(kindOf(title, description)).toBe("notebook");
  });

  it("sigue siendo de escritorio la PC cuyo vendedor nombra una notebook que no vende", () => {
    expect(kindOf("PC GAMER vendo o permuto por laptop", "La vendo porque me sería más cómodo adquirir una laptop. Va con monitor, mouse, parlantes")).toBe("desktop");
    expect(kindOf("Vendo o permuto PC Gamer i5 8GB RAM GTX 6GB", "CPU: Intel Core i5-3330 / 3.2GHz. Puedo tomar como parte de pago consolas, celulares o notebook de menor valor")).toBe("desktop");
    expect(kindOf("PC Gamer + monitor Acer Nitro 23.8\" / GTX 1050 Ti / Ryzen 3 / 16 GB")).toBe("desktop");
    expect(kindOf("Computadora impecable estado", "Marca Dell, línea OptiPlex, modelo 3050, Intel Core i5. Escucho cambio por notebook")).toBe("desktop");
  });

  it("si nada dice cuál de las dos es, no se publica", () => {
    expect(read("Lenovo core i5 8gb ram")).toMatchObject({ kind: null, rejectReason: "tipo-sin-decir" });
    expect(read("Vendo compu")).toMatchObject({ kind: null, rejectReason: "tipo-sin-decir" });
  });
});

describe("piezas juntas, piezas solas y equipos enteros", () => {
  it("placa y procesador juntos son un combo", () => {
    expect(kindOf("Cpu y mother", "Sin ram")).toBe("combo");
    expect(kindOf("Motherboad+cpu")).toBe("combo");
    expect(kindOf("i7 8700k con cooler y mother")).toBe("combo");
    expect(kindOf("Placa ASUS M4A785-M + procesador Phenom + 8 GB RAM")).toBe("combo");
    expect(kindOf("Combo Intel Core i5 + 12 GB RAM", "Motherboard H61M. Ideal para armar una PC económica. No incluye gabinete, fuente ni almacenamiento.")).toBe("combo");
    expect(kindOf("Asus M5A88-M CPU FX 6300", "Vendo placa Asus M5A88-M 4GB de RAM CPU FX6300")).toBe("combo");
  });

  it("sigue siendo una pieza la que sólo nombra a las otras", () => {
    expect(kindOf("Placa madre Gigabyte B450M DS3H WIFI socket AM4, DDR4, formato micro-ATX")).toBe("motherboard");
    expect(kindOf("Procesador Intel i5 10400", "Funcionando perfectamente, gráficos integrados. Si traen mother se puede probar")).toBe("cpu");
    expect(kindOf("Intel Core i3-2120 + disipador Dell original", "Vendo procesador Intel Core i3-2120")).toBe("cpu");
    expect(kindOf("Líquido Ryzen 3 3200G con gráfica integrada", "Vendo por upgrade a Ryzen 5")).toBe("cpu");
    expect(kindOf("RTX 4080 Aorus Xtreme Waterforce WB")).toBe("gpu");
    expect(kindOf("32GB RAM DDR4 3200mhz", "Tengo 2 sticks")).toBe("ram");
    expect(kindOf("16GB DDR3 para laptop 2x8")).toBe("ram");
    expect(kindOf("Soy de Las Piedras, disco M2 de 256GB es de MacBook")).toBe("storage");
  });

  it("sigue siendo una PC entera la que la descripción completa", () => {
    expect(kindOf("PC completa gamer + monitor Acer + teclado mecánico", "Combo de PC completo en venta. Procesador AMD Ryzen 3 2200G, 8 GB de memoria RAM")).toBe("desktop");
    expect(kindOf("PC gamer completa / i5-12400F + RX 7600 + monitor Xiaomi 180Hz")).toBe("desktop");
    expect(kindOf("Combo Apple Mac Mini + teclado + mouse")).toBe("mini-pc");
  });
});

describe("lo que no es una computadora en venta", () => {
  it.each([
    ["Restablecemos tu PC o notebook", "", "servicio"],
    ["Reparación de PC", "", "servicio"],
    ["Combo gamer 4 en 1", "Teclado, mouse, auriculares y mousepad", "accesorio"],
    ["Volante Logitech G29 para PlayStation y PC", "", "accesorio"],
    ["Computadora Peugeot 206 nafta", "", "otro-producto"],
    ["Tableta gráfica Wacom", "", "otro-producto"],
    ["Combo llave de impacto + taladro percutor", "", "sin-identidad"],
    ["All in one Philips", "Afeitadora serie 5000 con garantía", null],
    ["Notebooks", "Consultar por privado", "multi"],
    ["Vendo laptop, son 3", "Vendo 3 laptop con cargador", "multi"],
    ["Quién tiene para vender un cargador de computadora Ceibal", "", "compra"],
  ])("%s", (title, description, reason) => {
    const specs = read(title, description);
    expect(specs.kind).toBeNull();
    if (reason) expect(specs.rejectReason).toBe(reason);
  });

  it("sigue entrando la notebook concreta de quien también repara", () => {
    expect(read("Notebooks ventas y reparaciones", "Notebook Acer Celeron 4GB RAM 250GB disco, garantía de 5 meses")).toMatchObject({ kind: "notebook", ramGb: 4 });
  });
});

describe("lo que el vendedor busca no es lo que vende", () => {
  it("«busco una PC con …» no le presta sus piezas al aviso", () => {
    const specs = read("Vendo notebook HP", "Notebook HP con Intel Core i3, 4 GB de RAM. Busco PC gamer con RTX 3050, 16 GB de RAM y 512 GB");
    expect(specs.ramGb).toBe(4);
    expect(specs.gpu?.slug ?? null).not.toBe("gpu:rtx-3050");
    expect(specs.storage).toEqual([]);
  });
});

describe("procesador", () => {
  it.each([
    ["Notebook HP Elite x2 Intel m7-6Y75 8GB RAM", "", { family: "core-m", generation: null }],
    ["MacBook 12\" procesador Intel Core m3, 8GB de RAM", "", { brand: "intel", family: "core-m" }],
    ["PC gamer completa", "Procesador Intel Core i5 de 9.ª generación, 16 GB de memoria RAM", { family: "core-i5", generation: 9 }],
    ["Notebook Gateway", "16 de RAM, i5 gen 13, problema en SSD", { family: "core-i5", generation: 13 }],
    ["PC HP con monitor 19\"", "Procesador Pentium G630, 4GB de RAM", { family: "pentium", model: "G630" }],
    ["Asus Vivobook i9-13900", "Procesador Intel Core i9-13900H", { slug: "cpu:i9-13900h" }],
  ])("%s", (title, description, expected) => {
    expect(read(title, description).cpu).toMatchObject(expected);
  });

  it("cada familia que el lector devuelve tiene su nombre en el informe", () => {
    for (const family of ["core-m", "atom", "amd-e", "apple-a"]) expect(familyLabel(family)).not.toBe(family);
  });
});

describe("placa de video", () => {
  it("la que no dice su modelo es una dedicada, no una integrada", () => {
    expect(read("Notebook Dell G5 gamer i7 32GB RAM Nvidia 6GB").gpu).toMatchObject({ slug: null, integrated: false, vramGb: 6 });
  });

  it("el modelo escrito al revés o sin la serie", () => {
    expect(read("Tarjeta gráfica EVGA GTX GeForce 980 SC Edition").gpu?.slug).toBe("gpu:gtx-980");
    expect(read("Placa de video 8400 GS").gpu).toMatchObject({ integrated: false, model: expect.stringContaining("8400") });
  });
});

describe("memoria y discos", () => {
  it("«2 de 8 GB» son 16, y la memoria de la placa no es la del equipo", () => {
    expect(read("PC gamer", "Intel i5-9400F, memoria: 16GB 2 RAM 8 GB, Radeon RX 570 8GB, SSD 224GB").ramGb).toBe(16);
    expect(read("RAM DDR4 2x16 GSkill Trident Z RGB 3000MHz").ramGb).toBe(32);
    expect(read("Laptop gamer HP 15", "Intel i5 de 9na gen, gráficos Nvidia GTX 1650 4GB DDR5, RAM 8GB, disco NVMe 256GB + 1TB mecánico").ramGb).toBe(8);
    expect(read("Notebook Comstar N156 de 128GB", "- 128GB memoria interna - 4GB RAM").ramGb).toBe(4);
  });

  it("el tamaño que muestra Windows se guarda como el que se vende, y el tipo del disco no se inventa", () => {
    expect(read("Laptop usada", "RAM instalada: 12 GB. Almacenamiento: 932 GB").storage).toEqual([{ type: "unknown", gb: 1000 }]);
    expect(read("PC gamer", "i5-9400F, RTX 2060 Super, 16GB RAM DDR4, SSD 500GB, HDD 1TB").storage).toEqual([
      { type: "ssd", gb: 500 },
      { type: "hdd", gb: 1000 },
    ]);
  });
});

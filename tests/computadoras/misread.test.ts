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

// Lo que la primera versión de estas reglas leía peor que antes, encontrado al revisarla.
describe("reglas que no se pasan de largo", () => {
  const disks = (title: string, description: string) => read(title, description).storage.map(({ gb }) => gb);

  it("un «busco una» al pasar no borra la ficha que sigue", () => {
    const own = read("PC gamer", "Vendo porque necesito una notebook. Ryzen 5 3600, 16GB RAM, RTX 2060, SSD 480GB");
    expect(own).toMatchObject({ ramGb: 16, cpu: { model: "3600" }, gpu: { model: "RTX 2060" }, storage: [{ gb: 480 }] });
    const swap = read("Pc gamer gama media", "Busco laptop gamer o moto 200cc\nProcesador RYZEN 9 5900X\nGráfica ASUS ROG STRIX 3070 TI\nRam 32 GB DDR4");
    expect(swap).toMatchObject({ ramGb: 32, cpu: { model: "5900X" }, gpu: { model: "RTX 3070 Ti" } });
  });

  it.each([
    ["Ryzen 5 5600G. Gráficos: Radeon integrados - Tarjeta gráfica dedicada: no tiene", true],
    ["i7-1185G7, Intel Iris Xe. La vendo únicamente porque voy a cambiar a una notebook gamer de mayor tamaño y con gráfica dedicada", true],
    ["i7, 8 de ram, gráfica nvidia no cuenta con batería", false],
  ])("la dedicada que no está: %s", (description, integrated) => {
    expect(read("Notebook", description).gpu?.integrated).toBe(integrated);
  });

  it("lo ampliable es la memoria, no el disco que sigue", () => {
    expect(disks("Notebook Gateway", "Core i3-1005G1, 4 GB RAM (se puede ampliar la memoria)\nSSD 128 GB")).toEqual([128]);
    expect(disks("PC gamer", "8 GB de ram (se le puede agregar otra más)\nDisco duro de 1 TB principal")).toEqual([1000]);
    expect(disks("PC gamer", "ssd 240gb, se le puede agregar un ssd de 1tb")).toEqual([240]);
  });

  it("«2 ssd (120gb + 480gb)» son esos dos", () => {
    expect(disks("PC gamer", "2 ssd Kingston (120gb + 480gb)")).toEqual([120, 480]);
    expect(disks("PC gamer", "2 discos ssd 450 gb y 900 gb")).toEqual([450, 900]);
    expect(disks("PC gamer", "2 discos: 240gb ssd y 1tb hdd")).toEqual([240, 1000]);
    expect(disks("PC gamer", "2 ssd 240gb + 1tb hdd")).toEqual([240, 240, 1000]);
  });

  it("un disco dicho dos veces, o el de otros avisos, no es otro disco", () => {
    expect(disks("Notebook Lenovo", "Almacenamiento: 512 GB (476 GB reales, 446 GB disponibles)")).toEqual([512]);
    expect(disks("MacBook Pro 14 M4 Pro", "1TB de almacenamiento SSD. La mayoría de las que se venden acá son de 512GB, esta es de 1TB")).toEqual([1000]);
    expect(disks("PC gamer", "contiene 3 ssd de 480gb los otros dos de 250gb kingston")).toContain(250);
  });

  it.each([
    ["Memoria RAM DDR4 2x8GB, impecable", 16],
    ["Kit ram DDR5 corsair vengeance 6400mhz 2x16g. Precio en dólares", 32],
    ["Memorias Dimm 64 Mb varias velocidades", null],
  ])("la memoria de «%s»", (title, gb) => {
    expect(read(title).ramGb).toBe(gb);
  });

  it("la memoria de la placa no reemplaza a la del equipo", () => {
    expect(read("PC gamer", "i5-9400f RTX 2060 super 16GB RAM DDR4 (8GB DDR6) ssd 500gb").ramGb).toBe(16);
    expect(read("Notebook gamer", "rtx 5070ti 12gb vram, que la mayoría está limitada por calentamiento. Ram 32gb ddr5").ramGb).toBe(32);
  });

  it.each([
    ["PC ideal photoshop i7 16gb", "desktop"],
    ["Computadora para punto de venta i3 4gb", "desktop"],
    ["Notebook HP i5 8gb con lector micro SD", "notebook"],
    ["PC GAMER O PERMUTO, IPHONE 15", "desktop"],
    ["Setup Gamer Completo RTX 3050 + Monitor Xiaomi", "desktop"],
    ["HP All in One 21.5 LED i5", "all-in-one"],
    ["Fuente 600w para tu PC", "psu"],
    ["Tarjeta de video Nvidia GT 630, 2 GB RAM, HDMI/DVI/VGA", "gpu"],
    ["Procesador Intel Core i5-8400 con gráfica, socket 1151", "cpu"],
    ["Placa de video RX 580 8gb + 16gb ram", "combo"],
    ["Memoria micro SD 64gb", null],
    ["iPhone 15 permuto por pc gamer", null],
    ["Service para tu PC", null],
    ["Kit led all in one", null],
  ])("qué vende «%s»", (title, kind) => {
    expect(read(title).kind).toBe(kind);
  });

  it("un punto no convierte en propio lo que se busca", () => {
    expect(read("Pc i5 8400 8gb", "Busco una placa de video. RTX 3060 o RX 6600").gpu?.integrated).toBe(true);
    expect(read("Pc gamer i5 8400", "Permuto, busco una notebook. i7 1165g7, 16gb ram, ssd 512gb").storage).toEqual([]);
    expect(read("PC gamer", "Vendo porque necesito una notebook\nRyzen 5 3600\n16GB RAM\nRTX 2060\nSSD 480GB")).toMatchObject({ ramGb: 16, cpu: { model: "3600" }, gpu: { model: "RTX 2060" } });
  });

  it("el disco opcional sigue afuera y el segundo sigue adentro", () => {
    expect(disks("Notebook HP", "ssd 256gb, se puede cambiar por un nvme de 1tb")).toEqual([256]);
    expect(disks("Notebook HP", "8gb ram, se puede ampliar a ssd 1tb")).toEqual([]);
    expect(disks("PC gamer", "ssd 480gb y hdd 465 GB libres")).toEqual([480, 500]);
  });

  it.each([
    ["Gateway Ryzen 7 16gb 512gb PERMUTOO POR DRONE o por PC ESCRITORIO, PS5, XBOX", "Notebook gateway impecable", "notebook"],
    ["Cambio por celular", "MacBook Air 13 M4, poquitísimo uso", "notebook"],
    ["All-in-one Lista Para Usar Para Estudio, Oficina Y Hogar", "", "all-in-one"],
    ["Notebook 2 en 1 tablet Lenovo Yoga i5 8gb", "", "notebook"],
    ["Gamer pc para photoshop i7 16gb", "", "desktop"],
    ["Tira led todo en uno samsung", "", null],
  ])("qué vende «%s»", (title, description, kind) => {
    expect(kindOf(title, description)).toBe(kind);
  });

  it("«dedicada - no» y el Athlon X4 de FM2", () => {
    expect(read("PC gamer", "Placa de video dedicada - no").gpu).toBeNull();
    expect(read("Procesador AMD Athlon X4 860K").cpu?.label).toBe("AMD Athlon 860K");
    expect(read("Procesador AMD Athlon II X4 640").cpu?.label).toBe("AMD Athlon II 640");
  });

  it("un Athlon 64 X2 no es un Athlon II", () => {
    expect(read("Procesador AMD Athlon 64 X2 4800+").cpu?.label).toBe("AMD Athlon 64 X2 4800");
  });

  it("un texto que repite la palabra del disco se lee en el acto", () => {
    const start = performance.now();
    read("PC gamer", "ssd ".repeat(1000));
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

describe("la memoria de la placa", () => {
  // fb-1917117999317897, como lo escribió el vendedor: la ficha mostraba la placa sin sus 6 GB.
  const REAL = "Procesador: Ryzen 7 3700x\nGráfica: RTX EVGA 2060 6gb\nRam: 32gb ddr4\nTiene mucho potencial de upgrade, ejemplo R7 5800x3d, rtx 3070";

  it("la marca entre la serie y el número no corta la lectura", () => {
    const { gpu } = read("Pc gamer Ryzen 7 RTX 2060", REAL);
    expect(gpu).toMatchObject({ model: "RTX 2060", vramGb: 6 });
    expect(gpu).not.toHaveProperty("vramInferred");
  });

  it("lo que se le podría poner no es lo que tiene, ni la placa ni el procesador", () => {
    const specs = read("Pc gamer", REAL);
    expect(specs.gpu).toMatchObject({ model: "RTX 2060", vramGb: 6 });
    expect(specs.cpu?.model).toBe("3700X");
  });

  it("una mejora ya puesta sí es lo que tiene", () => {
    for (const text of [
      "PC gamer con mejoras como RTX 3060 12gb",
      "Vendo pc con upgrade, tipo RTX 3060 12gb",
      "Pc armada para gaming con mejoras como RTX 3060 12gb",
      "Puede con todo, con mejoras como RTX 3060 12gb",
      "La acabo de actualizar con piezas como Ryzen 5 5600 y RTX 3060 12gb",
    ])
      expect(read("Pc gamer", text).gpu, text).toMatchObject({ model: "RTX 3060", vramGb: 12 });
    for (const text of ["Se puede ampliar, por ejemplo RTX 3060 12gb", "Opción de upgrade a futuro como RTX 3060 12gb"])
      expect(read("Pc gamer", text).gpu?.model, text).not.toBe("RTX 3060");
    for (const idea of ["Mucho potencial de upgrade, por ejemplo una RTX 3070", "Potencial de upgrade, ejemplo placa RTX 3070", "Upgrade futuro ejemplo RTX 3070", "Lista para mejorar, como una RTX 3070"])
      expect(read("Pc gamer", `Ryzen 5 3600, RX 6600 8gb. ${idea}`).gpu, idea).toMatchObject({ model: "RX 6600", vramGb: 8 });
  });

  it("un modelo que salió con una sola memoria la tiene aunque el aviso no la diga", () => {
    expect(read("Pc Gamer Ryzen 5 5600 RTX 3070 16gb ram ssd 1tb").gpu).toMatchObject({ vramGb: 8, vramInferred: true, slug: "gpu:rtx-3070", label: "NVIDIA RTX 3070" });
    expect(read("Notebook Lenovo Legion i7 RTX 3060 16gb ram").gpu).toMatchObject({ mobile: true, vramGb: 6, vramInferred: true });
  });

  it("de uno que salió con varias no se elige: queda el piso", () => {
    const { gpu } = read("Pc Gamer i5 10400f RTX 3060 16gb ram ssd 480gb");
    expect(gpu).toMatchObject({ vramGb: null, vramFloorGb: 8, slug: "gpu:rtx-3060" });
    expect(gpu).not.toHaveProperty("vramInferred");
  });

  it("en una placa suelta no se supone", () => {
    expect(read("Placa de video RTX 3070 Asus").gpu).toMatchObject({ vramGb: null });
  });
});

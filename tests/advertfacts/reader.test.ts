import { describe, expect, it } from "vitest";
import { homeSaleAdvertFacts, landAdvertFacts, rentalAdvertFacts, vehicleAdvertFacts, type AdvertPrice } from "../../classes/advertfacts";
import { vehicleClaims } from "../../classes/advertfacts/claims";

// The sentences are the ones Uruguayan sellers write, without names, phones or plates.
const usd = (priceUsd: number, extra: Partial<AdvertPrice> = {}): AdvertPrice => ({ priceUsd, currency: "USD", usdUyu: 40, ...extra });
const car = (text: string, price = usd(10_000)) => vehicleAdvertFacts("Volkswagen Gol 2015", text, price);
const home = (text: string, price = usd(150_000), house = false) => homeSaleAdvertFacts("Apartamento en Cordón", text, price, house);

describe("financing of a vehicle", () => {
  it("keeps the bank's figures apart from the seller's own credit", () => {
    const facts = car("Financiación bancaria hasta 100% en 60 cuotas, no estar en el clearing.\nFinanciación de la casa aun estando en clearing: entrega del 50% y 36 cuotas, solo con la cédula.")!;
    expect(facts.says).toEqual(["financia", "financia_banco", "financia_casa", "sin_entrega", "clearing", "solo_cedula"]);
    expect(facts.financing!.bank).toMatchObject({ fundedPct: 100, months: 60, clearing: false, entryUsd: 0 });
    expect(facts.financing!.house).toMatchObject({ downPct: 50, months: 36, clearing: true, onlyId: true, entryUsd: 5_000 });
    expect(facts.financing!.entryUsd).toBe(0);
  });

  it("reads the down payment and the instalment with their currency", () => {
    const facts = car("Precio USD 9.900. A sola firma: entrega USD 6.000 y 24 cuotas de USD 290", usd(9_900))!;
    expect(facts.financing!.house).toMatchObject({ down: { amount: 6_000, currency: "USD" }, months: 24, instalment: { amount: 290, currency: "USD" }, entryUsd: 6_000 });
    expect(car("o usd 3978 y 36 cuotas de 19000 pesos", usd(19_890))!.financing!.other).toMatchObject({ down: { amount: 3_978, currency: "USD" }, instalment: { amount: 19_000, currency: "UYU" } });
  });

  it("does not take the instalments of a tax for the ones of a credit", () => {
    const facts = car("Financiación propia de hasta el 40% del valor.\n\nPatente anual\n$ 35,900 contado o 6 cuotas de $ 6,700")!;
    expect(facts.financing!.other).toBeNull();
    expect(facts.financing!.house).toMatchObject({ fundedPct: 40, months: null, instalment: null, entryUsd: 6_000 });
  });

  it("does not read a down payment that is not one", () => {
    expect(car("Entrega inmediata. Año 2015, 120.000 km. Financiamos.")!.financing).toBeNull();
    expect(car("Precio contado 9.500 dólares. Acepto transferencia.")).toBeNull();
    // More than the car costs: it is another number.
    expect(car("Financio. Entrega 25.000 y cuotas")!.financing?.entryUsd ?? null).toBeNull();
  });

  it("works out no share of a listed number that is only the down payment", () => {
    expect(car("Financiación de la casa con entrega del 50%", usd(4_000, { priceIsDown: true }))!.financing!.house!.entryUsd).toBeNull();
  });

  it.each([
    "No admite financiación", "No aceptamos permutas ni financiación", "No ofrezco financiación", "No contamos con financiación propia",
    "Financiación: no", "Financiación no disponible", "No pregunten por financiación", "No financio, baño propio sí.", "Financiación: no\nCochera propia: si", "No financio, venta directa sí", "No pregunte si financio", "No estoy interesado en financiar", "Sin posibilidad de financiación", "No se permuta ni se financia",
  ])("a refusal is not an offer: %s", text => {
    expect(car(text)!.says).toContain("no_financia");
    expect(car(text)!.says).not.toContain("financia");
  });
  it.each([
    "No dudes en consultar, financiamos", "Sin entrega financiamos hasta 60 cuotas", "No pedimos recibo de sueldo, financiación propia",
    "Financiación propia, no estar en el clearing", "Acepta financiación no acepta permuta", "No acepta banco pero sí financiación directa",
    "Sin banco financiamos nosotros", "No trabajamos con bancos financiación propia", "No acepto permutas financio", "Sin recibo financiación propia",
    "Permuta: no\nFinancio: sí", "Choques: no\nFinanciación propia",
  ])("an offer next to a no is still an offer: %s", text => expect(car(text)!.says).toContain("financia"));
  it("an offer after a polite no is the bank's", () => {
    for (const text of ["No dude en consultar por financiación bancaria", "No dude en consultar por nuestra financiación bancaria", "No acepto permuta financiación bancaria", "No tiene gastos comunes y es apta para préstamo hipotecario"]) {
      expect(car(text)!.says).toContain("financia_banco");
      expect(car(text)!.says).not.toContain("no_banco");
    }
  });
  it.each(["Financiación propia no, bancaria sí", "Financiación propia: no. Bancaria: sí"])("one lender refused leaves the other: %s", text => {
    expect(car(text)!.says).toEqual(["financia", "financia_banco"]);
  });
  it("credit without a bank is not the bank's", () => {
    for (const text of ["Sin trámites bancarios, financiamos", "Financiación directa, sin crédito bancario"]) expect(car(text)!.says).not.toContain("financia_banco");
    for (const text of ["Sin entrega, financiación bancaria", "Sin interés financiación bancaria", "Sin entrega y hasta 60 cuotas con banco"]) expect(car(text)!.says).toContain("financia_banco");
  });
  it("the legal footer about money laundering is not a credit", () => {
    expect(home("Ley de prevención del lavado de activos y financiamiento del terrorismo")).toBeNull();
  });
  it("a refused bank is not a credit of any kind", () => {
    for (const text of ["No admite financiación bancaria", "No admite crédito bancario", "No admite financiación mediante préstamo bancario", "La propiedad no es apta para compra mediante crédito hipotecario"])
      expect(home(text)).toEqual({ says: ["no_banco"], financing: null });
  });

  it.each([
    "Peugeot 3008, financio", "Gol 1.600, financiación", "Precio 9.000, financiación bancaria", "Padrón 5.345, financiamos", "Tel 2 400 1234 y cuotas",
  ])("a number without a currency is not the down payment: %s", text => expect(car(text, usd(12_000))?.financing?.entryUsd ?? null).toBeNull());
  it("a number before the instalments is", () => {
    expect(car("4.500 + cuotas")!.financing!.entryUsd).toBe(4_500);
    expect(car("USD 4.500, financiamos el saldo")!.financing!.entryUsd).toBe(4_500);
  });
  it("a down payment of 40 % is not a credit of 40 %", () => {
    expect(car("Se ofrece financiación con una entrega del 40%")!.financing!.other).toMatchObject({ downPct: 40, fundedPct: null, entryUsd: 4_000 });
  });
  it("fails fast on a list of phones", () => {
    const at = Date.now();
    car(`Financio en cuotas ${"099 12 34 56 ".repeat(40)}${"12 ".repeat(4_000)}consulte`);
    car(`No ${"se financia ni acepta banco ".repeat(300)}`);
    expect(Date.now() - at).toBeLessThan(1_000);
  });

  it("reads a refusal, and silence is not one", () => {
    expect(car("Solo contado, no financio")!.says).toContain("no_financia");
    expect(car("Muy buen estado, único dueño")!.says).toEqual(["unico_dueno"]);
    expect(car("")).toBeNull();
  });
});

describe("what else a vehicle's advert says", () => {
  it.each([
    ["Único dueño, todos los services en concesionario oficial", ["unico_dueno", "service_oficial"]],
    ["Permuto por menor valor. Precio conversable", ["permuta", "negociable"]],
    ["No permuto, no me ofrezcan autos", ["no_permuta"]],
    ["Permuta: no", ["no_permuta"]],
    ["Acepto permuta no dude en consultar", ["permuta"]],
    ["Títulos al día, pronto para transferir. Descuenta IVA", ["descuenta_iva", "listo_transferir"]],
    ["Batería nueva en garantía", []],
    ["Le hice algún cambio de aceite", []],
  ])("%s", (text, claims) => expect(vehicleClaims("Auto", text, 2027)).toEqual(expect.arrayContaining(claims)));

  it("says nothing of a part's warranty nor of one that ended", () => {
    expect(vehicleClaims("Auto", "Batería nueva en garantía", 2027)).toEqual([]);
    expect(vehicleClaims("Auto", "Garantía de fábrica vencida. No soy único dueño", 2027)).toEqual([]);
    expect(vehicleClaims("Auto", "Garantía de fábrica hasta diciembre 2025", 2027)).toEqual([]);
    expect(vehicleClaims("Auto", "Garantía de fábrica hasta diciembre 2028", 2027)).toEqual(["garantia_fabrica", "garantia"]);
  });

  it("fills with the portal's form only what the text leaves open", () => {
    expect(vehicleAdvertFacts("Auto", "No permuto", usd(9_000), { acceptsTrade: true, singleOwner: true })!.says).toEqual(["no_permuta", "unico_dueno"]);
    expect(vehicleAdvertFacts("Auto", "", usd(9_000), { acceptsTrade: true, negotiable: false })!.says).toEqual(["permuta"]);
  });
});

describe("a home for sale", () => {
  it("reads the payments of a home sold before it is built", () => {
    const facts = home("Contado: 80% boleto de compra, 20% contra entrega.\nDurante obra: reserva 10%, compromiso 20%, durante obra 60%, ocupación 10%")!;
    expect(facts.financing!.works).toEqual({ reservePct: 10, commitmentPct: 20, duringPct: 60, deliveryPct: 10 });
    expect(facts.financing!.entryUsd).toBe(45_000);
    expect(facts.says).toEqual(["financia", "pagos_en_obra"]);
  });

  it.each([
    ["Financiación durante obra con 10% de reserva, 20% a compromiso, 20% en cuotas sin interés durante la construcción y 50% a la ocupación", [10, 20, 20, 50]],
    ["Plan financiado: reserva 10%, compromiso 20%, 60% en cuotas y 10% contra entrega. Contado: reserva 10%, compromiso 70%", [10, 20, 60, 10]],
    ["Durante obra: 10 % reserva + 20 % compromiso + 60 % en cuotas mensuales + 10 % a la ocupación", [10, 20, 60, 10]],
    ["En construcción. Financiación: 40% compromiso de compra - 60% restante en 6 pagos trimestrales", [0, 40, 60, 0]],
  ])("reads the plan as sellers write it: %s", (text, [reservePct, commitmentPct, duringPct, deliveryPct]) => {
    const { financing } = home(text as string)!;
    expect(financing!.works).toEqual({ reservePct, commitmentPct, duringPct, deliveryPct });
    expect(financing!.entryUsd).toBe(1_500 * (reservePct! + commitmentPct!));
    expect(financing!.other).toBeNull();
  });
  it.each([
    "Entrega 30% al firmar compromiso y 70% financiado por el propietario en 48 cuotas", "40% al boleto y 60% en 36 cuotas directo con el dueño",
    "Edificio en construcción: 20% al compromiso y saldo del 80% mediante banco",
  ])("a credit is not a payment to the works: %s", text => {
    expect(home(text)?.financing?.works ?? null).toBeNull();
    expect(home(text)?.says ?? []).not.toContain("pagos_en_obra");
  });
  it("a home free of debts keeps its tenant", () => {
    expect(home("Actualmente alquilado. Se entrega libre de gravámenes")!.says).toContain("con_renta");
  });
  it("a tenant who leaves is not a tenant", () => {
    for (const text of ["Actualmente no está alquilado", "Actualmente alquilado, se entrega desocupado"]) expect(home(text)).toBeNull();
  });

  it("reads a plan that opens with the commitment", () => {
    const facts = home("Plazo de obra:\n30% con boleto de compra.\n60% durante el plazo de obra.\n10% contra entrega.\nNo acepta financiación bancaria.")!;
    expect(facts.financing!.works).toEqual({ reservePct: 0, commitmentPct: 30, duringPct: 60, deliveryPct: 10 });
    expect(facts.says).toContain("no_banco");
    expect(facts.says).not.toContain("no_financia");
  });

  it.each([
    ["Se vende con renta de $ 25.000. Vivienda promovida, ley 18.795", ["con_renta", "vivienda_promovida"]],
    ["Apto crédito bancario", ["financia", "financia_banco"]],
    ["Segundo piso por escalera, al frente", []],
    ["Apartamento a estrenar con vista al mar", ["a_estrenar", "vista_mar"]],
  ])("%s", (text, claims) => expect(home(text)!.says).toEqual(expect.arrayContaining(claims)));

  it("does not promise what the words around it deny", () => {
    expect(home("Cocina a estrenar. Ideal para renta. Rooftop con vista al mar")).toBeNull();
    // A house is always at the front and its stairs are its own.
    expect(home("Casa al frente, primer piso por escalera", usd(150_000), true)).toBeNull();
  });
});

describe("land and rentals", () => {
  it("reads how land is paid", () => {
    expect(landAdvertFacts("Terreno en Salinas", "Financiación directa del propietario: entrega USD 8.000 y saldo en 48 cuotas", usd(25_000))!.financing!.house).toMatchObject({ down: { amount: 8_000, currency: "USD" }, months: 48, entryUsd: 8_000 });
  });

  it("reads contract, deposit and services of a rental", () => {
    const facts = rentalAdvertFacts("Monoambiente", "Ideal estudiantes. Contrato de 1 año. Depósito de 2 meses. Incluye agua y wifi.", false)!;
    expect(facts).toEqual({ says: ["estudiantes", "servicios_incluidos", "contrato_1_ano"], terms: { contractMonths: 12, depositMonths: 2 } });
  });

  it("does not take amenities for services that are paid, nor half a month for two", () => {
    expect(rentalAdvertFacts("Apartamento", "Edificio con todos los servicios, incluyendo portería. Honorarios: 1/2 mes de garantía.", false)).toBeNull();
  });
});

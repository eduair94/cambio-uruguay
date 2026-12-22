import { describe, expect, it } from "vitest";
import {
  batteryVoltsOf,
  chemistryOf,
  energyKwhOf,
  monthlyKwhOf,
  panelWattsOf,
  powerKwOf,
  solarBrand,
  solarSystemOf,
} from "../../classes/solar/specs";

describe("lo que dice el título de un equipo solar", () => {
  it("la potencia de un panel, sólo junto a su unidad y en un rango posible", () => {
    expect(panelWattsOf("Panel Solar 550w Monocristalino")).toBe(550);
    expect(panelWattsOf("Panel Solar Trina 620 Wp Bifacial")).toBe(620);
    expect(panelWattsOf("Panel Solar 20w 12v")).toBeNull();
    expect(panelWattsOf("Panel Solar Modelo 550")).toBeNull();
  });

  it("los kW del inversor, nunca la energía por mes o por día", () => {
    expect(powerKwOf("Inversor Híbrido 5kw 48v")).toBe(5);
    expect(powerKwOf("Inversor Growatt 3000w Off Grid")).toBe(3);
    expect(powerKwOf("Inversor 10.000 W")).toBe(10);
    expect(powerKwOf("Growatt MIN 6000TL-X")).toBe(6);
    expect(powerKwOf("Growatt MID 20KTL3")).toBe(20);
    expect(powerKwOf("Kit Solar 390kw mensuales")).toBeNull();
    expect(powerKwOf("Batería 5.12 kWh")).toBeNull();
  });

  it("los kWh de una batería, declarados o por voltios y amperes hora", () => {
    expect(energyKwhOf("Batería Litio 10.24 kWh")).toBe(10.2);
    expect(energyKwhOf("Batería Gel 12V 200Ah")).toBe(2.4);
    expect(energyKwhOf("Batería 200Ah")).toBeNull();
    expect(energyKwhOf("Kit solar genera 465 kWh mensuales")).toBeNull();
    expect(monthlyKwhOf("Kit solar genera 465 kWh mensuales")).toBe(465);
  });

  it("voltaje y química", () => {
    expect(batteryVoltsOf("Batería LiFePO4 51.2V 100Ah")).toBe(48);
    expect(batteryVoltsOf("Batería 12.8V 100Ah")).toBe(12);
    expect(chemistryOf("Batería LiFePO4 48V")).toBe("litio");
    expect(chemistryOf("Batería AGM 12V")).toBe("plomo");
    expect(chemistryOf("Batería 12V")).toBeNull();
  });

  it("el tipo de sistema: híbrido gana, la serie de Growatt alcanza", () => {
    expect(solarSystemOf("Inversor Híbrido Off Grid 5kw")).toBe("hibrido");
    expect(solarSystemOf("Inversor Off-Grid 3kw")).toBe("offgrid");
    expect(solarSystemOf("Growatt MIN 6000TL-X")).toBe("ongrid");
    expect(solarSystemOf("Inversor 3000w")).toBeNull();
  });

  it("una marca de relleno no se publica", () => {
    expect(solarBrand("Genérica", "Panel solar 550W")).toBe("");
    expect(solarBrand("", "Inversor Growatt 5kw")).toBe("Growatt");
    expect(solarBrand("Osda", "Panel solar 550W")).toBe("Osda");
  });
});

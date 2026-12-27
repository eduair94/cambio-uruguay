import { describe, expect, it } from "vitest";
import { modelCode } from "../../classes/equipar/modelCode";

describe("modelCode", () => {
  it.each([
    ["Lavarropas James LR-1006 G7 Inverter", "James", "lr1006 g7"],
    ["Lavarropas James Lr 1006 Inv G6 6 Kg", "James", "lr1006 g6"],
    ["LAVARROPAS JAMES WMT680", "James", "wmt680"],
    ["Lavarropas James Wmt-680 6.8kg", "James", "wmt680"],
    ["Lavarropas Enxuta Lenx770t Carga Frontal 7kg", "Enxuta", "lenx770t"],
    ["Ventilador De Pie James Vp 170 Black", "James", "vp170"],
  ])("%s", (title, brand, code) => expect(modelCode(title, brand)).toBe(code));

  it.each([
    ["Heladera Panavox 250 L frío seco", "Panavox"],
    ["Aire Acondicionado Panavox 12000 Btu Inverter", "Panavox"],
    ["Estufa Kassel 1800w con termostato", "Kassel"],
    ["Smart TV Aiwa 32 HD con AI 2025", "Aiwa"],
    ["Colchón Divino 2 plazas 140x190", "Divino"],
  ])("a measure is not a model: %s", (title, brand) => expect(modelCode(title, brand)).toBeNull());
});

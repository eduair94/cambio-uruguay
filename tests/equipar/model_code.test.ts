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
    ["Cafetera Philips Daily Collection Hd7461", "Philips", "hd7461"],
    ["Aspiradora Stanley Sl19117p 30 Litros", "Stanley", "sl19117p"],
    ["Microondas Digital Beko Mcf 25210x 25 Lts Grill", "Beko", "mcf25210x"],
    ["Aspiradora Deerma VX100 Ultra S", "Deerma", "vx100 ultra"],
    ["Smart TV Samsung 43\" U8000H", "Samsung", "u8000h"],
  ])("%s", (title, brand, code) => expect(modelCode(title, brand)).toBe(code));

  it.each([
    ["Heladera Panavox 250 L frío seco", "Panavox"],
    ["Aire Acondicionado Panavox 12000 Btu Inverter", "Panavox"],
    ["Estufa Kassel 1800w con termostato", "Kassel"],
    ["Smart TV Aiwa 32 HD con AI 2025", "Aiwa"],
    ["Colchón Divino 2 plazas 140x190", "Divino"],
    ["Heladera Enxuta con Dispensador de Agua 420 L", "Enxuta"],
    ["Heladera Electrolux Frío Seco 508 Lts Inverter", "Electrolux"],
    ["Aire Acondicionado Xion Split On/of 12000 Btu", "Xion"],
    ["Mopa Deerma PET250W", "Deerma"],
    ["Toalla Karsten 100% Algo. 500g gris", "Karsten"],
    ["Juego de sábanas Lisa Richmond House 100% Microfibra", "Richmond House"],
    ["Juego de sábanas Jacquard Lisa 180 X 180 Cm", "Home Class"],
    ["Smart Tv Insignia Led 32 Pulgadas Hd 720p", "Insignia"],
    ["Televisor LG 43 Full HD 1080p 43LM6370", "LG"],
    ["Colchón Cannon Tropical Gel 140 x 190", "Cannon"],
    ["Ventilador Punktal 4 Vel 180 Minutos", "Punktal"],
  ])("a measure is not a model: %s", (title, brand) => expect(modelCode(title, brand)).toBeNull());
});

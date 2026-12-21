import { describe, expect, it } from "vitest";
import { formatKinguiHours } from "../../classes/kingui/hours";

describe("formatKinguiHours", () => {
  it("deja un horario ya escrito tal cual", () => {
    expect(formatKinguiHours("  Lun a Vie 9 a 18 ")).toBe("Lun a Vie 9 a 18");
    expect(formatKinguiHours("   ")).toBeNull();
  });

  it("agrupa días seguidos con el mismo horario, lunes primero", () => {
    const week = [1, 2, 3, 4, 5].map((d) => [d, 570, d, 1140]);
    expect(formatKinguiHours([...week, [6, 600, 6, 780]])).toBe(
      "Lun a Vie 09:30 a 19:00 · Sáb 10:00 a 13:00 · Dom Cerrado",
    );
  });

  it("cierra después de medianoche y junta dos turnos del mismo día", () => {
    // Medido en la fuente: un restaurante que abre de 11:30 a 15:00 y de 19:30 a 23:00, y un bar
    // que abre a las 12 y cierra a la 1 del día siguiente.
    expect(
      formatKinguiHours([
        [2, 690, 2, 900],
        [2, 1170, 2, 1380],
      ]),
    ).toBe("Lun Cerrado · Mar 11:30 a 15:00 y 19:30 a 23:00 · Mié a Dom Cerrado");
    expect(formatKinguiHours([[5, 720, 6, 60]])).toBe(
      "Lun a Jue Cerrado · Vie 12:00 a 01:00 · Sáb a Dom Cerrado",
    );
  });

  it("reconoce «abierto las 24 horas»", () => {
    expect(formatKinguiHours([[0, 0, null, null]])).toBe("Abierto las 24 horas");
  });

  it("un período que no se entiende deja al local sin horario, nunca a medias", () => {
    // Medido: `[[0, 0, 6, 0]]` (seis días seguidos abierto) aparece en la fuente.
    expect(formatKinguiHours([[0, 0, 6, 0]])).toBeNull();
    expect(formatKinguiHours([[1, 540, 1, 1080], [9, 0, 9, 60]])).toBeNull();
    expect(formatKinguiHours([[1, 540, 1, 540]])).toBeNull();
    expect(formatKinguiHours([])).toBeNull();
    expect(formatKinguiHours({ lun: "9 a 18" })).toBeNull();
  });
});

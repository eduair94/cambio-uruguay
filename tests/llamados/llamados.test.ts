import { describe, expect, it, vi } from "vitest";
import { acceptReading, callText, readingHash, type RawReading } from "../../classes/llamados/reading";
import { refreshCalls, type RefreshDeps } from "../../classes/llamados/refresh";
import { applyUrl, plainText, toSheet } from "../../classes/llamados/source";
import type { CallReadingRecord, PublicCall } from "../../classes/llamados/types";

// Forma real de la API (dos llamados del 23/12/2026), con los textos recortados.
const RAW_OTHER = {
  LlaId: "44293",
  LlaNum: "0021/2026",
  LlaTit: "Peones y/o Auxiliares de servicio - Lista de Prelación",
  Inciso: "Gobiernos Departamentales",
  UnidadEjecutora: "Intendencia de Soriano",
  TipTarDsc: "Operativas de servicio",
  LlaFchApeIns: "2026-12-21",
  LlaFchCieIns: "2027-01-04",
  LlaLugDes: "Localidad de Palmar",
  LlaOtrOrg: true,
  LlaAfro: true,
  listaOrganismoCantPuestos: [{ LlaOrgCntPue: 0 }],
  DatosOO: {
    LLaOOPerDenFun: "Tareas varias de <br>limpieza&nbsp;y mantenimiento.",
    LLaOOPerReqEsp: "a) Ser mayor de 18 años;<br>b) Contar con Educación Primaria completa;",
    LlaOOUrlPos: "\t\nhttps://www.soriano.gub.uy/",
    LlaOODirRecPos: "Por la página web de la Intendencia.",
    LlaOORecPosUC: false,
  },
};
const RAW_OWN = {
  LlaId: "44192",
  LlaTit: "Chofer",
  TipTarDsc: "Operativas de servicio",
  LlaFchApeIns: "2026-12-15",
  LlaFchCieIns: "2026-12-30",
  LlaOtrOrg: false,
  LlaRet: "El sueldo base mensual nominal será de $U 59.751,87 a valores enero 2026",
  LlaReqExc: "1) Ciclo básico completo de enseñanza secundaria.\n2) Licencia de conducir profesional.",
  LlaLugDes: "Sede Central. Montevideo.",
  listaEtapaProceso: ["   1- Instalación del Tribunal", "   2- Ordenamiento Aleatorio"],
  listaOrganismoCantPuestos: [{ LlaOrgCntPue: 1 }, { LlaOrgCntPue: 2 }],
};

const nothing: RawReading = {
  summary: "Hace tareas de limpieza y mantenimiento.",
  studies: { level: "no-dice", quote: "" },
  experience: { asked: "no-dice", quote: "" },
  licenceQuote: "",
  age: { min: 0, max: 0, quote: "" },
  studentQuote: "",
  drawQuote: "",
  pay: { amount: 0, basis: "sin-aclarar", quote: "" },
  departments: [],
};

describe("lo que entrega Uruguay Concursa", () => {
  it("lee un llamado de otro organismo, con su dirección para postularse", () => {
    const sheet = toSheet(RAW_OTHER);
    expect(sheet).toMatchObject({
      callId: "44293",
      title: "Peones y/o Auxiliares de servicio",
      positions: null,
      quotas: ["afro"],
      applyInPortal: false,
      applyUrl: "https://www.soriano.gub.uy/",
      tasks: "Tareas varias de\nlimpieza y mantenimiento.",
    });
  });

  it("un llamado propio del portal se postula ahí mismo", () => {
    const sheet = toSheet({ ...RAW_OWN, DatosOO: null });
    expect(sheet.applyInPortal).toBe(true);
    expect(sheet.positions).toBe(3);
    expect(sheet.requirements).toContain("Ciclo básico");
    expect(sheet.stages).toContain("Ordenamiento Aleatorio");
  });

  it("un correo con forma de dirección web no es un enlace", () => {
    expect(applyUrl("https://seleccion@opp.gub.uy")).toBeNull();
    expect(applyUrl("www.concursos.edu.uy")).toBe("https://www.concursos.edu.uy/");
    expect(applyUrl("javascript:alert(1)")).toBeNull();
  });

  it("deja el texto sin HTML ni entidades", () => {
    expect(plainText("<p>Se&ntilde;al&eacute;tica</p><script>x</script>")).toBe("Señalética\nx");
  });
});

describe("la lectura del texto", () => {
  const text = callText(toSheet(RAW_OTHER));
  const own = callText(toSheet({ ...RAW_OWN, DatosOO: null }));

  it("acepta un dato con su frase y descarta el que cita algo que no está", () => {
    const reading = acceptReading(
      {
        ...nothing,
        studies: { level: "primaria", quote: "Contar con Educación Primaria completa" },
        experience: { asked: "obligatoria", quote: "Experiencia de dos años en limpieza" },
        age: { min: 18, max: 45, quote: "Ser mayor de 18 años" },
        departments: ["Soriano", "Durazno"],
      },
      text
    )!;
    expect(reading.studies).toEqual({ level: "primaria", quote: "Contar con Educación Primaria completa" });
    expect(reading.experience).toBeNull();
    expect(reading.age).toEqual({ min: 18, max: null, quote: "Ser mayor de 18 años" });
    expect(reading.departments).toEqual(["Soriano"]);
  });

  it("la cita tiene que hablar de ese nivel de estudios", () => {
    const reading = acceptReading({ ...nothing, studies: { level: "ninguno", quote: "Ser mayor de 18 años" } }, text)!;
    expect(reading.studies).toBeNull();
  });

  it("el sueldo tiene que ser un número de su propia frase", () => {
    const pay = (amount: number) =>
      acceptReading(
        { ...nothing, pay: { amount, basis: "nominal", quote: "sueldo base mensual nominal será de $U 59.751,87" } },
        own
      )!.pay;
    expect(pay(59751)).toMatchObject({ amount: 59751, basis: "nominal" });
    expect(pay(69751)).toBeNull();
  });

  it("encuentra el sorteo entre las etapas", () => {
    expect(acceptReading({ ...nothing, drawQuote: "Ordenamiento Aleatorio" }, own)!.draw).toBe("Ordenamiento Aleatorio");
  });

  it("una licenciatura no es un curso técnico y una localidad manda sobre lo que diga el modelo", () => {
    const sheet = {
      ...toSheet(RAW_OTHER),
      unit: "Hospital de Juan Lacaze",
      requirements: "Título de Licenciado/a en Psicología",
    };
    const reading = acceptReading(
      {
        ...nothing,
        studies: { level: "tecnico", quote: "Título de Licenciado/a en Psicología" },
        departments: ["Soriano"],
      },
      callText(sheet).replace(/Soriano/g, "")
    )!;
    expect(reading.studies?.level).toBe("terciario");
    expect(reading.departments).toEqual(["Colonia"]);
  });

  it("corta un resumen largo en una palabra", () => {
    const reading = acceptReading({ ...nothing, summary: "tarea ".repeat(60) }, text)!;
    expect(reading.summary.length).toBeLessThanOrEqual(180);
    expect(reading.summary.endsWith("tarea…")).toBe(true);
  });
});

describe("una corrida", () => {
  const sheet = toSheet(RAW_OTHER);
  const record = (hash: string): CallReadingRecord => ({
    ...acceptReading(nothing, callText(sheet))!,
    hash,
    model: "haiku",
    readAt: "2026-12-22",
  });
  const stored = (callId: string, reading: CallReadingRecord | null = null): PublicCall => ({
    ...sheet,
    callId,
    listed: true,
    reading,
  });
  const run = (over: Partial<RefreshDeps> = {}) => {
    const saved: PublicCall[] = [];
    const read = vi.fn(async () => record("nuevo"));
    const deps: RefreshDeps = {
      day: "2026-12-23",
      source: {
        readList: async () => [
          { callId: "44293", teaching: false },
          { callId: "1", teaching: true },
        ],
        readSheet: async callId => ({ ...sheet, callId }),
      },
      previous: [],
      read,
      onCall: async call => void saved.push(call),
      ...over,
    };
    return { saved, read, result: refreshCalls(deps) };
  };

  it("cuenta los docentes y sólo guarda los demás", async () => {
    const { result, saved } = run();
    expect(await result).toMatchObject({ callIds: ["44293"], teaching: 1, readings: 1, failed: [] });
    expect(saved.map(call => call.callId)).toEqual(["44293"]);
  });

  it("no paga de nuevo por un texto que ya leyó", async () => {
    const { result, read, saved } = run({ previous: [stored("44293", record(readingHash(callText(sheet))))] });
    await result;
    expect(read).not.toHaveBeenCalled();
    expect(saved[0].reading).not.toBeNull();
  });

  it("publica el llamado sin lectura cuando la IA no contesta, y no deja la vieja", async () => {
    const { result, saved } = run({ previous: [stored("44293", record("otro texto"))], read: async () => null });
    expect((await result).pending).toEqual(["44293"]);
    expect(saved[0].reading).toBeNull();
  });

  it("no toca nada si la lista se achicó de golpe", async () => {
    const { result, saved } = run({ previous: ["a", "b", "c", "d"].map(id => stored(id)) });
    await expect(result).rejects.toThrow("no se toca nada");
    expect(saved).toEqual([]);
  });

  it("falla si el portal no contesta los detalles", async () => {
    const source = {
      readList: async () => [{ callId: "44293", teaching: false }],
      readSheet: async () => Promise.reject(new Error("503")),
    };
    await expect(run({ source }).result).rejects.toThrow("fallaron 1 de 1");
  });
});

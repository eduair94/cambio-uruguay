// Una factura de UTE inventada, escrita como PDF acá mismo: ni los datos ni las personas existen. Copia
// la forma de la que manda UTE (los rótulos, el orden de los renglones y el gráfico vectorial).

export interface FakeBill {
  period?: string;
  tariff?: string;
  /** Renglones cobrados, tal como se imprimen. */
  charges?: string[];
  totals?: string[];
  /** Los últimos consumos, de izquierda a derecha, con el rótulo del mes. */
  history?: Array<[label: string, kwh: number]>;
  /** Renglones de más: lo que un tercero haya escrito en el documento. */
  extra?: string[];
}

export const FAKE_PERSON = [
  "Fulana Inventada Prueba",
  "Calle Imaginaria 1234 apto 999",
  "CUENTA 9990001112",
  "C.I. 1.234.567-8",
];

export const DOUBLE_BILL: Required<FakeBill> = {
  period: "30/09/2026 a 31/10/2026",
  tariff: "Residencial Doble Horario",
  charges: [
    "… Punta días hábiles 40,00 kWh x $12,034 481,36",
    "… Punta NO hábiles 20,00 kWh x $4,771 95,42",
    "… Fuera de Punta 1.300,000 kWh x $4,771 6.202,30",
    "Energía Reactiva: -2,00% x $578,27 -11,57",
    "CARGO FIJO 488,00",
    "CARGO POTENCIA CONTRATADA",
    "… 6,000 kW x $83,20 499,20",
  ],
  totals: [
    "Importe No Gravado 488,00",
    "Importe Gravado 22% 7.266,71",
    "IVA Tasa Básica 22% 1.598,68",
    "Redondeo -0,39",
    "Total 9.353,00",
    "TOTAL CARGOS DEL MES",
    "DEUDA ANTERIOR",
    "9.353,00",
    "1.000,00",
    "$10.353,00",
  ],
  history: [
    ["Jl", 1500],
    ["Ag", 1400],
    ["St", 900],
    ["Oc", 1360],
  ],
  extra: [],
};

const escapeText = (text: string): string =>
  Array.from(text.replace(/…/g, "\x85"), (char) => {
    const code = char.charCodeAt(0);
    return /[()\\]/.test(char) ? `\\${char}` : code > 126 ? `\\${code.toString(8).padStart(3, "0")}` : char;
  }).join("");

const textAt = (text: string, x: number, y: number, size = 8): string =>
  `BT /F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm (${escapeText(text)}) Tj ET`;

function chart(history: FakeBill["history"] = []): string[] {
  if (!history.length) return [];
  const [left, bottom, perKwh] = [360, 224, 0.04];
  return [
    ...[0, 500, 1000, 1500].map((tick) => textAt(String(tick), 345, bottom + tick * perKwh - 1.4, 5)),
    ...history.flatMap(([label, kwh], i) => [
      textAt(label, left + i * 13, bottom - 6, 5),
      `${left + i * 13 + 1.5} ${bottom} 2.5 ${kwh * perKwh} re f`,
    ]),
  ];
}

/** Las páginas de contenido (operadores de PDF) dentro de un documento válido. */
export function pdfWith(contents: string[], resources = ""): Buffer {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${contents.length} /Kids [${contents.map((_c, i) => `${4 + i * 2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ...contents.flatMap((content, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${5 + i * 2} 0 R /Resources << /Font << /F1 3 0 R >> ${resources} >> >>`,
      `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    ]),
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

export function billPdf(changes: FakeBill = {}): Buffer {
  const bill = { ...DOUBLE_BILL, ...changes };
  const lines = [...FAKE_PERSON, `${bill.period} ${bill.tariff}`, ...bill.charges, ...bill.totals, ...bill.extra];
  return pdfWith([[...lines.map((line, i) => textAt(line, 30, 800 - i * 14)), ...chart(bill.history)].join("\n")]);
}

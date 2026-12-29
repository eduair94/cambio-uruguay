// De los requisitos escritos para personas («GeForce GTX 1070 / Radeon RX 5700») a niveles comparables con
// un aviso. El procesador y la placa pasan por los MISMOS lectores e índices que las computadoras del
// directorio: es lo que permite decir «ésta lo corre» sin una segunda escala.
//
// Entre alternativas manda la de menor índice: el juego dice que con cualquiera de ellas alcanza. Un renglón
// que no nombra un modelo («2 GHz Dual Core», «DX10») queda en null y se muestra tal cual.
import { readCpu } from "../computadoras/cpu";
import { gpuModelSlug, readGpu } from "../computadoras/gpu";
import { cpuIndexOf, gpuIndexOf, gpuRawIndex, integratedIndexOf } from "../computadoras/performance";
import { norm } from "../computadoras/text";
import type { GpuIdentity } from "../computadoras/types";
import type { GameNeed, RequirementFields } from "./types";

const ENTITIES: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&reg;": "", "&trade;": "", "&copy;": "", "&#39;": "'" };

/** Una línea por renglón de la ficha, sin etiquetas: se parte en cada `<`, así que no puede quedar ninguno. */
const lines = (html: string): string[] =>
  html
    .replace(/<\/li>|<br\s*\/?>|<li[^>]*>|<\/p>/gi, "\n")
    .split("<")
    .map((piece, at) => (at ? piece.slice(piece.indexOf(">") + 1) : piece))
    .join("")
    .replace(/&(?:[a-z]+|#\d+);/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? " ")
    .replace(/[®™©]/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

const LABELS: ReadonlyArray<[keyof RequirementFields, RegExp]> = [
  ["cpu", /^(?:processor|cpu)\s*:/i],
  ["gpu", /^(?:graphics(?: card)?|video(?: card)?|gpu)\s*:/i],
  ["ram", /^(?:memory|ram|system memory)\s*:/i],
  ["storage", /^(?:storage|hard (?:drive|disk)(?: space)?|disk space)\s*:/i],
  ["notes", /^additional(?: notes)?\s*:/i],
];

/** Los renglones que sirven de un requisito de Steam, o null si la ficha no tiene ninguno. */
export function requirementFields(html: string | null | undefined): RequirementFields | null {
  const out: RequirementFields = { cpu: null, gpu: null, ram: null, storage: null, notes: null };
  for (const line of lines(html ?? ""))
    for (const [field, label] of LABELS) {
      if (out[field] || !label.test(line)) continue;
      const value = line.replace(label, "").replace(/^[\s:]+/, "").trim();
      if (value && !/^(?:tbd|tba|n\/a|-+)$/i.test(value)) out[field] = value.slice(0, 400);
    }
  return out.cpu || out.gpu || out.ram ? out : null;
}

/** «16 GB RAM», «4096 MB RAM», «8GB GB RAM» → GB. */
function gigabytes(text: string | null): number | null {
  const match = /(\d+(?:[.,]\d+)?)\s*(tb|gb|g|mb)(?![a-z])/i.exec((text ?? "").replace(/(gb|mb)s\b/gi, "$1"));
  if (!match) return null;
  const amount = Number(match[1]!.replace(",", "."));
  const unit = match[2]!.toLowerCase();
  const gb = unit === "tb" ? amount * 1024 : unit === "mb" ? amount / 1024 : amount;
  return gb > 0 ? Math.round(gb * 10) / 10 : null;
}

/** Cada alternativa por separado: «A / B», «A or B», «A | B», «A, B», «A - AMD B». */
const alternatives = (text: string): string[] =>
  text
    .replace(/(?<=[a-z])tm(?=\d|\s|$)/gi, "")
    .split(/\s*(?:[/／|;,]|\bor\b(?!\s*(?:newer|better|higher|greater|above|equivalent))|\band\b|\bvs\b|\s-\s(?=(?:intel|amd|nvidia|radeon|geforce|ryzen|core)\b))\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);

const CPU_SPELLING: ReadonlyArray<[RegExp, string]> = [
  [/\bcore(?=i[3579])/g, "core "], [/\bcore2/g, "core 2"], [/\b(i[3579])\s*-\s*(?=\d)/g, "$1-"], [/\bryzen\s*r?(?=[3579]\b)/g, "ryzen "],
  // «Core i5 4th generation», «6th Generation Intel Core i5».
  [/\b(i[3579])\s*(\d{1,2})(?:st|nd|rd|th)\s*gen\w*/g, "$1 $2th gen"], [/\b(\d{1,2})(?:st|nd|rd|th)\s*gen\w*\s*(?:intel\s*)?(?:core\s*)?(i[3579])(?![0-9-])/g, "$2 $1th gen"],
];
const cpuOf = (part: string): ReturnType<typeof readCpu> => readCpu(CPU_SPELLING.reduce((out, [from, to]) => out.replace(from, to), norm(part)));

function cpuNeed(text: string | null): number | null {
  const levels = alternatives(text ?? "").flatMap((part) => {
    // «Intel HD Graphics 5000» en el renglón del procesador es una placa puesta en el lugar equivocado.
    const cpu = cpuOf(part);
    const level = cpu && cpuIndexOf({ ...cpu, basis: "title" });
    return level ? [level] : [];
  });
  return levels.length ? Math.min(...levels) : null;
}

/** Una integrada nombrada como suficiente («Intel HD Graphics 630»): su puntaje aproximado. */
const integratedRaw = (label: string, text: string): number => (/iris\s*xe|vega|780m|680m/.test(text) ? 1400 : /iris/.test(text) ? 700 : /(?:hd|uhd)\D{0,12}[67]\d{2}(?!\d)/.test(text) ? 430 : /radeon/i.test(label) ? 450 : 250);

const RAY_TRACING = /^(?:rtx-|arc-|rx-(?:6[3-9]|7|9)\d{2}(?!\d))/;

interface Card {
  level: number | null;
  rt: boolean;
}

function cards(text: string | null): Card[] {
  let series = "";
  return alternatives(text ?? "").flatMap((part) => {
    let words = norm(part).replace(/(?<![\d.])(\d{3,4})\s*(gtx|rtx|hd)\b(?!\s*\d)/, "$2 $1").replace(/\b(rtx|gtx|rx)-(?=\d)/g, "$1 ");
    // «Intel i5-6400 or newer (integrated iGPU)»: los gráficos de ese procesador.
    const host = /integrated|igpu/.test(words) ? cpuOf(part) : null;
    if (host?.model) return [{ level: integratedIndexOf({ ...host, basis: "title" }), rt: false }];
    // «RTX 2080/3070», «2070/2060super/1080ti»: la serie se dice una vez.
    if (/^\d{3,4}\s*(?:ti|super|xt)?(?![a-z0-9])/.test(words) && !/^\d+\s*(?:gb|mb|mhz)/.test(words)) words = `${/^\d{4}/.test(words) && Number(words.slice(0, 4)) < 4000 ? "nvidia" : series || "nvidia"} ${words}`;
    series = /\b(rtx|gtx|rx|radeon|hd)\b/.exec(words)?.[1] ?? series;
    const gpu: GpuIdentity | null = readGpu(words);
    if (!gpu) return [];
    if (gpu.integrated) return [{ level: gpuRawIndex(integratedRaw(gpu.label, words)), rt: false }];
    const slug = gpuModelSlug(gpu);
    return slug ? [{ level: gpuIndexOf({ ...gpu, basis: "title" }), rt: RAY_TRACING.test(slug) }] : [];
  });
}

/** La memoria de video que pide: la menor de las que escribe («GTX 1060 3GB o RX 570 4GB»). */
function vramNeed(text: string | null): number | null {
  const sizes = [...(text ?? "").replace(/(gb|mb)s\b/gi, "$1").matchAll(/(\d+(?:\.\d+)?)\s*(gb|g|mb)(?![a-z])/gi)].map((match) => gigabytes(match[0])!);
  const least = sizes.length ? Math.min(...sizes) : 0;
  return least >= 1 && least <= 32 ? least : null;
}

/** «Hardware ray tracing required». «RTX 2060 required to support ray tracing» habla de una opción. */
const RT_REQUIRED = /ray[- ]?trac\w*\s*(?:\w+\s+){0,2}(?:required|capable|compatible)|(?:hardware|requires?)\s+(?:\w+\s+){0,3}ray[- ]?trac/i;

export function gameNeed(fields: RequirementFields | null): GameNeed | null {
  if (!fields) return null;
  const named = cards(fields.gpu);
  const levels = named.flatMap((card) => (card.level ? [card.level] : []));
  return {
    cpu: cpuNeed(fields.cpu),
    gpu: levels.length ? Math.min(...levels) : null,
    vramGb: vramNeed(fields.gpu) ?? vramNeed(/(?:vram|video memory)\W{0,3}\d+\s*gb|\d+\s*gb\s*(?:of\s*)?(?:vram|video memory)/i.exec(fields.notes ?? "")?.[0] ?? null),
    ramGb: gigabytes(fields.ram),
    storageGb: gigabytes(fields.storage),
    rt: named.length > 0 && named.every((card) => card.rt) && RT_REQUIRED.test(`${fields.gpu} . ${fields.notes ?? ""}`),
    cpuText: fields.cpu?.slice(0, 160) ?? null,
    gpuText: fields.gpu?.slice(0, 200) ?? null,
  };
}

/**
 * ¿Alcanza para decir que una computadora lo corre? Con la placa sin nombrar, sólo si es un juego liviano
 * (hasta 4 GB de RAM) o si dice cuánta memoria de video pide.
 */
export const needIsComparable = (need: GameNeed | null): boolean => !!need && !!need.ramGb && (need.gpu !== null || need.vramGb !== null || need.ramGb <= 4);

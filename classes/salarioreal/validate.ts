// La foto nueva sólo reemplaza a la guardada si es una lectura sana de la planilla del INE.
// Las planillas se cargan a mano: un cambio de formato tiene que verse como "no se leyó", nunca
// como una serie rara publicada en la página.
import type { SalarioRealSnapshot } from "./build";

export type Verdict = { ok: true } | { ok: false; reason: string };

export function validateSnapshot(next: SalarioRealSnapshot, stored: SalarioRealSnapshot | null): Verdict {
  if (!/^\d{4}-\d{2}$/.test(next.latest)) return { ok: false, reason: `último mes ilegible: ${next.latest}` };
  if (next.months.length < 100) return { ok: false, reason: `serie corta: ${next.months.length} meses desde 2015` };
  for (const k of ["general", "privado", "publico"] as const) {
    const s = next[k];
    if (!Number.isFinite(s.index) || s.index < 50 || s.index > 300) return { ok: false, reason: `índice ${k} fuera de banda: ${s.index}` };
    if (s.yoy == null || Math.abs(s.yoy) > 30) return { ok: false, reason: `variación interanual ${k} imposible: ${s.yoy}` };
  }
  if (next.nominalYoy == null || next.nominalYoy < -5 || next.nominalYoy > 60) return { ok: false, reason: `nominal interanual fuera de banda: ${next.nominalYoy}` };
  if (next.ipcYoy == null || !Number.isFinite(next.ipcYoy) || next.ipcYoy < -5 || next.ipcYoy > 60) {
    return { ok: false, reason: `IPC interanual ausente o fuera de banda en ${next.latest}: ${next.ipcYoy}` };
  }
  // El ISR oficial es el IMS deflactado por el IPC. Toleramos el redondeo de las planillas.
  const expectedReal = ((1 + next.nominalYoy / 100) / (1 + next.ipcYoy / 100) - 1) * 100;
  if (Math.abs(expectedReal - next.general.yoy!) > 0.08) {
    return { ok: false, reason: `IMS, IPC e ISR no coinciden en ${next.latest}` };
  }
  if (stored && next.latest < stored.latest) return { ok: false, reason: `planilla más vieja que la guardada (${next.latest} < ${stored.latest})` };
  return { ok: true };
}

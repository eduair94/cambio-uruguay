// El horario de un local de Tengui, como texto que se puede mostrar.
//
// La fuente lo publica de dos formas: un texto ya escrito («Lun a Vie 9 a 18») o los períodos de
// Google Places tal cual, `[díaAbre, minutoAbre, díaCierra, minutoCierra]` con 0 = domingo
// (`[[1, 570, 1, 1080], …]`). Hasta el 21/12/2026 el parser sólo aceptaba texto, así que los 664
// locales que traían períodos llegaban sin horario.
//
// Precisión sobre cobertura: un período que no se entiende (más de 24 horas, días fuera de rango)
// deja al local SIN horario, nunca con un horario a medias.

const DAY_NAMES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
/** Lunes primero: así se lee un horario en Uruguay. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_MINUTES = 24 * 60;

const isDay = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6;
const isMinute = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < DAY_MINUTES;

function clock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Los rangos de cada día de apertura, o null si algún período no se entiende. */
function rangesByDay(periods: unknown[]): Map<number, string[]> | null {
  const byDay = new Map<number, Array<[number, number]>>();
  for (const period of periods) {
    if (!Array.isArray(period) || period.length < 2) return null;
    const [openDay, openMinute, closeDay, closeMinute] = period;
    if (!isDay(openDay) || !isMinute(openMinute)) return null;
    // Sin cierre: Google lo usa para «abierto las 24 horas», y sólo vale como período único.
    if (closeDay === null || closeDay === undefined) return null;
    if (!isDay(closeDay) || !isMinute(closeMinute)) return null;
    const dayOffset = (closeDay - openDay + 7) % 7;
    const length = dayOffset * DAY_MINUTES + closeMinute - openMinute;
    // Un período tiene que cerrar el mismo día o el siguiente, y durar menos de un día.
    if (dayOffset > 1 || length <= 0 || length >= DAY_MINUTES) return null;
    const list = byDay.get(openDay) ?? [];
    list.push([openMinute, closeMinute]);
    byDay.set(openDay, list);
  }
  const out = new Map<number, string[]>();
  for (const [day, list] of byDay) {
    list.sort((a, b) => a[0] - b[0]);
    out.set(
      day,
      list.map(([open, close]) => `${clock(open)} a ${clock(close)}`),
    );
  }
  return out;
}

function fromPeriods(periods: unknown[]): string | null {
  if (!periods.length) return null;
  // `[[0, 0]]` o `[[0, 0, null, null]]`: abierto siempre.
  if (periods.length === 1) {
    const only = periods[0];
    if (
      Array.isArray(only) &&
      only[0] === 0 &&
      only[1] === 0 &&
      (only[2] === null || only[2] === undefined)
    ) {
      return "Abierto las 24 horas";
    }
  }
  const byDay = rangesByDay(periods);
  if (!byDay || !byDay.size) return null;

  // Días seguidos con el mismo horario van juntos: «Lun a Vie 09:00 a 18:00».
  const groups: Array<{ days: number[]; text: string }> = [];
  for (const day of WEEK_ORDER) {
    const ranges = byDay.get(day);
    const text = ranges ? ranges.join(" y ") : "Cerrado";
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.days.push(day);
    else groups.push({ days: [day], text });
  }
  return groups
    .map(({ days, text }) => {
      const first = DAY_NAMES[days[0]!];
      const label =
        days.length === 1
          ? first
          : `${first} a ${DAY_NAMES[days[days.length - 1]!]}`;
      return `${label} ${text}`;
    })
    .join(" · ");
}

/** El horario como texto, o null si la fuente no trae uno que se pueda leer entero. */
export function formatKinguiHours(raw: unknown): string | null {
  if (typeof raw === "string") return raw.trim() ? raw.trim() : null;
  if (Array.isArray(raw)) return fromPeriods(raw);
  return null;
}

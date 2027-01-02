// Cuándo se vuelve a leer cada cuenta. Ninguna se borra: una que no sirvió se recuerda, para no descubrirla otra vez.
import type { TiktokAccount } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Una cuenta activa se lee en cada corrida, cada seis horas. Con seis justas, los minutos de la lectura la saltean. */
const ACTIVE = 5 * HOUR;
/** Con tantos clips juzgados y casi ninguno aceptado, lo que publica no es para esta página. */
const ENOUGH_JUDGED = 8;
const MIN_SHARE = 0.1;
/** Cuántos días de silencio hacen que una cuenta se mire cada dos semanas. */
const DORMANT_DAYS = 60;

/** Dice algo de Uruguay en el nombre, la bio o las leyendas. */
export const saysUruguay = (text: string): boolean => /🇺🇾|urugua[yi]|montevideo|punta del este|maldonado|\bmvd\b|(?:^|[._\s])uy(?:$|[._\s])/iu.test(text);

export function nextRead(account: Pick<TiktokAccount, "judged" | "accepted" | "lastVideoAt" | "failures">, now: Date): Date {
  const after = (ms: number): Date => new Date(now.getTime() + ms);
  if (account.failures) return after(Math.min(account.failures, 14) * DAY);
  if (account.judged >= ENOUGH_JUDGED && account.accepted / account.judged < MIN_SHARE) return after(60 * DAY);
  if (!account.lastVideoAt || now.getTime() - account.lastVideoAt.getTime() > DORMANT_DAYS * DAY) return after(14 * DAY);
  return after(ACTIVE);
}

/** Las cuentas que nombra una leyenda: quien colabora con una cuenta que sirve suele servir. */
export const mentionsIn = (caption: string): string[] =>
  [...new Set([...caption.matchAll(/(?<![\w.])@([a-z0-9_][a-z0-9_.]{2,23})/gi)].map(match => match[1]!.toLowerCase().replace(/\.+$/, "")))];

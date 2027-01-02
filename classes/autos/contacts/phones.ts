// Teléfonos uruguayos que el propio vendedor escribió. Precisión antes que cobertura: un fijo sólo
// cuenta con una palabra o un ícono de contacto cerca (en la página de contacto de una automotora el
// contexto ya es de contacto). Un celular sin el 0 («99.123.456») tiene la forma de un precio en pesos:
// solo, cuenta si no es redondo, no lo nombra una moneda ni es el código de una pieza. Todo lo que
// `withoutPhones` saca del texto publicado debería guardarse acá: el que no, se pierde.
// Ver docs/app/AUTOS_CONTACTOS.md.
import { joinedPhones } from "../../phoneText";
import { fold } from "../normalize";

export interface CarPhone {
  /** "+59899123456", "+59829012345" o "08002525" (el 0800 no tiene forma internacional). */
  value: string;
  /** Celular: además de llamar se ofrece WhatsApp. */
  mobile: boolean;
}

const VALID = /^(?:\+598(?:9[1-9]\d{6}|[24]\d{7})|0800\d{4})$/;
export const validCarPhone = (value: string): boolean => VALID.test(String(value || ""));

export function normalizeCarPhone(raw: string): CarPhone | null {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("598")) digits = digits.slice(3);
  if (/^0?800\d{4}$/.test(digits)) return { value: `0${digits.replace(/^0/, "")}`, mobile: false };
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (/^9[1-9]\d{6}$/.test(digits)) return { value: `+598${digits}`, mobile: true };
  if (/^[24]\d{7}$/.test(digits)) return { value: `+598${digits}`, mobile: false };
  return null;
}

export function displayCarPhone(value: string): string {
  if (/^0800\d{4}$/.test(value)) return `0800 ${value.slice(4)}`;
  const national = value.replace(/^\+598/, "");
  if (/^9\d{7}$/.test(national)) return `0${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;
  if (/^[24]\d{7}$/.test(national)) return `${national.slice(0, 4)} ${national.slice(4)}`;
  return value;
}

const WHATSAPP_LINK = /(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?phone=|whatsapp:\/\/send\?phone=)\+?(\d{8,13})/gi;

const dedupe = (phones: readonly CarPhone[]): CarPhone[] => [...new Map(phones.map(phone => [phone.value, phone])).values()];

/** Sólo el destino del enlace. El texto sugerido, los redireccionamientos y otros parámetros pueden traer números ajenos. */
export function phonesInLinks(hrefs: readonly string[]): CarPhone[] {
  const whatsapp: CarPhone[] = [];
  const telephone: CarPhone[] = [];
  for (const href of hrefs) {
    try {
      const url = new URL(href);
      if (url.username || url.password || url.port) continue;
      const tel = url.protocol === "tel:" && !url.host;
      let number: string;
      if (tel) {
        number = decodeURIComponent(url.pathname);
      } else if (url.origin === "https://wa.me" && /^\/[^/]+\/?$/.test(url.pathname)) {
        number = decodeURIComponent(url.pathname.slice(1).replace(/\/$/, ""));
      } else if (
        (url.origin === "https://api.whatsapp.com" && /^\/send\/?$/.test(url.pathname)) ||
        (url.protocol === "whatsapp:" && url.host === "send" && !url.pathname)
      ) {
        const targets = url.searchParams.getAll("phone");
        if (targets.length !== 1) continue;
        number = targets[0]!;
      } else continue;
      if (!/^(?:\+598)?[\d ().-]+$/.test(number.trim())) continue;
      const phone = normalizeCarPhone(number);
      if (phone && tel) telephone.push(phone);
      else if (phone?.mobile) whatsapp.push(phone);
    } catch {
      // Un href relativo o mal codificado no invalida el resto de la página.
      continue;
    }
  }
  return dedupe([...whatsapp, ...telephone]);
}

const CONTACT_WORD = /\b(?:cel(?:ular(?:es)?|s)?|tel(?:efonos?|ef|s)?|whats?app|whats|wsp|wpp|llam(?:ar|en|a|ame|anos|enos|e)|contact(?:o|ar(?:se|nos|me)?|anos|enos|ame|eme|ate)|consultas?|comunicarse|comunicate|escrib(?:ime|ir|inos|anos|enos)|numero|nro)(?![a-z])/;
/** «📞 2219 0123», «☎️ 2294 0123»: el ícono pegado al número es su etiqueta. */
const CONTACT_SIGN = /[📞📱📲☎]\uFE0F?[\s:;.()\-+]{0,6}$/u;
/** «99 123 456», «99.123.456», «99 123456»; en «95.061 743» hay un precio y otra cifra. */
const PLAIN_MOBILE = /^9\d(?:([ .-]?)\d{3}\1|[ -]\d{3})\d{3}$/;
/** Ocho dígitos que nombran una pieza, no a una persona. */
const CODE_BEFORE = /(?:[a-z]-?|\b(?:cod(?:igo)?|ref(?:erencia)?|modelo|motor|chasis|serie|padron|matricula|part|ean|sku|oem|ci|rut)\b[^\n\d]{0,30})$/;
const MONEY_AFTER = /^\s*(?:\$|(?:u\$?s|usd|uyu|dolares|pesos|km|kms)\b)/;
// "precio $ 24500000" o "U$S 91500000": ocho dígitos detrás de una moneda son un monto, no un número.
const MONEY_BEFORE = /(?:\$|u\$s|us\$|usd|u\$d|precio|pesos)\s*[:.]?\s*$/;
// Celular con el 0 o el 598, cualquier agrupación de a un separador: "099 123 456", "(094) 44 22 99".
const MOBILE = /(?<!\d)(\+?\s?598[\s.-]*)?\(?(0)?9[1-9]\)?(?:[\s.-]?\d){6}(?!\d)/g;
// Fijo: agrupación estricta, porque "2.450.000" con agrupación libre también son ocho dígitos.
const LANDLINE = /(?<!\d)(?:\+?\s?598[\s.-]*)?([24]\d{3})[\s.-]?(\d{4})(?!\d)/g;
// "Teléfono: 2901 23 45", "Fijo: 4 222-33-44", "☎️ 472 36123", "T 4224 1234 / C 097…". Una etiqueta
// inmediata evita armar un teléfono pegando cifras sueltas del aviso, incluso si más adelante dice «consultas».
const LABELLED_LANDLINE =
  /(?:\b(?:tel(?:[eé]fonos?|ef|s)?|fijo)(?!\p{L})|(?:^|[\n./|])[ \t]*t(?=[ :.])|[📞📱📲☎]\uFE0F?)\s{0,3}[:;.]?\s{0,3}(?:(?:\(\+?598\)|\+?598)\s{0,3})?([24](?:[ .-]?\d){7})(?![ .-]*\d)/giu;
const TOLL_FREE = /(?<!\d)0800[\s.-]?\d{4}(?!\d)/g;
const YEAR = /^(?:19|20)\d{2}$/;

export function phonesInText(text: string, options: { contactPage?: boolean; max?: number } = {}): CarPhone[] {
  const source = joinedPhones(String(text || ""));
  const max = options.max ?? 3;
  const hits: Array<{ index: number; phone: CarPhone }> = [];
  const nearContact = (start: number, end: number): boolean =>
    !!options.contactPage || CONTACT_SIGN.test(source.slice(Math.max(0, start - 9), start)) || CONTACT_WORD.test(fold(source.slice(Math.max(0, start - 40), end + 20)));
  const afterMoney = (start: number): boolean => MONEY_BEFORE.test(fold(source.slice(Math.max(0, start - 12), start)));
  const plainMobile = (start: number, written: string): boolean => {
    const end = start + written.length;
    return !/000$/.test(written) && PLAIN_MOBILE.test(written) && !/^[.,]\d/.test(source.slice(end, end + 2)) &&
      !CODE_BEFORE.test(fold(source.slice(Math.max(0, start - 40), start))) && !MONEY_AFTER.test(fold(source.slice(end, end + 10)));
  };
  for (const match of source.matchAll(WHATSAPP_LINK)) {
    const phone = normalizeCarPhone(match[1]!);
    if (phone?.mobile) hits.push({ index: match.index!, phone });
  }
  for (const match of source.matchAll(TOLL_FREE)) {
    const phone = normalizeCarPhone(match[0]);
    if (phone) hits.push({ index: match.index!, phone });
  }
  for (const match of source.matchAll(MOBILE)) {
    const start = match.index!;
    const bare = !match[1] && !match[2];
    if (bare && (afterMoney(start) || !(nearContact(start, start + match[0].length) || plainMobile(start, match[0])))) continue;
    const phone = normalizeCarPhone(match[0]);
    if (phone) hits.push({ index: start, phone });
  }
  for (const match of source.matchAll(LANDLINE)) {
    const start = match.index!;
    if (YEAR.test(match[1]!) && YEAR.test(match[2]!)) continue;
    if (!nearContact(start, start + match[0].length) || afterMoney(start)) continue;
    const phone = normalizeCarPhone(match[0]);
    if (phone) hits.push({ index: start, phone });
  }
  for (const match of source.matchAll(LABELLED_LANDLINE)) {
    const digits = match[1]!.replace(/\D/g, "");
    // «Tel 24.500.000»: con los puntos de un precio redondo, es un precio.
    if ((YEAR.test(digits.slice(0, 4)) && YEAR.test(digits.slice(4))) || /\.\d{3}\.000$/.test(match[1]!)) continue;
    const phone = normalizeCarPhone(digits);
    if (phone) hits.push({ index: match.index, phone });
  }
  const phones = dedupe(hits.sort((a, b) => a.index - b.index).map(hit => hit.phone));
  // Más de cinco números distintos no es un vendedor: es una lista (una agencia, un grupo, un spam).
  if (phones.length > 5) return [];
  return phones.slice(0, max);
}

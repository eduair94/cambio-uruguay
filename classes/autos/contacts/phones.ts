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
/** La etiqueta justo antes: «Tel 2400 2014», «llamanos al 2400 2014». */
const LABEL_BEFORE = /(?:(?<![a-z])(?:cel|tel(?:efonos?|ef|s)?|fijo|t|whats?app|wsp|wpp|llam[a-z]{1,4}|contact[a-z]{1,4}|escrib[a-z]{1,4}|numero|nro)|[📞📱📲☎]\uFE0F?)[\s:;.()\-+]{0,3}(?:al |598 ?)?$/u;
/** «99 123 456», «99.123.456», «(99) 123 456». «95.061 743» y «99 145300» son un precio o un año y otra cifra. */
const PLAIN_MOBILE = /^9\d([ .-]?)\d{3}\1\d{3}$/;
/** Lo que la cifra nombra justo antes: una pieza, un año o una medida, no a una persona. */
const CODE_BEFORE = /(?:(?<![a-z])(?:[a-z]|gm)-?|#|\b(?:modelo|mod|motor|chasis|serie|serial|padron|matricula|part|ean|sku|ci|rut|ano|anio|lote|medidas?|talles?)\b[^\n\d.,]{0,12})$/;
/** Una lista de repuestos: los códigos de General Motors también son ocho dígitos que empiezan con 9. */
const PARTS_NEAR = /\b(?:repuestos?|codigos?|cod|ref|referencias?|originale?s?|oem|gm|acdelco|filtros?|sensor|correa)\b|n\s?[°º]/;
const MONEY_AFTER = /^\s*(?:\$|(?:u\$?s|usd|uyu|dolares|pesos|guaranies|(?:al )?contado|kms?|kilometros|m2|mts?|metros|cm|mm)(?![a-z]))/;
// "precio $ 24500000" o "U$S 91500000": ocho dígitos detrás de una moneda son un monto, no un número.
const MONEY_BEFORE =
  /(?:\$|u\$s|us\$|usd|u\$d|(?<![a-z])(?:dolares|(?:precio|valor|alquiler|monto|cuotas?|entrega|total|plazo|sueldo)(?: (?:de|es|final|fijo|contado|total)){0,2}))\s*:?\s*$|(?:\$|u\$s|us\$|usd|u\$d|precio|pesos)\s*[:.]?\s*$/;
// Celular con el 0 o el 598, cualquier agrupación de a un separador: "099 123 456", "(094) 44 22 99".
const MOBILE = /(?<!\d)(\+?\s?598[\s.-]*)?\(?(0)?9[1-9]\)?(?:[\s.-]?\d){6}(?!\d)/g;
// Fijo: agrupación estricta, porque "2.450.000" con agrupación libre también son ocho dígitos.
const LANDLINE = /(?<!\d)(?:\+?\s?598[\s.-]*)?([24]\d{3})[\s.-]?(\d{4})(?!\d)/g;
// "Teléfono: 2901 23 45", "Fijo: 4 222-33-44", "☎️ 472 36123", "T 4224 1234 / C 097…". Una etiqueta
// inmediata evita armar un teléfono pegando cifras sueltas del aviso, incluso si más adelante dice «consultas».
const LABELLED_LANDLINE =
  /(?:\b(?:tel(?:[eé]fonos?|ef|s)?|fijo)(?!\p{L})|(?:^|[\n./|])[ \t]*t(?=[ :.])|[📞📱📲☎]\uFE0F?)\s{0,3}[:;.]?\s{0,3}(?:(?:\(\+?598\)|\+?598)\s{0,3})?([24] ?\d{3}[ .-]?\d{2}[ .-]?\d{2}|[24]\d{2}[ -]\d{2}[ -]?\d{3})(?!\d)(?![ .-]*(?!0?9[1-9])\d)/giu;
const TOLL_FREE = /(?<!\d)0800[\s.-]?\d{4}(?!\d)/g;
const YEAR = /^(?:19|20)\d{2}$/;
/** «2019 2020», «2014 1600» y, sin una etiqueta pegada, «Ram 2500 2014»: años, motores y modelos. */
const yearFigure = (first: string, second: string, labelled: boolean): boolean =>
  YEAR.test(first) ? YEAR.test(second) || second.endsWith("00") : !labelled && first.endsWith("00") && YEAR.test(second);

export function phonesInText(text: string, options: { contactPage?: boolean; max?: number } = {}): CarPhone[] {
  const source = joinedPhones(String(text || "").replace(/[\u00A0\u2000-\u200A\u202F]/g, " ").replace(/ {2,}/g, " "));
  const max = options.max ?? 3;
  const hits: Array<{ index: number; phone: CarPhone }> = [];
  const nearContact = (start: number, end: number): boolean =>
    !!options.contactPage || CONTACT_SIGN.test(source.slice(Math.max(0, start - 9), start)) || CONTACT_WORD.test(fold(source.slice(Math.max(0, start - 40), end + 20)));
  const afterMoney = (start: number): boolean => MONEY_BEFORE.test(fold(source.slice(Math.max(0, start - 30), start)));
  const beforeMoney = (end: number): boolean => MONEY_AFTER.test(fold(source.slice(end, end + 14)));
  const plainMobile = (start: number, written: string): boolean => {
    const end = start + written.length;
    const figure = written.replace(/[()]/g, "");
    // «Golf 97 215 400» es un año y sus kilómetros: con espacios, un redondeo a la centena alcanza.
    if (!PLAIN_MOBILE.test(figure) || /000$|[ -]\d00$/.test(figure) || /^[.,]\d/.test(source.slice(end, end + 2)) || beforeMoney(end)) return false;
    const before = fold(source.slice(Math.max(0, start - 60), start));
    return !CODE_BEFORE.test(before) && !(/^\d{8}$/.test(figure) && PARTS_NEAR.test(before + " " + fold(source.slice(end, end + 20))));
  };
  for (const match of source.matchAll(WHATSAPP_LINK)) {
    const phone = normalizeCarPhone(match[1]!);
    if (phone?.mobile) hits.push({ index: match.index!, phone });
  }
  for (const match of source.matchAll(TOLL_FREE)) {
    const phone = normalizeCarPhone(match[0]);
    if (phone) hits.push({ index: match.index!, phone });
  }
  const plain: typeof hits = [];
  for (const match of source.matchAll(MOBILE)) {
    const start = match.index!;
    const bare = !match[1] && !match[2];
    const announced = !bare || nearContact(start, start + match[0].length);
    if (bare && (afterMoney(start) || !(announced || plainMobile(start, match[0])))) continue;
    const phone = normalizeCarPhone(match[0]);
    if (phone) (announced ? hits : plain).push({ index: start, phone });
  }
  for (const match of source.matchAll(LANDLINE)) {
    const start = match.index!;
    if (yearFigure(match[1]!, match[2]!, LABEL_BEFORE.test(fold(source.slice(Math.max(0, start - 16), start))))) continue;
    if (!nearContact(start, start + match[0].length) || afterMoney(start)) continue;
    const phone = normalizeCarPhone(match[0]);
    if (phone) hits.push({ index: start, phone });
  }
  for (const match of source.matchAll(LABELLED_LANDLINE)) {
    const digits = match[1]!.replace(/\D/g, "");
    const end = match.index + match[0].length;
    if (yearFigure(digits.slice(0, 4), digits.slice(4), true) || afterMoney(end - match[1]!.length) || beforeMoney(end)) continue;
    const phone = normalizeCarPhone(digits);
    if (phone) hits.push({ index: match.index, phone });
  }
  // Un celular que nada anuncia sólo vale cuando es lo único que hay: tres o más son una lista de códigos.
  if (!hits.length && dedupe(plain.map(hit => hit.phone)).length < 3) hits.push(...plain);
  const phones = dedupe(hits.sort((a, b) => a.index - b.index).map(hit => hit.phone));
  // Más de cinco números distintos no es un vendedor: es una lista (una agencia, un grupo, un spam).
  if (phones.length > 5) return [];
  return phones.slice(0, max);
}
